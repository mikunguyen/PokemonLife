using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Endpoints;

public static class BuildEndpoints
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public static IEndpointRouteBuilder MapBuildApi(this IEndpointRouteBuilder routes)
    {
        var buildGroup = routes.MapGroup("api/build")
                               .WithTags("Pokémon Build Gen 1-3");

        // 1. GET /api/build/meta?generation={1|2|3}
        buildGroup.MapGet("meta", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] int generation = 3) =>
        {
            if (generation is < 1 or > 3)
            {
                return Results.BadRequest(new { message = "Generation must be 1, 2, or 3 for the Build Data API." });
            }

            var mechanics = GetMechanicsInfo(generation);

            var formats = await db.BuildFormats
                .AsNoTracking()
                .Where(f => f.Generation == generation)
                .OrderByDescending(f => f.IsDefault)
                .ThenBy(f => f.Id)
                .Select(f => new BuildFormatDto
                {
                    Code = f.Code,
                    Generation = f.Generation,
                    Name = f.Name,
                    Category = f.Category,
                    RulesetSummary = f.RulesetSummary,
                    IsDefault = f.IsDefault
                })
                .ToListAsync();

            var items = generation >= 2
                ? await db.BuildItems
                    .AsNoTracking()
                    .Where(i => i.Generation == generation)
                    .OrderBy(i => i.Name)
                    .Select(i => new BuildItemDto
                    {
                        ItemSlug = i.ItemSlug,
                        Name = i.Name,
                        Description = i.Description,
                        Effect = i.Effect,
                        SpriteUrl = i.SpriteUrl
                    })
                    .ToListAsync()
                : new List<BuildItemDto>();

            var abilities = generation >= 3
                ? await db.BuildAbilities
                    .AsNoTracking()
                    .Where(a => a.Generation == generation)
                    .OrderBy(a => a.Name)
                    .Select(a => new BuildAbilityDto
                    {
                        AbilitySlug = a.AbilitySlug,
                        Name = a.Name,
                        ShortEffect = a.ShortEffect,
                        Description = a.Description
                    })
                    .ToListAsync()
                : new List<BuildAbilityDto>();

            var natures = generation >= 3
                ? await db.Natures
                    .AsNoTracking()
                    .OrderBy(n => n.DisplayName)
                    .Select(n => new BuildNatureDto
                    {
                        Name = n.DisplayName,
                        DisplayName = n.DisplayName,
                        IncreasedStat = n.IncreasedStat,
                        DecreasedStat = n.DecreasedStat
                    })
                    .ToListAsync()
                : new List<BuildNatureDto>();

            var moves = await db.BuildMoves
                .AsNoTracking()
                .Where(m => m.Generation == generation)
                .OrderBy(m => m.Name)
                .Select(m => new BuildMoveDto
                {
                    MoveSlug = m.MoveSlug,
                    Name = m.Name,
                    Type = m.Type,
                    Category = m.Category,
                    Power = m.Power,
                    Accuracy = m.Accuracy,
                    PP = m.PP,
                    Priority = m.Priority,
                    Description = m.Description
                })
                .ToListAsync();

            return Results.Ok(new BuildGenerationMetaResponseDto
            {
                Mechanics = mechanics,
                Formats = formats,
                Items = items,
                Abilities = abilities,
                Natures = natures,
                Moves = moves,
                DataSources = new List<string>
                {
                    "Pokémon Showdown Data (smogon/pokemon-showdown, MIT License)",
                    "Smogon Strategy Dex Sets (pkmn/smogon, MIT License)",
                    "PokéAPI SQLite Base Species & VersionGroup Learnsets (#001-#386)"
                }
            });
        })
        .WithName("GetBuildMeta")
        .WithSummary("Lấy metadata, luật chiến đấu, format, moves, items, abilities và natures theo Generation");

        // 2. GET /api/build/pokemon?generation={1|2|3}&search=...&type=...&tier=...
        buildGroup.MapGet("pokemon", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] int generation = 3,
            [FromQuery] string? search = null,
            [FromQuery] string? type = null,
            [FromQuery] string? tier = null) =>
        {
            if (generation is < 1 or > 3)
            {
                return Results.BadRequest(new { message = "Generation must be 1, 2, or 3." });
            }

            var query = db.BuildPokemonSnapshots
                .AsNoTracking()
                .Include(s => s.Pokemon)
                .Where(s => s.Generation == generation);

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                query = query.Where(s =>
                    s.DisplayName.ToLower().Contains(term) ||
                    s.ShowdownId.Contains(term) ||
                    (s.Pokemon != null && s.Pokemon.PokedexNumber.Contains(term)));
            }

            if (!string.IsNullOrWhiteSpace(type) && !type.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var t = type.Trim().ToLower();
                query = query.Where(s =>
                    s.Type1.ToLower() == t ||
                    (s.Type2 != null && s.Type2.ToLower() == t));
            }

            if (!string.IsNullOrWhiteSpace(tier) && !tier.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var tr = tier.Trim().ToUpper();
                query = query.Where(s => s.Tier != null && s.Tier.ToUpper() == tr);
            }

            var snapshots = await query
                .OrderBy(s => s.SpeciesId)
                .ThenBy(s => s.PokemonId)
                .ToListAsync();

            var presetStats = await db.BuildPresets
                .AsNoTracking()
                .Where(p => p.Generation == generation)
                .GroupBy(p => p.PokemonId)
                .Select(g => new
                {
                    PokemonId = g.Key,
                    Count = g.Count(),
                    HasCompetitive = g.Any(x => x.BuildSourceType == "Competitive Analysis" || x.BuildSourceType == "Recommended")
                })
                .ToDictionaryAsync(x => x.PokemonId);

            var result = snapshots.Select(s =>
            {
                presetStats.TryGetValue(s.PokemonId, out var pStat);
                var types = new List<string> { s.Type1 };
                if (!string.IsNullOrWhiteSpace(s.Type2)) types.Add(s.Type2);

                return new BuildPokemonListItemDto
                {
                    PokemonId = s.PokemonId,
                    SpeciesId = s.SpeciesId,
                    PokedexNumber = s.Pokemon?.PokedexNumber ?? $"#{s.SpeciesId:D4}",
                    DisplayName = s.DisplayName,
                    FormName = s.FormName,
                    ArtworkUrl = s.Pokemon?.ArtworkUrl,
                    SpriteUrl = s.Pokemon?.SpriteFrontDefault,
                    Types = types,
                    Tier = s.Tier ?? "Unranked",
                    BaseHp = s.BaseHp,
                    BaseAtk = s.BaseAtk,
                    BaseDef = s.BaseDef,
                    BaseSpA = s.BaseSpA,
                    BaseSpD = s.BaseSpD,
                    BaseSpe = s.BaseSpe,
                    PresetCount = pStat?.Count ?? 0,
                    HasCompetitivePreset = pStat?.HasCompetitive ?? false
                };
            }).ToList();

            return Results.Ok(result);
        })
        .WithName("GetBuildPokemonList")
        .WithSummary("Lấy danh sách Pokémon hợp lệ trong Generation 1-3 cho Pokémon Build");

        // 3. GET /api/build/pokemon/{pokemonId}?generation={1|2|3}&formatCode=...
        buildGroup.MapGet("pokemon/{pokemonId:int}", async (
            [FromServices] PokemonDbContext db,
            int pokemonId,
            [FromQuery] int generation = 3,
            [FromQuery] string? formatCode = null) =>
        {
            if (generation is < 1 or > 3)
            {
                return Results.BadRequest(new { message = "Generation must be 1, 2, or 3." });
            }

            var snap = await db.BuildPokemonSnapshots
                .AsNoTracking()
                .Include(s => s.Pokemon)
                .FirstOrDefaultAsync(s => s.Generation == generation && s.PokemonId == pokemonId);

            if (snap == null)
            {
                return Results.NotFound(new { message = $"Pokémon #{pokemonId} is not available in Generation {generation}." });
            }

            var abilities = JsonSerializer.Deserialize<List<BuildAbilityItemDto>>(snap.AbilitiesJson, JsonOpts) ?? new();
            var rawLearnset = JsonSerializer.Deserialize<List<BuildLearnableMoveEntryDto>>(snap.LearnableMovesJson, JsonOpts) ?? new();

            var genMovesDict = await db.BuildMoves
                .AsNoTracking()
                .Where(m => m.Generation == generation)
                .ToDictionaryAsync(m => m.MoveSlug, StringComparer.OrdinalIgnoreCase);

            var learnableMoves = rawLearnset
                .Where(e => genMovesDict.ContainsKey(e.Slug))
                .Select(e =>
                {
                    var m = genMovesDict[e.Slug];
                    return new BuildLearnableMoveDetailDto
                    {
                        MoveSlug = m.MoveSlug,
                        Name = m.Name,
                        Type = m.Type,
                        Category = m.Category,
                        Power = m.Power,
                        Accuracy = m.Accuracy,
                        PP = m.PP,
                        Priority = m.Priority,
                        Description = m.Description,
                        Methods = e.Methods
                    };
                })
                .OrderBy(m => m.Name)
                .ToList();

            var rawPresets = await db.BuildPresets
                .AsNoTracking()
                .Where(p => p.Generation == generation && p.PokemonId == pokemonId)
                .ToListAsync();

            var orderedPresets = rawPresets
                .OrderBy(p => !string.IsNullOrWhiteSpace(formatCode) && string.Equals(p.FormatCode, formatCode, StringComparison.OrdinalIgnoreCase) ? 0 : 1)
                .ThenBy(p => p.BuildSourceType == "Competitive Analysis" ? 0 : 1)
                .ThenBy(p => p.Id)
                .Select(p => new BuildPresetDto
                {
                    Id = p.Id,
                    Generation = p.Generation,
                    FormatCode = p.FormatCode,
                    PokemonId = p.PokemonId,
                    SpeciesId = p.SpeciesId,
                    SetName = p.SetName,
                    BuildSourceType = p.BuildSourceType,
                    Role = p.Role,
                    AbilitySlug = p.AbilitySlug,
                    ItemSlug = p.ItemSlug,
                    Nature = p.Nature,
                    Moves = JsonSerializer.Deserialize<List<string>>(p.MovesJson, JsonOpts) ?? new(),
                    StatsConfig = JsonSerializer.Deserialize<BuildStatsConfigDto>(p.StatsConfigJson, JsonOpts) ?? new(),
                    TacticalNotes = p.TacticalNotes,
                    Pros = p.Pros,
                    Cons = p.Cons,
                    SourceAttribution = p.SourceAttribution
                })
                .ToList();

            var types = new List<string> { snap.Type1 };
            if (!string.IsNullOrWhiteSpace(snap.Type2)) types.Add(snap.Type2);

            return Results.Ok(new BuildPokemonDetailDto
            {
                Generation = snap.Generation,
                PokemonId = snap.PokemonId,
                SpeciesId = snap.SpeciesId,
                PokedexNumber = snap.Pokemon?.PokedexNumber ?? $"#{snap.SpeciesId:D4}",
                ShowdownId = snap.ShowdownId,
                DisplayName = snap.DisplayName,
                FormName = snap.FormName,
                ArtworkUrl = snap.Pokemon?.ArtworkUrl,
                SpriteUrl = snap.Pokemon?.SpriteFrontDefault,
                Types = types,
                Tier = snap.Tier ?? "Unranked",
                BaseHp = snap.BaseHp,
                BaseAtk = snap.BaseAtk,
                BaseDef = snap.BaseDef,
                BaseSpA = snap.BaseSpA,
                BaseSpD = snap.BaseSpD,
                BaseSpe = snap.BaseSpe,
                Abilities = generation >= 3 ? abilities : new List<BuildAbilityItemDto>(),
                LearnableMoves = learnableMoves,
                Presets = orderedPresets
            });
        })
        .WithName("GetBuildPokemonDetail")
        .WithSummary("Lấy hồ sơ Build, Learnset chuẩn Generation và các bộ Build Preset của một Pokémon");

        // 4. POST /api/build/validate - Kiểm tra tính hợp lệ và tính chỉ số theo cơ chế Generation
        buildGroup.MapPost("validate", async (
            [FromServices] PokemonDbContext db,
            [FromBody] ValidateBuildRequest req) =>
        {
            var res = await ValidateBuildInternalAsync(db, req);
            return Results.Ok(res);
        })
        .WithName("ValidatePokemonBuild")
        .WithSummary("Kiểm tra hợp lệ Move, Ability, Item, Nature, EV/IV hoặc DVs/StatExp và tính chỉ số theo Generation");

        // =====================================================================
        // TEAM BUILDER API (PERSISTENCE IN SQLITE FOR AUTHENTICATED USERS)
        // =====================================================================
        var teamsGroup = routes.MapGroup("api/teams")
                               .WithTags("Pokémon Team Builder")
                               .RequireAuthorization();

        // 5. GET /api/teams
        teamsGroup.MapGet("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromQuery] int? generation = null) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var query = db.UserTeams
                .AsNoTracking()
                .Include(t => t.Members)
                    .ThenInclude(m => m.Pokemon)
                        .ThenInclude(p => p!.Types)
                .Where(t => t.UserId == userId.Value);

            if (generation.HasValue)
            {
                query = query.Where(t => t.Generation == generation.Value);
            }

            var teams = await query
                .OrderByDescending(t => t.UpdatedAt)
                .ToListAsync();

            var snapshots = await db.BuildPokemonSnapshots
                .AsNoTracking()
                .Select(s => new SnapshotLookupRow(s.Generation, s.PokemonId, s.DisplayName, s.Type1, s.Type2))
                .ToListAsync();
            var snapLookup = snapshots.ToDictionary(s => (s.Generation, s.PokemonId));

            var dtos = teams.Select(t => MapTeamToDto(t, snapLookup)).ToList();
            return Results.Ok(dtos);
        })
        .WithName("GetMyTeams")
        .WithSummary("Lấy danh sách đội hình đã lưu của người dùng hiện tại");

        // 6. POST /api/teams
        teamsGroup.MapPost("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] SaveTeamRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var validationErr = await ValidateTeamRequestAsync(db, req);
            if (validationErr != null)
            {
                return Results.BadRequest(new { message = validationErr });
            }

            var now = DateTime.UtcNow;
            await using var tx = await db.Database.BeginTransactionAsync();
            try
            {
                var team = new DbUserTeam
                {
                    UserId = userId.Value,
                    Name = req.Name.Trim(),
                    Generation = req.Generation,
                    FormatCode = req.FormatCode.Trim().ToLowerInvariant(),
                    Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim(),
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await db.UserTeams.AddAsync(team);
                await db.SaveChangesAsync();

                var members = req.Members
                    .OrderBy(m => m.SlotIndex)
                    .Select((m, idx) => new DbUserTeamMember
                    {
                        TeamId = team.Id,
                        SlotIndex = idx + 1,
                        PokemonId = m.PokemonId,
                        Nickname = string.IsNullOrWhiteSpace(m.Nickname) ? null : m.Nickname.Trim(),
                        Level = Math.Clamp(m.Level, 1, 100),
                        AbilitySlug = req.Generation >= 3 ? m.AbilitySlug : null,
                        ItemSlug = req.Generation >= 2 ? m.ItemSlug : null,
                        Nature = req.Generation >= 3 ? m.Nature : null,
                        MovesJson = JsonSerializer.Serialize(m.Moves.Take(4).ToList(), JsonOpts),
                        StatsConfigJson = JsonSerializer.Serialize(m.StatsConfig ?? new(), JsonOpts)
                    }).ToList();

                await db.UserTeamMembers.AddRangeAsync(members);
                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var loaded = await LoadTeamWithDetailsAsync(db, team.Id, userId.Value);
                return Results.Created($"/api/teams/{team.Id}", loaded);
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("CreateTeam")
        .WithSummary("Tạo và lưu đội hình mới vào SQLite");

        // 7. PUT /api/teams/{id}
        teamsGroup.MapPut("{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] SaveTeamRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var team = await db.UserTeams
                .Include(t => t.Members)
                .FirstOrDefaultAsync(t => t.Id == id && t.UserId == userId.Value);

            if (team == null)
            {
                return Results.NotFound(new { message = $"Team #{id} not found or does not belong to you." });
            }

            var validationErr = await ValidateTeamRequestAsync(db, req);
            if (validationErr != null)
            {
                return Results.BadRequest(new { message = validationErr });
            }

            await using var tx = await db.Database.BeginTransactionAsync();
            try
            {
                team.Name = req.Name.Trim();
                team.Generation = req.Generation;
                team.FormatCode = req.FormatCode.Trim().ToLowerInvariant();
                team.Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim();
                team.UpdatedAt = DateTime.UtcNow;

                db.UserTeamMembers.RemoveRange(team.Members);
                await db.SaveChangesAsync();

                var members = req.Members
                    .OrderBy(m => m.SlotIndex)
                    .Select((m, idx) => new DbUserTeamMember
                    {
                        TeamId = team.Id,
                        SlotIndex = idx + 1,
                        PokemonId = m.PokemonId,
                        Nickname = string.IsNullOrWhiteSpace(m.Nickname) ? null : m.Nickname.Trim(),
                        Level = Math.Clamp(m.Level, 1, 100),
                        AbilitySlug = req.Generation >= 3 ? m.AbilitySlug : null,
                        ItemSlug = req.Generation >= 2 ? m.ItemSlug : null,
                        Nature = req.Generation >= 3 ? m.Nature : null,
                        MovesJson = JsonSerializer.Serialize(m.Moves.Take(4).ToList(), JsonOpts),
                        StatsConfigJson = JsonSerializer.Serialize(m.StatsConfig ?? new(), JsonOpts)
                    }).ToList();

                await db.UserTeamMembers.AddRangeAsync(members);
                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var loaded = await LoadTeamWithDetailsAsync(db, team.Id, userId.Value);
                return Results.Ok(loaded);
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("UpdateTeam")
        .WithSummary("Cập nhật đội hình đã lưu");

        // 8. DELETE /api/teams/{id}
        teamsGroup.MapDelete("{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var team = await db.UserTeams
                .FirstOrDefaultAsync(t => t.Id == id && t.UserId == userId.Value);

            if (team == null)
            {
                return Results.NotFound(new { message = $"Team #{id} not found." });
            }

            db.UserTeams.Remove(team);
            await db.SaveChangesAsync();

            return Results.Ok(new { message = $"Team '{team.Name}' deleted.", id });
        })
        .WithName("DeleteTeam")
        .WithSummary("Xóa đội hình đã lưu");

        return routes;
    }

    private static BuildMechanicsInfoDto GetMechanicsInfo(int generation) => generation switch
    {
        1 => new BuildMechanicsInfoDto
        {
            Generation = 1,
            Name = "Generation I (Red / Blue / Yellow)",
            HasAbilities = false,
            HasHeldItems = false,
            HasNatures = false,
            UnifiedSpecialStat = true,
            StatSystem = "dv-statexp",
            PhysicalSpecialRule = "Type-based (15 Types; Unified Special stat)",
            MaxSpeciesId = 151,
            MaxEvTotal = 0,
            MaxEvPerStat = 0,
            MaxIv = 15
        },
        2 => new BuildMechanicsInfoDto
        {
            Generation = 2,
            Name = "Generation II (Gold / Silver / Crystal)",
            HasAbilities = false,
            HasHeldItems = true,
            HasNatures = false,
            UnifiedSpecialStat = false,
            StatSystem = "dv-statexp",
            PhysicalSpecialRule = "Type-based (17 Types; SpA & SpD split, shared Special DV)",
            MaxSpeciesId = 251,
            MaxEvTotal = 0,
            MaxEvPerStat = 0,
            MaxIv = 15
        },
        _ => new BuildMechanicsInfoDto
        {
            Generation = 3,
            Name = "Generation III (Ruby / Sapphire / Emerald / FR / LG)",
            HasAbilities = true,
            HasHeldItems = true,
            HasNatures = true,
            UnifiedSpecialStat = false,
            StatSystem = "iv-ev",
            PhysicalSpecialRule = "Gen 3 Type-based Physical/Special (No Gen 4+ split)",
            MaxSpeciesId = 386,
            MaxEvTotal = 510,
            MaxEvPerStat = 255,
            MaxIv = 31
        }
    };

    private static async Task<ValidateBuildResponseDto> ValidateBuildInternalAsync(PokemonDbContext db, ValidateBuildRequest req)
    {
        var errors = new List<string>();
        var warnings = new List<string>();
        var calcStats = new CalculatedStatsDto();

        if (req.Generation is < 1 or > 3)
        {
            errors.Add($"Generation {req.Generation} is not supported by Gen 1-3 validator.");
            return new ValidateBuildResponseDto { IsValid = false, Errors = errors, CalculatedStats = calcStats };
        }

        if (!string.IsNullOrWhiteSpace(req.FormatCode))
        {
            var fmtExists = await db.BuildFormats.AsNoTracking()
                .AnyAsync(f => f.Generation == req.Generation && f.Code == req.FormatCode.Trim().ToLower());
            if (!fmtExists)
            {
                errors.Add($"Format '{req.FormatCode}' does not belong to Generation {req.Generation}.");
            }
        }

        var snap = await db.BuildPokemonSnapshots
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Generation == req.Generation && s.PokemonId == req.PokemonId);

        if (snap == null)
        {
            errors.Add($"Pokémon #{req.PokemonId} is not legal in Generation {req.Generation}.");
            return new ValidateBuildResponseDto { IsValid = false, Errors = errors, CalculatedStats = calcStats };
        }

        int level = Math.Clamp(req.Level, 1, 100);
        if (req.Level < 1 || req.Level > 100)
        {
            errors.Add("Level must be between 1 and 100.");
        }

        // Ability Rules
        if (req.Generation <= 2)
        {
            if (!string.IsNullOrWhiteSpace(req.AbilitySlug))
            {
                errors.Add($"Generation {req.Generation} does not support Abilities.");
            }
        }
        else
        {
            var legalAbils = JsonSerializer.Deserialize<List<BuildAbilityItemDto>>(snap.AbilitiesJson, JsonOpts) ?? new();
            if (!string.IsNullOrWhiteSpace(req.AbilitySlug))
            {
                if (!legalAbils.Any(a => string.Equals(a.AbilitySlug, req.AbilitySlug.Trim(), StringComparison.OrdinalIgnoreCase)))
                {
                    errors.Add($"Ability '{req.AbilitySlug}' is not legal for {snap.DisplayName} in Generation 3.");
                }
            }
            else if (legalAbils.Count > 0)
            {
                warnings.Add("No Ability selected; defaulting to primary Gen 3 ability.");
            }
        }

        // Item Rules
        if (req.Generation == 1)
        {
            if (!string.IsNullOrWhiteSpace(req.ItemSlug))
            {
                errors.Add("Generation 1 does not support Held Items.");
            }
        }
        else if (!string.IsNullOrWhiteSpace(req.ItemSlug))
        {
            var itemExists = await db.BuildItems.AsNoTracking()
                .AnyAsync(i => i.Generation == req.Generation && i.ItemSlug == req.ItemSlug.Trim().ToLower());
            if (!itemExists)
            {
                errors.Add($"Held Item '{req.ItemSlug}' is not legal in Generation {req.Generation}.");
            }
        }

        // Nature Rules
        DbNature? natureEntity = null;
        if (req.Generation <= 2)
        {
            if (!string.IsNullOrWhiteSpace(req.Nature))
            {
                errors.Add($"Generation {req.Generation} does not support Natures.");
            }
        }
        else if (!string.IsNullOrWhiteSpace(req.Nature))
        {
            var nLower = req.Nature.Trim().ToLower();
            natureEntity = await db.Natures.AsNoTracking()
                .FirstOrDefaultAsync(n => n.Name.ToLower() == nLower || n.DisplayName.ToLower() == nLower);
            if (natureEntity == null)
            {
                errors.Add($"Invalid Nature '{req.Nature}' for Generation 3.");
            }
        }

        // Moves Rules (1..4 unique moves in Pokemon's Gen learnset)
        var learnset = JsonSerializer.Deserialize<List<BuildLearnableMoveEntryDto>>(snap.LearnableMovesJson, JsonOpts) ?? new();
        var learnsetSlugs = learnset.Select(l => l.Slug).ToHashSet(StringComparer.OrdinalIgnoreCase);

        var moves = req.Moves?.Where(m => !string.IsNullOrWhiteSpace(m)).Select(m => m.Trim().ToLowerInvariant()).ToList() ?? new();
        if (moves.Count == 0)
        {
            errors.Add("At least 1 move must be selected.");
        }
        else if (moves.Count > 4)
        {
            errors.Add("A Pokémon cannot know more than 4 moves.");
        }

        if (moves.Distinct(StringComparer.OrdinalIgnoreCase).Count() != moves.Count)
        {
            errors.Add("Duplicate moves are not allowed on the same Pokémon.");
        }

        foreach (var mv in moves)
        {
            if (!learnsetSlugs.Contains(mv))
            {
                errors.Add($"Move '{mv}' is not learnable by {snap.DisplayName} in Generation {req.Generation}.");
            }
        }

        // Stat System Validation & Calculation
        var statsCfg = req.StatsConfig ?? new BuildStatsConfigDto();
        if (req.Generation <= 2)
        {
            var dvs = statsCfg.Dvs ?? new Dictionary<string, int>();
            var statExp = statsCfg.StatExp ?? new Dictionary<string, int>();

            int dvAtk = dvs.GetValueOrDefault("atk", 15);
            int dvDef = dvs.GetValueOrDefault("def", 15);
            int dvSpc = dvs.GetValueOrDefault("spc", 15);
            int dvSpe = dvs.GetValueOrDefault("spe", 15);

            foreach (var (k, v) in new[] { ("atk", dvAtk), ("def", dvDef), ("spc", dvSpc), ("spe", dvSpe) })
            {
                if (v < 0 || v > 15) errors.Add($"Gen {req.Generation} DV '{k}' must be between 0 and 15.");
            }

            int dvHp = ((dvAtk & 1) << 3) | ((dvDef & 1) << 2) | ((dvSpe & 1) << 1) | (dvSpc & 1);
            int seHp = statExp.GetValueOrDefault("hp", 65535);
            int seAtk = statExp.GetValueOrDefault("atk", 65535);
            int seDef = statExp.GetValueOrDefault("def", 65535);
            int seSpc = statExp.GetValueOrDefault("spc", 65535);
            int seSpe = statExp.GetValueOrDefault("spe", 65535);

            foreach (var (k, v) in new[] { ("hp", seHp), ("atk", seAtk), ("def", seDef), ("spc", seSpc), ("spe", seSpe) })
            {
                if (v < 0 || v > 65535) errors.Add($"Gen {req.Generation} Stat Exp '{k}' must be between 0 and 65535.");
            }

            calcStats.Hp = CalcGen12Stat(snap.BaseHp, dvHp, seHp, level, isHp: true);
            calcStats.Atk = CalcGen12Stat(snap.BaseAtk, dvAtk, seAtk, level, isHp: false);
            calcStats.Def = CalcGen12Stat(snap.BaseDef, dvDef, seDef, level, isHp: false);
            calcStats.SpA = CalcGen12Stat(snap.BaseSpA, dvSpc, seSpc, level, isHp: false);
            calcStats.SpD = req.Generation == 1
                ? calcStats.SpA
                : CalcGen12Stat(snap.BaseSpD, dvSpc, seSpc, level, isHp: false);
            calcStats.Spe = CalcGen12Stat(snap.BaseSpe, dvSpe, seSpe, level, isHp: false);
        }
        else
        {
            var ivs = statsCfg.Ivs ?? new Dictionary<string, int>();
            var evs = statsCfg.Evs ?? new Dictionary<string, int>();

            int ivHp = ivs.GetValueOrDefault("hp", 31);
            int ivAtk = ivs.GetValueOrDefault("atk", 31);
            int ivDef = ivs.GetValueOrDefault("def", 31);
            int ivSpa = ivs.GetValueOrDefault("spa", 31);
            int ivSpd = ivs.GetValueOrDefault("spd", 31);
            int ivSpe = ivs.GetValueOrDefault("spe", 31);

            foreach (var (k, v) in new[] { ("hp", ivHp), ("atk", ivAtk), ("def", ivDef), ("spa", ivSpa), ("spd", ivSpd), ("spe", ivSpe) })
            {
                if (v < 0 || v > 31) errors.Add($"Gen 3 IV '{k}' must be between 0 and 31.");
            }

            int evHp = evs.GetValueOrDefault("hp", 0);
            int evAtk = evs.GetValueOrDefault("atk", 0);
            int evDef = evs.GetValueOrDefault("def", 0);
            int evSpa = evs.GetValueOrDefault("spa", 0);
            int evSpd = evs.GetValueOrDefault("spd", 0);
            int evSpe = evs.GetValueOrDefault("spe", 0);

            foreach (var (k, v) in new[] { ("hp", evHp), ("atk", evAtk), ("def", evDef), ("spa", evSpa), ("spd", evSpd), ("spe", evSpe) })
            {
                if (v < 0 || v > 255) errors.Add($"Gen 3 EV '{k}' must be between 0 and 255.");
            }

            int evTotal = evHp + evAtk + evDef + evSpa + evSpd + evSpe;
            if (evTotal > 510)
            {
                errors.Add($"Total Gen 3 EVs ({evTotal}) cannot exceed 510.");
            }

            calcStats.Hp = snap.SpeciesId == 292 // Shedinja always has 1 HP
                ? 1
                : (((2 * snap.BaseHp + ivHp + (evHp / 4)) * level) / 100) + level + 10;

            calcStats.Atk = CalcGen3OtherStat(snap.BaseAtk, ivAtk, evAtk, level, GetNatureMult(natureEntity, "attack"));
            calcStats.Def = CalcGen3OtherStat(snap.BaseDef, ivDef, evDef, level, GetNatureMult(natureEntity, "defense"));
            calcStats.SpA = CalcGen3OtherStat(snap.BaseSpA, ivSpa, evSpa, level, GetNatureMult(natureEntity, "special-attack"));
            calcStats.SpD = CalcGen3OtherStat(snap.BaseSpD, ivSpd, evSpd, level, GetNatureMult(natureEntity, "special-defense"));
            calcStats.Spe = CalcGen3OtherStat(snap.BaseSpe, ivSpe, evSpe, level, GetNatureMult(natureEntity, "speed"));
        }

        return new ValidateBuildResponseDto
        {
            IsValid = errors.Count == 0,
            Errors = errors,
            Warnings = warnings,
            CalculatedStats = calcStats
        };
    }

    private static int CalcGen12Stat(int baseStat, int dv, int statExp, int level, bool isHp)
    {
        int clampedSe = Math.Clamp(statExp, 0, 65535);
        int evBonus = (int)Math.Floor(Math.Ceiling(Math.Sqrt(clampedSe)) / 4.0);
        int core = (int)Math.Floor((((baseStat + dv) * 2 + evBonus) * level) / 100.0);
        return isHp ? core + level + 10 : core + 5;
    }

    private static int CalcGen3OtherStat(int baseStat, int iv, int ev, int level, double natureMult)
    {
        int preNature = (((2 * baseStat + iv + (ev / 4)) * level) / 100) + 5;
        return (int)Math.Floor(preNature * natureMult);
    }

    private static double GetNatureMult(DbNature? nature, string statSlug)
    {
        if (nature == null) return 1.0;
        if (string.Equals(nature.IncreasedStat, statSlug, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(nature.DecreasedStat, statSlug, StringComparison.OrdinalIgnoreCase))
        {
            return 1.1;
        }
        if (string.Equals(nature.DecreasedStat, statSlug, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(nature.IncreasedStat, statSlug, StringComparison.OrdinalIgnoreCase))
        {
            return 0.9;
        }
        return 1.0;
    }

    private static async Task<string?> ValidateTeamRequestAsync(PokemonDbContext db, SaveTeamRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            return "Team name is required.";

        if (req.Generation is < 1 or > 3)
            return "Currently Team validation supports Generations 1, 2, and 3.";

        if (req.Members == null || req.Members.Count == 0)
            return "Team must contain at least 1 Pokémon.";

        if (req.Members.Count > 6)
            return "Team cannot exceed 6 Pokémon.";

        var formatValid = await db.BuildFormats.AsNoTracking()
            .AnyAsync(f => f.Generation == req.Generation && f.Code == req.FormatCode.Trim().ToLower());
        if (!formatValid)
            return $"Format '{req.FormatCode}' is invalid for Generation {req.Generation}.";

        for (int i = 0; i < req.Members.Count; i++)
        {
            var m = req.Members[i];
            var memberCheck = await ValidateBuildInternalAsync(db, new ValidateBuildRequest
            {
                Generation = req.Generation,
                FormatCode = req.FormatCode,
                PokemonId = m.PokemonId,
                Level = m.Level,
                AbilitySlug = m.AbilitySlug,
                ItemSlug = m.ItemSlug,
                Nature = m.Nature,
                Moves = m.Moves,
                StatsConfig = m.StatsConfig
            });
            if (!memberCheck.IsValid)
            {
                return $"Slot #{i + 1}: {string.Join(" ", memberCheck.Errors)}";
            }
        }

        return null;
    }

    private static async Task<TeamResponseDto?> LoadTeamWithDetailsAsync(PokemonDbContext db, int teamId, int userId)
    {
        var team = await db.UserTeams
            .AsNoTracking()
            .Include(t => t.Members)
                .ThenInclude(m => m.Pokemon)
                    .ThenInclude(p => p!.Types)
            .FirstOrDefaultAsync(t => t.Id == teamId && t.UserId == userId);

        if (team == null) return null;

        var snapshots = await db.BuildPokemonSnapshots
            .AsNoTracking()
            .Where(s => s.Generation == team.Generation)
            .Select(s => new SnapshotLookupRow(s.Generation, s.PokemonId, s.DisplayName, s.Type1, s.Type2))
            .ToListAsync();
        var snapLookup = snapshots.ToDictionary(s => (s.Generation, s.PokemonId));

        return MapTeamToDto(team, snapLookup);
    }

    private sealed record SnapshotLookupRow(int Generation, int PokemonId, string DisplayName, string Type1, string? Type2);

    private static TeamResponseDto MapTeamToDto(DbUserTeam t, Dictionary<(int Generation, int PokemonId), SnapshotLookupRow> snapLookup)
    {
        return new TeamResponseDto
        {
            Id = t.Id,
            Name = t.Name,
            Generation = t.Generation,
            FormatCode = t.FormatCode,
            Notes = t.Notes,
            CreatedAt = t.CreatedAt,
            UpdatedAt = t.UpdatedAt,
            Members = t.Members
                .OrderBy(m => m.SlotIndex)
                .Select(m =>
                {
                    snapLookup.TryGetValue((t.Generation, m.PokemonId), out var snap);
                    List<string> types;
                    if (snap != null)
                    {
                        types = new List<string> { snap.Type1 };
                        if (!string.IsNullOrWhiteSpace(snap.Type2)) types.Add(snap.Type2);
                    }
                    else
                    {
                        types = m.Pokemon?.Types?.OrderBy(pt => pt.Slot).Select(pt => pt.TypeName).ToList() ?? new();
                    }

                    return new TeamMemberResponseDto
                    {
                        Id = m.Id,
                        SlotIndex = m.SlotIndex,
                        PokemonId = m.PokemonId,
                        SpeciesId = m.Pokemon?.SpeciesId ?? m.PokemonId,
                        DisplayName = snap != null ? snap.DisplayName : (m.Pokemon?.Name ?? $"#{m.PokemonId}"),
                        ArtworkUrl = m.Pokemon?.ArtworkUrl ?? m.Pokemon?.SpriteFrontDefault,
                        Types = types,
                        Nickname = m.Nickname,
                        Level = m.Level,
                        AbilitySlug = m.AbilitySlug,
                        ItemSlug = m.ItemSlug,
                        Nature = m.Nature,
                        Moves = JsonSerializer.Deserialize<List<string>>(m.MovesJson, JsonOpts) ?? new(),
                        StatsConfig = JsonSerializer.Deserialize<BuildStatsConfigDto>(m.StatsConfigJson, JsonOpts) ?? new()
                    };
                })
                .ToList()
        };
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
