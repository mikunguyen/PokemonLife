using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Services;

public class BatchImportResult
{
    public int StartSpeciesId { get; set; }
    public int EndSpeciesId { get; set; }
    public int BatchSize { get; set; }
    public int TotalSpeciesAttempted { get; set; }
    public int TotalSpeciesSucceeded { get; set; }
    public int TotalPokemonImported { get; set; }
    public int TotalErrors => Errors.Count;
    public List<string> Errors { get; set; } = new();
    public TimeSpan Duration { get; set; }
}

public class PokeApiImportService
{
    private readonly HttpClient _http;
    private readonly PokemonDbContext _db;
    private readonly ILogger<PokeApiImportService> _logger;
    private readonly SemaphoreSlim _throttle = new(4, 4);

    public PokeApiImportService(HttpClient http, PokemonDbContext db, ILogger<PokeApiImportService> logger)
    {
        _http = http;
        if (_http.BaseAddress == null)
        {
            _http.BaseAddress = new Uri("https://pokeapi.co/api/v2/");
        }
        if (!_http.DefaultRequestHeaders.Contains("User-Agent"))
        {
            _http.DefaultRequestHeaders.Add("User-Agent", "PokemonLife-DataImporter/1.0");
        }
        _db = db;
        _logger = logger;
    }

    private async Task<JsonDocument?> FetchJsonAsync(string endpoint, CancellationToken ct = default, int maxRetries = 3)
    {
        await _throttle.WaitAsync(ct);
        try
        {
            for (int attempt = 1; attempt <= maxRetries; attempt++)
            {
                try
                {
                    var response = await _http.GetAsync(endpoint, ct);
                    if (response.IsSuccessStatusCode)
                    {
                        var stream = await response.Content.ReadAsStreamAsync(ct);
                        return await JsonDocument.ParseAsync(stream, cancellationToken: ct);
                    }
                    if ((int)response.StatusCode == 404)
                    {
                        return null;
                    }
                    if ((int)response.StatusCode == 429)
                    {
                        _logger.LogWarning("Rate limit 429 hit on {Endpoint}, backoff {Delay}ms", endpoint, attempt * 1500);
                        await Task.Delay(attempt * 1500, ct);
                        continue;
                    }

                    _logger.LogWarning("HTTP {Code} on {Endpoint}, attempt {Attempt}", response.StatusCode, endpoint, attempt);
                    if (attempt == maxRetries) return null;
                    await Task.Delay(attempt * 500, ct);
                }
                catch (Exception ex) when (!ct.IsCancellationRequested)
                {
                    _logger.LogWarning("Transient error fetching {Endpoint} ({ExType}: {Msg}), attempt ({Attempt}/{Max})", 
                        endpoint, ex.GetType().Name, ex.Message, attempt, maxRetries);
                    if (attempt == maxRetries) return null;
                    await Task.Delay(attempt * 1000, ct);
                }
            }
            return null;
        }
        finally
        {
            _throttle.Release();
        }
    }

    public static string FormatDisplayName(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var parts = raw.Split(new[] { '-', '_' }, StringSplitOptions.RemoveEmptyEntries);
        return string.Join(" ", parts.Select(p => char.ToUpperInvariant(p[0]) + p.Substring(1).ToLowerInvariant()));
    }

    public static string FormatPokemonDisplayName(string raw, int speciesId)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var lower = raw.ToLowerInvariant();

        // Handle regional variants
        if (lower.EndsWith("-alola"))
            return "Alolan " + FormatDisplayName(raw[..^6]);
        if (lower.EndsWith("-galar"))
            return "Galarian " + FormatDisplayName(raw[..^6]);
        if (lower.EndsWith("-hisui"))
            return "Hisuian " + FormatDisplayName(raw[..^6]);
        if (lower.EndsWith("-paldea"))
            return "Paldean " + FormatDisplayName(raw[..^7]);

        // Handle Megas
        if (lower.EndsWith("-mega-x"))
            return "Mega " + FormatDisplayName(raw[..^7]) + " X";
        if (lower.EndsWith("-mega-y"))
            return "Mega " + FormatDisplayName(raw[..^7]) + " Y";
        if (lower.EndsWith("-mega"))
            return "Mega " + FormatDisplayName(raw[..^5]);

        // Handle Gigantamax
        if (lower.EndsWith("-gmax"))
            return FormatDisplayName(raw[..^5]) + " (Gigantamax)";

        return FormatDisplayName(raw);
    }

    public static string FormatFormVariantName(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "Default";
        var lower = raw.ToLowerInvariant();
        if (lower.Contains("alola")) return "Alola";
        if (lower.Contains("galar")) return "Galar";
        if (lower.Contains("hisui")) return "Hisui";
        if (lower.Contains("paldea")) return "Paldea";
        if (lower.Contains("mega-x")) return "Mega X";
        if (lower.Contains("mega-y")) return "Mega Y";
        if (lower.Contains("mega")) return "Mega";
        if (lower.Contains("gmax")) return "Gigantamax";
        return FormatDisplayName(raw);
    }

    public static int ParseIdFromUrl(string url)
    {
        if (string.IsNullOrWhiteSpace(url)) return 0;
        var trimmed = url.TrimEnd('/');
        var lastSlash = trimmed.LastIndexOf('/');
        if (lastSlash >= 0 && int.TryParse(trimmed.Substring(lastSlash + 1), out int id))
        {
            return id;
        }
        return 0;
    }

    public async Task<int> ImportNaturesAsync(CancellationToken ct = default)
    {
        var log = new DbDataImportLog { ResourceType = "Natures", StartedAt = DateTime.UtcNow };
        _db.ImportLogs.Add(log);
        await _db.SaveChangesAsync(ct);

        int imported = 0;
        try
        {
            using var doc = await FetchJsonAsync("nature?limit=50", ct);
            if (doc != null)
            {
                var results = doc.RootElement.GetProperty("results").EnumerateArray();
                foreach (var item in results)
                {
                    ct.ThrowIfCancellationRequested();
                    var name = item.GetProperty("name").GetString() ?? "";
                    if (string.IsNullOrEmpty(name)) continue;

                    using var natDoc = await FetchJsonAsync($"nature/{name}", ct);
                    if (natDoc == null) continue;

                    var root = natDoc.RootElement;
                    int id = root.GetProperty("id").GetInt32();
                    string? inc = root.TryGetProperty("increased_stat", out var incEl) && incEl.ValueKind == JsonValueKind.Object ? incEl.GetProperty("name").GetString() : null;
                    string? dec = root.TryGetProperty("decreased_stat", out var decEl) && decEl.ValueKind == JsonValueKind.Object ? decEl.GetProperty("name").GetString() : null;
                    string? likes = root.TryGetProperty("likes_flavor", out var lkEl) && lkEl.ValueKind == JsonValueKind.Object ? lkEl.GetProperty("name").GetString() : null;
                    string? hates = root.TryGetProperty("hates_flavor", out var htEl) && htEl.ValueKind == JsonValueKind.Object ? htEl.GetProperty("name").GetString() : null;

                    var existing = await _db.Natures.FindAsync(new object[] { id }, ct);
                    if (existing == null)
                    {
                        _db.Natures.Add(new DbNature
                        {
                            Id = id,
                            Name = name,
                            DisplayName = FormatDisplayName(name),
                            IncreasedStat = inc,
                            DecreasedStat = dec,
                            LikesFlavor = likes,
                            HatesFlavor = hates
                        });
                    }
                    else
                    {
                        existing.Name = name;
                        existing.DisplayName = FormatDisplayName(name);
                        existing.IncreasedStat = inc;
                        existing.DecreasedStat = dec;
                        existing.LikesFlavor = likes;
                        existing.HatesFlavor = hates;
                    }
                    imported++;
                }
                await _db.SaveChangesAsync(ct);
            }

            log.Status = "Success";
            log.RecordsImported = imported;
            log.CompletedAt = DateTime.UtcNow;
            log.Details = $"Successfully imported {imported} natures.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error importing natures");
            log.Status = "Failed";
            log.Details = ex.Message;
            log.CompletedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(ct);
        return imported;
    }

    public async Task<int> ImportVersionGroupsAsync(CancellationToken ct = default)
    {
        var log = new DbDataImportLog { ResourceType = "VersionGroups", StartedAt = DateTime.UtcNow };
        _db.ImportLogs.Add(log);
        await _db.SaveChangesAsync(ct);

        int imported = 0;
        try
        {
            using var doc = await FetchJsonAsync("version-group?limit=50", ct);
            if (doc != null)
            {
                var results = doc.RootElement.GetProperty("results").EnumerateArray();
                foreach (var item in results)
                {
                    ct.ThrowIfCancellationRequested();
                    var name = item.GetProperty("name").GetString() ?? "";
                    if (string.IsNullOrEmpty(name)) continue;

                    using var vgDoc = await FetchJsonAsync($"version-group/{name}", ct);
                    if (vgDoc == null) continue;

                    var root = vgDoc.RootElement;
                    int id = root.GetProperty("id").GetInt32();
                    int order = root.TryGetProperty("order", out var oEl) ? oEl.GetInt32() : id;
                    string? gen = root.TryGetProperty("generation", out var gEl) && gEl.ValueKind == JsonValueKind.Object ? gEl.GetProperty("name").GetString() : null;

                    var vg = await _db.VersionGroups.Include(v => v.GameVersions).FirstOrDefaultAsync(v => v.Id == id, ct);
                    if (vg == null)
                    {
                        vg = new DbVersionGroup
                        {
                            Id = id,
                            Name = name,
                            DisplayName = FormatDisplayName(name),
                            GenerationName = gen,
                            Order = order
                        };
                        _db.VersionGroups.Add(vg);
                    }
                    else
                    {
                        vg.Name = name;
                        vg.DisplayName = FormatDisplayName(name);
                        vg.GenerationName = gen;
                        vg.Order = order;
                    }

                    if (root.TryGetProperty("versions", out var vArr) && vArr.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var verEl in vArr.EnumerateArray())
                        {
                            var vName = verEl.GetProperty("name").GetString() ?? "";
                            var vUrl = verEl.GetProperty("url").GetString() ?? "";
                            int vId = ParseIdFromUrl(vUrl);
                            if (vId > 0 && !vg.GameVersions.Any(gv => gv.Id == vId))
                            {
                                vg.GameVersions.Add(new DbGameVersion
                                {
                                    Id = vId,
                                    Name = vName,
                                    DisplayName = FormatDisplayName(vName),
                                    VersionGroupId = id
                                });
                            }
                        }
                    }
                    imported++;
                }
                await _db.SaveChangesAsync(ct);
            }

            log.Status = "Success";
            log.RecordsImported = imported;
            log.CompletedAt = DateTime.UtcNow;
            log.Details = $"Successfully imported {imported} version groups.";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error importing version groups");
            log.Status = "Failed";
            log.Details = ex.Message;
            log.CompletedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(ct);
        return imported;
    }

    public async Task<DbAbility?> ImportAbilityAsync(string nameOrId, CancellationToken ct = default)
    {
        using var doc = await FetchJsonAsync($"ability/{nameOrId}", ct);
        if (doc == null) return null;

        var root = doc.RootElement;
        int id = root.GetProperty("id").GetInt32();
        string name = root.GetProperty("name").GetString() ?? "";
        string? gen = root.TryGetProperty("generation", out var gEl) && gEl.ValueKind == JsonValueKind.Object ? gEl.GetProperty("name").GetString() : null;

        string? shortEffect = null;
        string? desc = null;
        if (root.TryGetProperty("effect_entries", out var effArr))
        {
            foreach (var e in effArr.EnumerateArray())
            {
                if (e.TryGetProperty("language", out var lang) && lang.GetProperty("name").GetString() == "en")
                {
                    shortEffect = e.TryGetProperty("short_effect", out var se) ? se.GetString() : null;
                    desc = e.TryGetProperty("effect", out var ef) ? ef.GetString() : null;
                    break;
                }
            }
        }

        var existing = await _db.Abilities.FindAsync(new object[] { id }, ct);
        if (existing == null)
        {
            existing = new DbAbility
            {
                Id = id,
                Name = name,
                DisplayName = FormatDisplayName(name),
                Generation = gen,
                ShortEffect = shortEffect,
                Description = desc
            };
            _db.Abilities.Add(existing);
        }
        else
        {
            existing.Name = name;
            existing.DisplayName = FormatDisplayName(name);
            existing.Generation = gen;
            existing.ShortEffect = shortEffect;
            existing.Description = desc;
        }

        await _db.SaveChangesAsync(ct);
        return existing;
    }

    public async Task<DbMove?> ImportMoveAsync(string nameOrId, CancellationToken ct = default)
    {
        using var doc = await FetchJsonAsync($"move/{nameOrId}", ct);
        if (doc == null) return null;

        var root = doc.RootElement;
        int id = root.GetProperty("id").GetInt32();
        string name = root.GetProperty("name").GetString() ?? "";
        int? power = root.TryGetProperty("power", out var pEl) && pEl.ValueKind == JsonValueKind.Number ? pEl.GetInt32() : null;
        int? accuracy = root.TryGetProperty("accuracy", out var aEl) && aEl.ValueKind == JsonValueKind.Number ? aEl.GetInt32() : null;
        int? pp = root.TryGetProperty("pp", out var ppEl) && ppEl.ValueKind == JsonValueKind.Number ? ppEl.GetInt32() : null;
        int priority = root.TryGetProperty("priority", out var prEl) && prEl.ValueKind == JsonValueKind.Number ? prEl.GetInt32() : 0;
        string? dmgClass = root.TryGetProperty("damage_class", out var dcEl) && dcEl.ValueKind == JsonValueKind.Object ? dcEl.GetProperty("name").GetString() : null;
        string? typeName = root.TryGetProperty("type", out var tEl) && tEl.ValueKind == JsonValueKind.Object ? FormatDisplayName(tEl.GetProperty("name").GetString() ?? "") : null;

        string? desc = null;
        if (root.TryGetProperty("flavor_text_entries", out var flArr))
        {
            foreach (var f in flArr.EnumerateArray())
            {
                if (f.TryGetProperty("language", out var lang) && lang.GetProperty("name").GetString() == "en")
                {
                    desc = f.TryGetProperty("flavor_text", out var ft) ? ft.GetString()?.Replace("\n", " ").Replace("\f", " ") : null;
                    break;
                }
            }
        }

        var existing = await _db.Moves.FindAsync(new object[] { id }, ct);
        if (existing == null)
        {
            existing = new DbMove
            {
                Id = id,
                Name = name,
                DisplayName = FormatDisplayName(name),
                Power = power,
                Accuracy = accuracy,
                PP = pp,
                Priority = priority,
                DamageClass = dmgClass,
                TypeName = typeName,
                Description = desc
            };
            _db.Moves.Add(existing);
        }
        else
        {
            existing.Name = name;
            existing.DisplayName = FormatDisplayName(name);
            existing.Power = power;
            existing.Accuracy = accuracy;
            existing.PP = pp;
            existing.Priority = priority;
            existing.DamageClass = dmgClass;
            existing.TypeName = typeName;
            existing.Description = desc;
        }

        await _db.SaveChangesAsync(ct);
        return existing;
    }

    public async Task<DbEvolutionChain?> ImportEvolutionChainAsync(int chainId, CancellationToken ct = default)
    {
        var existing = await _db.EvolutionChains
            .Include(c => c.Evolutions)
            .FirstOrDefaultAsync(c => c.Id == chainId, ct);

        using var doc = await FetchJsonAsync($"evolution-chain/{chainId}", ct);
        if (doc == null) return existing;

        var root = doc.RootElement;
        existing ??= new DbEvolutionChain { Id = chainId };
        if (_db.Entry(existing).State == EntityState.Detached)
        {
            _db.EvolutionChains.Add(existing);
        }

        if (root.TryGetProperty("chain", out var chainEl))
        {
            _db.Evolutions.RemoveRange(existing.Evolutions);
            existing.Evolutions.Clear();
            ParseEvolutionRecursive(existing, chainEl);
        }

        await _db.SaveChangesAsync(ct);
        return existing;
    }

    private void ParseEvolutionRecursive(DbEvolutionChain chain, JsonElement current)
    {
        if (!current.TryGetProperty("species", out var currentSpecies)) return;
        var fromName = currentSpecies.GetProperty("name").GetString() ?? "";
        int fromId = ParseIdFromUrl(currentSpecies.GetProperty("url").GetString() ?? "");

        if (current.TryGetProperty("evolves_to", out var evolvesToArr) && evolvesToArr.ValueKind == JsonValueKind.Array)
        {
            foreach (var toEl in evolvesToArr.EnumerateArray())
            {
                if (!toEl.TryGetProperty("species", out var toSpecies)) continue;
                var toName = toSpecies.GetProperty("name").GetString() ?? "";
                int toId = ParseIdFromUrl(toSpecies.GetProperty("url").GetString() ?? "");

                string trigger = "level-up";
                int? minLevel = null;
                string? item = null;
                string? heldItem = null;
                string? timeOfDay = null;
                string? knownMove = null;
                string? location = null;

                if (toEl.TryGetProperty("evolution_details", out var detailsArr) && detailsArr.ValueKind == JsonValueKind.Array && detailsArr.GetArrayLength() > 0)
                {
                    var detail = detailsArr[0];
                    if (detail.TryGetProperty("trigger", out var trEl))
                    {
                        trigger = trEl.GetProperty("name").GetString() ?? "level-up";
                    }
                    if (detail.TryGetProperty("min_level", out var ml) && ml.ValueKind == JsonValueKind.Number)
                    {
                        minLevel = ml.GetInt32();
                    }
                    if (detail.TryGetProperty("item", out var itm) && itm.ValueKind == JsonValueKind.Object)
                    {
                        item = FormatDisplayName(itm.GetProperty("name").GetString() ?? "");
                    }
                    if (detail.TryGetProperty("held_item", out var hld) && hld.ValueKind == JsonValueKind.Object)
                    {
                        heldItem = FormatDisplayName(hld.GetProperty("name").GetString() ?? "");
                    }
                    if (detail.TryGetProperty("time_of_day", out var tod) && tod.ValueKind == JsonValueKind.String)
                    {
                        timeOfDay = tod.GetString();
                    }
                    if (detail.TryGetProperty("known_move", out var km) && km.ValueKind == JsonValueKind.Object)
                    {
                        knownMove = FormatDisplayName(km.GetProperty("name").GetString() ?? "");
                    }
                    if (detail.TryGetProperty("location", out var loc) && loc.ValueKind == JsonValueKind.Object)
                    {
                        location = FormatDisplayName(loc.GetProperty("name").GetString() ?? "");
                    }
                }

                chain.Evolutions.Add(new DbPokemonEvolution
                {
                    EvolutionChainId = chain.Id,
                    FromSpeciesId = fromId,
                    FromPokemonName = FormatDisplayName(fromName),
                    ToSpeciesId = toId,
                    ToPokemonName = FormatDisplayName(toName),
                    Trigger = trigger,
                    MinLevel = minLevel,
                    ItemName = item,
                    HeldItemName = heldItem,
                    TimeOfDay = timeOfDay,
                    KnownMoveName = knownMove,
                    Location = location
                });

                ParseEvolutionRecursive(chain, toEl);
            }
        }
    }

    public async Task<DbPokemonSpecies?> ImportSpeciesAsync(int speciesId, bool overwrite = false, CancellationToken ct = default)
    {
        var existing = await _db.Species
            .Include(s => s.EvolutionChain)
                .ThenInclude(ec => ec!.Evolutions)
            .FirstOrDefaultAsync(s => s.Id == speciesId, ct);

        bool isComplete = existing != null && 
                          !string.IsNullOrEmpty(existing.Genus) && 
                          (!existing.EvolutionChainId.HasValue || (existing.EvolutionChain != null && existing.EvolutionChain.Evolutions.Count > 0));

        if (!overwrite && isComplete)
        {
            return existing;
        }

        using var doc = await FetchJsonAsync($"pokemon-species/{speciesId}", ct);
        if (doc == null) return existing;

        var root = doc.RootElement;
        string name = root.GetProperty("name").GetString() ?? "";
        int order = root.TryGetProperty("order", out var oEl) ? oEl.GetInt32() : speciesId;
        int genderRate = root.TryGetProperty("gender_rate", out var grEl) ? grEl.GetInt32() : -1;
        int captureRate = root.TryGetProperty("capture_rate", out var crEl) ? crEl.GetInt32() : 45;
        int baseHappiness = root.TryGetProperty("base_happiness", out var bhEl) ? bhEl.GetInt32() : 70;
        bool isBaby = root.TryGetProperty("is_baby", out var ibEl) && ibEl.GetBoolean();
        bool isLegendary = root.TryGetProperty("is_legendary", out var ilEl) && ilEl.GetBoolean();
        bool isMythical = root.TryGetProperty("is_mythical", out var imEl) && imEl.GetBoolean();
        int hatchCounter = root.TryGetProperty("hatch_counter", out var hcEl) ? hcEl.GetInt32() : 20;
        bool hasGenderDiff = root.TryGetProperty("has_gender_differences", out var hgd) && hgd.GetBoolean();
        bool formsSwitchable = root.TryGetProperty("forms_switchable", out var fs) && fs.GetBoolean();
        string? growthRate = root.TryGetProperty("growth_rate", out var gr) && gr.ValueKind == JsonValueKind.Object ? gr.GetProperty("name").GetString() : null;
        string? genName = root.TryGetProperty("generation", out var gnr) && gnr.ValueKind == JsonValueKind.Object ? gnr.GetProperty("name").GetString() : null;

        int? evoChainId = null;
        if (root.TryGetProperty("evolution_chain", out var evc) && evc.ValueKind == JsonValueKind.Object)
        {
            evoChainId = ParseIdFromUrl(evc.GetProperty("url").GetString() ?? "");
        }

        // CRITICAL: Ensure EvolutionChain exists in DB before species references it
        if (evoChainId.HasValue)
        {
            var chainExists = await _db.EvolutionChains.AnyAsync(e => e.Id == evoChainId.Value, ct);
            if (!chainExists)
            {
                _db.EvolutionChains.Add(new DbEvolutionChain { Id = evoChainId.Value });
                await _db.SaveChangesAsync(ct);
                await ImportEvolutionChainAsync(evoChainId.Value, ct);
            }
            else
            {
                var hasEvos = await _db.Evolutions.AnyAsync(e => e.EvolutionChainId == evoChainId.Value, ct);
                if (!hasEvos || overwrite)
                {
                    await ImportEvolutionChainAsync(evoChainId.Value, ct);
                }
            }
        }

        string? genus = null;
        if (root.TryGetProperty("genera", out var genArr))
        {
            foreach (var g in genArr.EnumerateArray())
            {
                if (g.TryGetProperty("language", out var lang) && lang.GetProperty("name").GetString() == "en")
                {
                    genus = g.TryGetProperty("genus", out var gn) ? gn.GetString() : null;
                    break;
                }
            }
        }

        string? flavorText = null;
        if (root.TryGetProperty("flavor_text_entries", out var fteArr))
        {
            foreach (var ft in fteArr.EnumerateArray())
            {
                if (ft.TryGetProperty("language", out var lang) && lang.GetProperty("name").GetString() == "en")
                {
                    flavorText = ft.TryGetProperty("flavor_text", out var tx) ? tx.GetString()?.Replace("\n", " ").Replace("\f", " ") : null;
                    break;
                }
            }
        }

        if (existing == null)
        {
            existing = new DbPokemonSpecies
            {
                Id = speciesId,
                Name = FormatDisplayName(name),
                Order = order,
                GenderRate = genderRate,
                CaptureRate = captureRate,
                BaseHappiness = baseHappiness,
                IsBaby = isBaby,
                IsLegendary = isLegendary,
                IsMythical = isMythical,
                HatchCounter = hatchCounter,
                HasGenderDifferences = hasGenderDiff,
                FormsSwitchable = formsSwitchable,
                GrowthRate = growthRate,
                EvolutionChainId = evoChainId,
                Genus = genus,
                FlavorText = flavorText,
                GenerationName = genName
            };
            _db.Species.Add(existing);
        }
        else
        {
            existing.Name = FormatDisplayName(name);
            existing.Order = order;
            existing.GenderRate = genderRate;
            existing.CaptureRate = captureRate;
            existing.BaseHappiness = baseHappiness;
            existing.IsBaby = isBaby;
            existing.IsLegendary = isLegendary;
            existing.IsMythical = isMythical;
            existing.HatchCounter = hatchCounter;
            existing.HasGenderDifferences = hasGenderDiff;
            existing.FormsSwitchable = formsSwitchable;
            existing.GrowthRate = growthRate;
            existing.EvolutionChainId = evoChainId;
            existing.Genus = genus ?? existing.Genus;
            existing.FlavorText = flavorText ?? existing.FlavorText;
            existing.GenerationName = genName ?? existing.GenerationName;
        }

        await _db.SaveChangesAsync(ct);
        return existing;
    }

    public async Task<DbPokemon?> ImportPokemonAsync(int pokemonId, bool overwrite = false, CancellationToken ct = default)
    {
        var existingPokemon = await _db.Pokemons
            .Include(p => p.Species)
                .ThenInclude(s => s!.EvolutionChain)
                    .ThenInclude(ec => ec!.Evolutions)
            .Include(p => p.Stats)
            .Include(p => p.Types)
            .Include(p => p.Abilities)
            .Include(p => p.Forms)
            .Include(p => p.Learnsets)
            .FirstOrDefaultAsync(p => p.Id == pokemonId, ct);

        bool hasSpecies = existingPokemon?.Species != null && 
                          (!existingPokemon.Species.EvolutionChainId.HasValue || 
                           (existingPokemon.Species.EvolutionChain != null && existingPokemon.Species.EvolutionChain.Evolutions.Count > 0));
        bool hasStats = existingPokemon != null && existingPokemon.Stats.Count >= 6;
        bool hasTypes = existingPokemon != null && existingPokemon.Types.Count >= 1;
        bool hasAbilities = existingPokemon != null && existingPokemon.Abilities.Count >= 1;
        bool hasForms = existingPokemon != null && existingPokemon.Forms.Count >= 1;
        bool hasLearnsets = existingPokemon != null && existingPokemon.Learnsets.Count >= 1;
        bool hasArtwork = existingPokemon != null && !string.IsNullOrEmpty(existingPokemon.ArtworkUrl);

        // If completely imported and no overwrite requested, skip network calls
        if (!overwrite && existingPokemon != null && hasSpecies && hasStats && hasTypes && hasAbilities && hasForms && hasLearnsets && hasArtwork)
        {
            _logger.LogDebug("Pokémon #{Id} ({Name}) is already complete across all categories, skipping API fetch.", pokemonId, existingPokemon.Name);
            return existingPokemon;
        }

        using var pokeDoc = await FetchJsonAsync($"pokemon/{pokemonId}", ct);
        if (pokeDoc == null) return existingPokemon;

        var pRoot = pokeDoc.RootElement;
        string rawName = pRoot.GetProperty("name").GetString() ?? "";
        int height = pRoot.GetProperty("height").GetInt32();
        int weight = pRoot.GetProperty("weight").GetInt32();
        int order = pRoot.TryGetProperty("order", out var ordEl) ? ordEl.GetInt32() : pokemonId;
        int? baseExp = pRoot.TryGetProperty("base_experience", out var beEl) && beEl.ValueKind == JsonValueKind.Number ? beEl.GetInt32() : null;
        bool isDefault = pRoot.TryGetProperty("is_default", out var idEl) ? idEl.GetBoolean() : true;

        int speciesId = pokemonId;
        if (pRoot.TryGetProperty("species", out var spEl))
        {
            speciesId = ParseIdFromUrl(spEl.GetProperty("url").GetString() ?? "");
            if (speciesId == 0) speciesId = pokemonId;
        }

        // 1. Category: Species & Evolution
        if (!hasSpecies || overwrite)
        {
            await ImportSpeciesAsync(speciesId, overwrite, ct);
        }

        var pokemon = existingPokemon ?? new DbPokemon { Id = pokemonId };
        if (_db.Entry(pokemon).State == EntityState.Detached)
        {
            _db.Pokemons.Add(pokemon);
        }

        // Critical Requirement 1: Distinguish Pokemon ID, Species ID, and National Pokédex Number
        pokemon.SpeciesId = speciesId;
        pokemon.PokedexNumber = $"#{speciesId:D4}";
        pokemon.Name = FormatPokemonDisplayName(rawName, speciesId);
        pokemon.Height = height;
        pokemon.Weight = weight;
        pokemon.Order = order;
        pokemon.BaseExperience = baseExp;
        pokemon.IsDefault = isDefault;

        // Sprites & Artwork
        if (pRoot.TryGetProperty("sprites", out var spritEl))
        {
            pokemon.SpriteFrontDefault = spritEl.TryGetProperty("front_default", out var fd) && fd.ValueKind == JsonValueKind.String ? fd.GetString() : pokemon.SpriteFrontDefault;
            pokemon.SpriteFrontShiny = spritEl.TryGetProperty("front_shiny", out var fs) && fs.ValueKind == JsonValueKind.String ? fs.GetString() : pokemon.SpriteFrontShiny;

            if (spritEl.TryGetProperty("other", out var othEl) && othEl.TryGetProperty("official-artwork", out var offEl))
            {
                pokemon.ArtworkUrl = offEl.TryGetProperty("front_default", out var offFd) && offFd.ValueKind == JsonValueKind.String ? offFd.GetString() : pokemon.ArtworkUrl;
                pokemon.ArtworkShinyUrl = offEl.TryGetProperty("front_shiny", out var offFs) && offFs.ValueKind == JsonValueKind.String ? offFs.GetString() : pokemon.ArtworkShinyUrl;
            }
        }
        pokemon.ArtworkUrl ??= $"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{pokemonId}.png";

        if (pRoot.TryGetProperty("cries", out var cryEl) && cryEl.TryGetProperty("latest", out var crLt) && crLt.ValueKind == JsonValueKind.String)
        {
            pokemon.CryUrl = crLt.GetString();
        }

        // 2. Category: Stats
        if (!hasStats || overwrite)
        {
            if (pRoot.TryGetProperty("stats", out var statsArr))
            {
                foreach (var st in statsArr.EnumerateArray())
                {
                    var sName = st.GetProperty("stat").GetProperty("name").GetString() ?? "";
                    int baseStat = st.GetProperty("base_stat").GetInt32();
                    int effort = st.GetProperty("effort").GetInt32();

                    var existingStat = pokemon.Stats.FirstOrDefault(s => s.StatName.Equals(sName, StringComparison.OrdinalIgnoreCase));
                    if (existingStat == null)
                    {
                        pokemon.Stats.Add(new DbPokemonStat
                        {
                            PokemonId = pokemonId,
                            StatName = sName,
                            BaseStat = baseStat,
                            Effort = effort
                        });
                    }
                    else if (overwrite)
                    {
                        existingStat.BaseStat = baseStat;
                        existingStat.Effort = effort;
                    }
                }
            }
        }

        // 3. Category: Types
        if (!hasTypes || overwrite)
        {
            if (overwrite)
            {
                _db.Types.RemoveRange(pokemon.Types);
                pokemon.Types.Clear();
            }

            if (pRoot.TryGetProperty("types", out var typesArr))
            {
                foreach (var tp in typesArr.EnumerateArray())
                {
                    int slot = tp.GetProperty("slot").GetInt32();
                    var tName = FormatDisplayName(tp.GetProperty("type").GetProperty("name").GetString() ?? "");

                    var existingType = pokemon.Types.FirstOrDefault(t => t.Slot == slot);
                    if (existingType == null)
                    {
                        pokemon.Types.Add(new DbPokemonType
                        {
                            PokemonId = pokemonId,
                            Slot = slot,
                            TypeName = tName
                        });
                    }
                    else
                    {
                        existingType.TypeName = tName;
                    }
                }
            }
        }

        // 4. Category: Abilities
        if (!hasAbilities || overwrite)
        {
            if (overwrite)
            {
                _db.PokemonAbilities.RemoveRange(pokemon.Abilities);
                pokemon.Abilities.Clear();
            }

            if (pRoot.TryGetProperty("abilities", out var abArr))
            {
                foreach (var abEl in abArr.EnumerateArray())
                {
                    bool isHidden = abEl.GetProperty("is_hidden").GetBoolean();
                    int slot = abEl.GetProperty("slot").GetInt32();
                    var abObj = abEl.GetProperty("ability");
                    var abName = abObj.GetProperty("name").GetString() ?? "";
                    int abId = ParseIdFromUrl(abObj.GetProperty("url").GetString() ?? "");

                    if (abId > 0 && !await _db.Abilities.AnyAsync(a => a.Id == abId, ct))
                    {
                        await ImportAbilityAsync(abName, ct);
                    }

                    var existingAb = pokemon.Abilities.FirstOrDefault(a => a.AbilityId == abId);
                    if (existingAb == null)
                    {
                        pokemon.Abilities.Add(new DbPokemonAbility
                        {
                            PokemonId = pokemonId,
                            AbilityId = abId,
                            IsHidden = isHidden,
                            Slot = slot
                        });
                    }
                    else if (overwrite)
                    {
                        existingAb.IsHidden = isHidden;
                        existingAb.Slot = slot;
                    }
                }
            }
        }

        // 5. Category: Forms
        if (!hasForms || overwrite)
        {
            if (pRoot.TryGetProperty("forms", out var formsArr))
            {
                foreach (var fmEl in formsArr.EnumerateArray())
                {
                    var fName = fmEl.GetProperty("name").GetString() ?? "";
                    int fId = ParseIdFromUrl(fmEl.GetProperty("url").GetString() ?? "");
                    if (fId == 0) fId = pokemonId;

                    bool isMega = fName.Contains("-mega") || fName.EndsWith("mega") || fName.Contains("mega-");
                    bool isBattleOnly = isMega || fName.Contains("-gmax") || fName.EndsWith("gmax") || fName.Contains("-totem");
                    string formVariant = FormatFormVariantName(fName);

                    var existingForm = pokemon.Forms.FirstOrDefault(f => f.Id == fId) 
                                       ?? await _db.Forms.FirstOrDefaultAsync(f => f.Id == fId, ct);
                    if (existingForm == null)
                    {
                        var newForm = new DbPokemonForm
                        {
                            Id = fId,
                            PokemonId = pokemonId,
                            Name = FormatPokemonDisplayName(fName, speciesId),
                            FormName = formVariant,
                            IsDefault = isDefault,
                            IsMega = isMega,
                            IsBattleOnly = isBattleOnly,
                            SpriteUrl = pokemon.SpriteFrontDefault
                        };
                        pokemon.Forms.Add(newForm);
                        if (_db.Entry(newForm).State == EntityState.Detached)
                        {
                            _db.Forms.Add(newForm);
                        }
                    }
                    else if (overwrite)
                    {
                        existingForm.PokemonId = pokemonId;
                        existingForm.Name = FormatPokemonDisplayName(fName, speciesId);
                        existingForm.FormName = formVariant;
                        existingForm.IsDefault = isDefault;
                        existingForm.IsMega = isMega;
                        existingForm.IsBattleOnly = isBattleOnly;
                        existingForm.SpriteUrl = pokemon.SpriteFrontDefault;
                    }
                }
            }
        }

        // 6. Category: Moves & Learnsets
        if (!hasLearnsets || overwrite)
        {
            if (overwrite)
            {
                _db.Learnsets.RemoveRange(pokemon.Learnsets);
                pokemon.Learnsets.Clear();
            }

            if (pRoot.TryGetProperty("moves", out var movesArr))
            {
                var existingMoveIds = await _db.Moves.Select(m => m.Id).ToHashSetAsync(ct);
                var movesToProcess = movesArr.EnumerateArray().Take(80).ToList();

                foreach (var mvItem in movesToProcess)
                {
                    var mvObj = mvItem.GetProperty("move");
                    var mvName = mvObj.GetProperty("name").GetString() ?? "";
                    int mvId = ParseIdFromUrl(mvObj.GetProperty("url").GetString() ?? "");
                    if (mvId == 0) continue;

                    if (!existingMoveIds.Contains(mvId))
                    {
                        _db.Moves.Add(new DbMove
                        {
                            Id = mvId,
                            Name = mvName,
                            DisplayName = FormatDisplayName(mvName),
                            TypeName = "Normal",
                            Power = 50,
                            Accuracy = 100,
                            PP = 20,
                            DamageClass = "physical"
                        });
                        existingMoveIds.Add(mvId);
                        await _db.SaveChangesAsync(ct);
                    }

                    if (mvItem.TryGetProperty("version_group_details", out var vgdArr))
                    {
                        foreach (var vgd in vgdArr.EnumerateArray().Take(4))
                        {
                            int level = vgd.GetProperty("level_learned_at").GetInt32();
                            var method = vgd.GetProperty("move_learn_method").GetProperty("name").GetString() ?? "level-up";
                            var vgName = vgd.GetProperty("version_group").GetProperty("name").GetString() ?? "scarlet-violet";

                            bool alreadyExists = pokemon.Learnsets.Any(l => 
                                l.MoveId == mvId && 
                                l.VersionGroupName == vgName && 
                                l.LearnMethod == method && 
                                l.LevelLearnedAt == level);

                            if (!alreadyExists)
                            {
                                pokemon.Learnsets.Add(new DbPokemonLearnset
                                {
                                    PokemonId = pokemonId,
                                    MoveId = mvId,
                                    LevelLearnedAt = level,
                                    LearnMethod = method,
                                    VersionGroupName = vgName
                                });
                            }
                        }
                    }
                }
            }
        }

        await _db.SaveChangesAsync(ct);
        return pokemon;
    }

    public async Task<List<DbPokemon>> ImportSpeciesWithVarietiesAsync(
        int speciesId, 
        bool includeVarieties = true, 
        bool overwrite = false, 
        CancellationToken ct = default)
    {
        var resultList = new List<DbPokemon>();

        // 1. Ensure base species & evolution chain
        var species = await ImportSpeciesAsync(speciesId, overwrite, ct);
        if (species == null) return resultList;

        // 2. Fetch species details to inspect all varieties
        using var doc = await FetchJsonAsync($"pokemon-species/{speciesId}", ct);
        if (doc == null)
        {
            var defaultP = await ImportPokemonAsync(speciesId, overwrite, ct);
            if (defaultP != null) resultList.Add(defaultP);
            return resultList;
        }

        var root = doc.RootElement;
        if (root.TryGetProperty("varieties", out var varArr) && varArr.ValueKind == JsonValueKind.Array)
        {
            foreach (var v in varArr.EnumerateArray())
            {
                bool isDef = v.TryGetProperty("is_default", out var idEl) && idEl.GetBoolean();
                if (!includeVarieties && !isDef) continue;

                var pokeObj = v.GetProperty("pokemon");
                int pokeId = ParseIdFromUrl(pokeObj.GetProperty("url").GetString() ?? "");
                if (pokeId <= 0) continue;

                var p = await ImportPokemonAsync(pokeId, overwrite, ct);
                if (p != null)
                {
                    resultList.Add(p);
                }
            }
        }
        else
        {
            var defaultP = await ImportPokemonAsync(speciesId, overwrite, ct);
            if (defaultP != null) resultList.Add(defaultP);
        }

        return resultList;
    }

    public async Task<BatchImportResult> ImportRangeAsync(
        int startSpeciesId, 
        int endSpeciesId, 
        int batchSize = 20, 
        bool includeVarieties = true, 
        bool overwrite = false, 
        CancellationToken ct = default)
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        var result = new BatchImportResult
        {
            StartSpeciesId = startSpeciesId,
            EndSpeciesId = endSpeciesId,
            BatchSize = batchSize
        };

        var log = new DbDataImportLog
        {
            ResourceType = "BatchRangeImport",
            StartedAt = DateTime.UtcNow,
            Status = "Running",
            Details = $"Importing species range {startSpeciesId}..{endSpeciesId} (batchSize={batchSize}, varieties={includeVarieties}, overwrite={overwrite})"
        };
        _db.ImportLogs.Add(log);
        await _db.SaveChangesAsync(ct);

        _logger.LogInformation(">>> Starting Batch Range Import: Species #{Start} to #{End}...", startSpeciesId, endSpeciesId);

        for (int current = startSpeciesId; current <= endSpeciesId; current += batchSize)
        {
            int batchEnd = Math.Min(current + batchSize - 1, endSpeciesId);
            _logger.LogInformation("Processing batch species #{BatchStart} to #{BatchEnd}...", current, batchEnd);

            for (int sId = current; sId <= batchEnd; sId++)
            {
                ct.ThrowIfCancellationRequested();
                result.TotalSpeciesAttempted++;

                try
                {
                    var imported = await ImportSpeciesWithVarietiesAsync(sId, includeVarieties, overwrite, ct);
                    result.TotalSpeciesSucceeded++;
                    result.TotalPokemonImported += imported.Count;
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to import species #{SpeciesId}", sId);
                    result.Errors.Add($"Species #{sId}: {ex.Message}");
                }

                // Rate-limit backoff between species to prevent 429
                await Task.Delay(150, ct);
            }

            // Update log after each batch chunk
            log.RecordsImported = result.TotalPokemonImported;
            log.Details = $"In progress: {result.TotalSpeciesSucceeded}/{result.TotalSpeciesAttempted} species succeeded. Total Pokémon imported: {result.TotalPokemonImported}. Errors: {result.TotalErrors}";
            await _db.SaveChangesAsync(ct);
        }

        sw.Stop();
        result.Duration = sw.Elapsed;

        log.Status = result.TotalErrors == 0 ? "Success" : "CompletedWithErrors";
        log.CompletedAt = DateTime.UtcNow;
        log.RecordsImported = result.TotalPokemonImported;
        log.Details = $"Completed in {sw.Elapsed.TotalSeconds:F1}s. Species {result.TotalSpeciesSucceeded}/{result.TotalSpeciesAttempted} succeeded. Total Pokémon (including varieties): {result.TotalPokemonImported}. Errors: {result.TotalErrors}";
        await _db.SaveChangesAsync(ct);

        _logger.LogInformation(">>> Batch Range Import completed in {Duration:F1}s. Total Pokémon: {Total}, Errors: {Errors}", 
            sw.Elapsed.TotalSeconds, result.TotalPokemonImported, result.TotalErrors);

        return result;
    }

    public async Task<int> ImportItemsAsync(CancellationToken ct = default)
    {
        var log = new DbDataImportLog { ResourceType = "Items", StartedAt = DateTime.UtcNow };
        _db.ImportLogs.Add(log);
        await _db.SaveChangesAsync(ct);

        var keyItems = new[]
        {
            "choice-specs", "choice-band", "choice-scarf", "life-orb", "focus-sash",
            "rocky-helmet", "heavy-duty-boots", "leftovers", "assault-vest", "booster-energy",
            "lum-berry", "sitrus-berry", "air-balloon", "eviolite", "covert-cloak"
        };

        int imported = 0;
        foreach (var itemName in keyItems)
        {
            ct.ThrowIfCancellationRequested();
            using var doc = await FetchJsonAsync($"item/{itemName}", ct);
            if (doc == null) continue;

            var root = doc.RootElement;
            int id = root.GetProperty("id").GetInt32();
            string name = root.GetProperty("name").GetString() ?? "";
            int cost = root.TryGetProperty("cost", out var cEl) ? cEl.GetInt32() : 0;
            string? cat = root.TryGetProperty("category", out var catEl) && catEl.ValueKind == JsonValueKind.Object ? catEl.GetProperty("name").GetString() : null;
            string? sprite = root.TryGetProperty("sprites", out var spEl) && spEl.TryGetProperty("default", out var dEl) && dEl.ValueKind == JsonValueKind.String ? dEl.GetString() : null;

            string? effect = null;
            if (root.TryGetProperty("effect_entries", out var effArr))
            {
                foreach (var e in effArr.EnumerateArray())
                {
                    if (e.TryGetProperty("language", out var lang) && lang.GetProperty("name").GetString() == "en")
                    {
                        effect = e.TryGetProperty("short_effect", out var se) ? se.GetString() : null;
                        break;
                    }
                }
            }

            var existing = await _db.Items.FindAsync(new object[] { id }, ct);
            if (existing == null)
            {
                _db.Items.Add(new DbItem
                {
                    Id = id,
                    Name = name,
                    DisplayName = FormatDisplayName(name),
                    Category = cat,
                    Cost = cost,
                    SpriteUrl = sprite,
                    Effect = effect
                });
            }
            else
            {
                existing.Name = name;
                existing.DisplayName = FormatDisplayName(name);
                existing.Category = cat;
                existing.Cost = cost;
                existing.SpriteUrl = sprite;
                existing.Effect = effect;
            }
            imported++;
        }

        await _db.SaveChangesAsync(ct);
        log.Status = "Success";
        log.RecordsImported = imported;
        log.CompletedAt = DateTime.UtcNow;
        log.Details = $"Imported {imported} standard items.";
        await _db.SaveChangesAsync(ct);
        return imported;
    }

    public async Task<int> SeedInitialDatasetAsync(CancellationToken ct = default)
    {
        // 1. Core Reference Data
        await ImportNaturesAsync(ct);
        await ImportVersionGroupsAsync(ct);
        await ImportItemsAsync(ct);

        // 2. High Priority Pokemon IDs (Starters Gen 1, Pikachu, Gengar, Lucario, Garchomp, Sylveon, etc.)
        var priorityIds = new[]
        {
            1, 2, 3,       // Bulbasaur, Ivysaur, Venusaur
            4, 5, 6,       // Charmander, Charmeleon, Charizard
            7, 8, 9,       // Squirtle, Wartortle, Blastoise
            25, 26,        // Pikachu, Raichu
            94,            // Gengar
            130,           // Gyarados
            133, 134, 135, 136, // Eevee, Vaporeon, Jolteon, Flareon
            149,           // Dragonite
            150,           // Mewtwo
            445,           // Garchomp
            448,           // Lucario
            700            // Sylveon
        };

        var log = new DbDataImportLog { ResourceType = "PokemonInitialSeed", StartedAt = DateTime.UtcNow };
        _db.ImportLogs.Add(log);
        await _db.SaveChangesAsync(ct);

        int importedCount = 0;
        foreach (var id in priorityIds)
        {
            ct.ThrowIfCancellationRequested();
            try
            {
                var p = await ImportPokemonAsync(id, overwrite: false, ct);
                if (p != null) importedCount++;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to import Pokemon #{Id}", id);
            }
        }

        log.Status = "Success";
        log.RecordsImported = importedCount;
        log.CompletedAt = DateTime.UtcNow;
        log.Details = $"Seeded {importedCount} verified real Pokémon from PokéAPI.";
        await _db.SaveChangesAsync(ct);

        return importedCount;
    }
}
