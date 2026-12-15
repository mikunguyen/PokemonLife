using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

/// <summary>
/// Khởi tạo và nạp dữ liệu Build Gen 1-3 + Team Builder bằng SQL idempotent.
/// Không sửa hoặc xóa bất kỳ dữ liệu Pokémon Data, Products, Users, Cart, Orders hiện có.
/// </summary>
public static class BuildDbInitializer
{
    public static async Task InitializeAsync(PokemonDbContext db, string contentRootPath)
    {
        await db.Database.ExecuteSqlRawAsync("PRAGMA foreign_keys = ON;");

        const string createBuildTablesSql = @"
            CREATE TABLE IF NOT EXISTS BuildFormats (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Code TEXT NOT NULL UNIQUE,
                Generation INTEGER NOT NULL,
                Name TEXT NOT NULL,
                Category TEXT NOT NULL DEFAULT 'Singles',
                RulesetSummary TEXT NULL,
                DataSource TEXT NOT NULL DEFAULT 'Pokémon Showdown / Smogon Strategy Dex',
                IsDefault INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS IX_BuildFormats_Generation ON BuildFormats (Generation);

            CREATE TABLE IF NOT EXISTS BuildPokemonSnapshots (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Generation INTEGER NOT NULL,
                PokemonId INTEGER NOT NULL,
                SpeciesId INTEGER NOT NULL,
                ShowdownId TEXT NOT NULL,
                DisplayName TEXT NOT NULL,
                FormName TEXT NULL,
                Type1 TEXT NOT NULL,
                Type2 TEXT NULL,
                BaseHp INTEGER NOT NULL,
                BaseAtk INTEGER NOT NULL,
                BaseDef INTEGER NOT NULL,
                BaseSpA INTEGER NOT NULL,
                BaseSpD INTEGER NOT NULL,
                BaseSpe INTEGER NOT NULL,
                Tier TEXT NULL,
                AbilitiesJson TEXT NOT NULL,
                LearnableMovesJson TEXT NOT NULL,
                CONSTRAINT FK_BuildSnapshots_Pokemons FOREIGN KEY (PokemonId) REFERENCES Pokemons(Id) ON DELETE CASCADE
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_BuildSnapshots_Gen_Poke ON BuildPokemonSnapshots (Generation, PokemonId);
            CREATE INDEX IF NOT EXISTS IX_BuildSnapshots_Gen_Species ON BuildPokemonSnapshots (Generation, SpeciesId);

            CREATE TABLE IF NOT EXISTS BuildMoves (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Generation INTEGER NOT NULL,
                MoveSlug TEXT NOT NULL,
                Name TEXT NOT NULL,
                Type TEXT NOT NULL,
                Category TEXT NOT NULL,
                Power INTEGER NULL,
                Accuracy INTEGER NULL,
                PP INTEGER NOT NULL DEFAULT 10,
                Priority INTEGER NOT NULL DEFAULT 0,
                Description TEXT NOT NULL DEFAULT ''
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_BuildMoves_Gen_Slug ON BuildMoves (Generation, MoveSlug);
            CREATE INDEX IF NOT EXISTS IX_BuildMoves_Gen ON BuildMoves (Generation);

            CREATE TABLE IF NOT EXISTS BuildItems (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Generation INTEGER NOT NULL,
                ItemSlug TEXT NOT NULL,
                Name TEXT NOT NULL,
                Description TEXT NOT NULL DEFAULT '',
                Effect TEXT NOT NULL DEFAULT '',
                SpriteUrl TEXT NULL,
                IsCompetitive INTEGER NOT NULL DEFAULT 1
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_BuildItems_Gen_Slug ON BuildItems (Generation, ItemSlug);
            CREATE INDEX IF NOT EXISTS IX_BuildItems_Gen ON BuildItems (Generation);

            CREATE TABLE IF NOT EXISTS BuildAbilities (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Generation INTEGER NOT NULL,
                AbilitySlug TEXT NOT NULL,
                Name TEXT NOT NULL,
                ShortEffect TEXT NOT NULL DEFAULT '',
                Description TEXT NOT NULL DEFAULT ''
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_BuildAbilities_Gen_Slug ON BuildAbilities (Generation, AbilitySlug);
            CREATE INDEX IF NOT EXISTS IX_BuildAbilities_Gen ON BuildAbilities (Generation);

            CREATE TABLE IF NOT EXISTS BuildPresets (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Generation INTEGER NOT NULL,
                FormatCode TEXT NOT NULL,
                PokemonId INTEGER NOT NULL,
                SpeciesId INTEGER NOT NULL,
                SetName TEXT NOT NULL,
                BuildSourceType TEXT NOT NULL,
                Role TEXT NOT NULL,
                AbilitySlug TEXT NULL,
                ItemSlug TEXT NULL,
                Nature TEXT NULL,
                MovesJson TEXT NOT NULL,
                StatsConfigJson TEXT NOT NULL,
                TacticalNotes TEXT NOT NULL,
                Pros TEXT NULL,
                Cons TEXT NULL,
                SourceAttribution TEXT NOT NULL,
                CONSTRAINT FK_BuildPresets_Pokemons FOREIGN KEY (PokemonId) REFERENCES Pokemons(Id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS IX_BuildPresets_Gen_Fmt_Poke ON BuildPresets (Generation, FormatCode, PokemonId);
            CREATE INDEX IF NOT EXISTS IX_BuildPresets_Gen_Species ON BuildPresets (Generation, SpeciesId);

            CREATE TABLE IF NOT EXISTS UserTeams (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UserId INTEGER NOT NULL,
                Name TEXT NOT NULL,
                Generation INTEGER NOT NULL,
                FormatCode TEXT NOT NULL,
                Notes TEXT NULL,
                CreatedAt TEXT NOT NULL,
                UpdatedAt TEXT NOT NULL,
                CONSTRAINT FK_UserTeams_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS IX_UserTeams_UserId ON UserTeams (UserId);
            CREATE INDEX IF NOT EXISTS IX_UserTeams_Gen ON UserTeams (Generation);

            CREATE TABLE IF NOT EXISTS UserTeamMembers (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                TeamId INTEGER NOT NULL,
                SlotIndex INTEGER NOT NULL,
                PokemonId INTEGER NOT NULL,
                Nickname TEXT NULL,
                Level INTEGER NOT NULL DEFAULT 100,
                AbilitySlug TEXT NULL,
                ItemSlug TEXT NULL,
                Nature TEXT NULL,
                MovesJson TEXT NOT NULL,
                StatsConfigJson TEXT NOT NULL,
                CONSTRAINT FK_UserTeamMembers_Teams FOREIGN KEY (TeamId) REFERENCES UserTeams(Id) ON DELETE CASCADE,
                CONSTRAINT FK_UserTeamMembers_Pokemons FOREIGN KEY (PokemonId) REFERENCES Pokemons(Id) ON DELETE RESTRICT
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_UserTeamMembers_Team_Slot ON UserTeamMembers (TeamId, SlotIndex);
        ";
        await db.Database.ExecuteSqlRawAsync(createBuildTablesSql);

        // Nếu đã có đủ dữ liệu Build Gen 1-3 thì bỏ qua bước seed
        var hasFormats = await db.BuildFormats.AnyAsync();
        var hasSnapshots = await db.BuildPokemonSnapshots.AnyAsync();
        if (hasFormats && hasSnapshots)
        {
            return;
        }

        var seedPath = Path.Combine(contentRootPath, "Data", "BuildSeed", "gen13_build_seed.json");
        if (!File.Exists(seedPath))
        {
            Console.WriteLine($"[BuildDbInitializer] Seed file not found at {seedPath}. Skipping seed.");
            return;
        }

        var jsonText = await File.ReadAllTextAsync(seedPath);
        var seed = JsonSerializer.Deserialize<BuildSeedRoot>(jsonText, new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true
        });

        if (seed == null) return;

        // Lọc an toàn chỉ nạp cho các PokemonId thực sự có trong Pokemons
        var existingPokemonIds = (await db.Pokemons.AsNoTracking().Select(p => p.Id).ToListAsync()).ToHashSet();

        var prevAutoDetect = db.ChangeTracker.AutoDetectChangesEnabled;
        db.ChangeTracker.AutoDetectChangesEnabled = false;

        await using var tx = await db.Database.BeginTransactionAsync();
        try
        {
            if (!hasFormats && seed.Formats.Count > 0)
            {
                await db.BuildFormats.AddRangeAsync(seed.Formats.Select(f => new DbBuildFormat
                {
                    Code = f.Code,
                    Generation = f.Generation,
                    Name = f.Name,
                    Category = f.Category,
                    RulesetSummary = f.RulesetSummary,
                    DataSource = "Pokémon Showdown / Smogon Strategy Dex (MIT)",
                    IsDefault = f.IsDefault == 1
                }));
            }

            if (!await db.BuildMoves.AnyAsync() && seed.Moves.Count > 0)
            {
                await db.BuildMoves.AddRangeAsync(seed.Moves.Select(m => new DbBuildMove
                {
                    Generation = m.Generation,
                    MoveSlug = m.MoveSlug,
                    Name = m.Name,
                    Type = m.Type,
                    Category = m.Category,
                    Power = m.Power,
                    Accuracy = m.Accuracy,
                    PP = m.PP,
                    Priority = m.Priority,
                    Description = m.Description ?? string.Empty
                }));
            }

            if (!await db.BuildItems.AnyAsync() && seed.Items.Count > 0)
            {
                await db.BuildItems.AddRangeAsync(seed.Items.Select(i => new DbBuildItem
                {
                    Generation = i.Generation,
                    ItemSlug = i.ItemSlug,
                    Name = i.Name,
                    Description = i.Description ?? string.Empty,
                    Effect = i.Effect ?? string.Empty,
                    SpriteUrl = i.SpriteUrl,
                    IsCompetitive = i.IsCompetitive == 1
                }));
            }

            if (!await db.BuildAbilities.AnyAsync() && seed.Abilities.Count > 0)
            {
                await db.BuildAbilities.AddRangeAsync(seed.Abilities.Select(a => new DbBuildAbility
                {
                    Generation = a.Generation,
                    AbilitySlug = a.AbilitySlug,
                    Name = a.Name,
                    ShortEffect = a.ShortEffect ?? string.Empty,
                    Description = a.Description ?? string.Empty
                }));
            }

            if (!hasSnapshots && seed.Snapshots.Count > 0)
            {
                var validSnaps = seed.Snapshots.Where(s => existingPokemonIds.Contains(s.PokemonId)).Select(s => new DbBuildPokemonSnapshot
                {
                    Generation = s.Generation,
                    PokemonId = s.PokemonId,
                    SpeciesId = s.SpeciesId,
                    ShowdownId = s.ShowdownId,
                    DisplayName = s.DisplayName,
                    FormName = s.FormName,
                    Type1 = s.Type1,
                    Type2 = s.Type2,
                    BaseHp = s.BaseHp,
                    BaseAtk = s.BaseAtk,
                    BaseDef = s.BaseDef,
                    BaseSpA = s.BaseSpA,
                    BaseSpD = s.BaseSpD,
                    BaseSpe = s.BaseSpe,
                    Tier = s.Tier,
                    AbilitiesJson = JsonSerializer.Serialize(s.Abilities),
                    LearnableMovesJson = JsonSerializer.Serialize(s.LearnableMoves)
                });
                await db.BuildPokemonSnapshots.AddRangeAsync(validSnaps);
            }

            if (!await db.BuildPresets.AnyAsync() && seed.Presets.Count > 0)
            {
                var validPresets = seed.Presets.Where(p => existingPokemonIds.Contains(p.PokemonId)).Select(p => new DbBuildPreset
                {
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
                    MovesJson = JsonSerializer.Serialize(p.Moves),
                    StatsConfigJson = JsonSerializer.Serialize(p.StatsConfig),
                    TacticalNotes = p.TacticalNotes,
                    Pros = p.Pros,
                    Cons = p.Cons,
                    SourceAttribution = p.SourceAttribution
                });
                await db.BuildPresets.AddRangeAsync(validPresets);
            }

            await db.SaveChangesAsync();
            await tx.CommitAsync();
            Console.WriteLine($"[BuildDbInitializer] Successfully seeded Gen 1-3 Build database ({seed.Snapshots.Count} snapshots, {seed.Presets.Count} presets).");
        }
        catch (Exception)
        {
            await tx.RollbackAsync();
            throw;
        }
        finally
        {
            db.ChangeTracker.AutoDetectChangesEnabled = prevAutoDetect;
        }
    }

    private class BuildSeedRoot
    {
        public List<SeedFormat> Formats { get; set; } = new();
        public List<SeedMove> Moves { get; set; } = new();
        public List<SeedItem> Items { get; set; } = new();
        public List<SeedAbility> Abilities { get; set; } = new();
        public List<SeedSnapshot> Snapshots { get; set; } = new();
        public List<SeedPreset> Presets { get; set; } = new();
    }

    private class SeedFormat
    {
        public string Code { get; set; } = string.Empty;
        public int Generation { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Category { get; set; } = "Singles";
        public string? RulesetSummary { get; set; }
        public int IsDefault { get; set; }
    }

    private class SeedMove
    {
        public int Generation { get; set; }
        public string MoveSlug { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Type { get; set; } = "Normal";
        public string Category { get; set; } = "Physical";
        public int? Power { get; set; }
        public int? Accuracy { get; set; }
        public int PP { get; set; }
        public int Priority { get; set; }
        public string? Description { get; set; }
    }

    private class SeedItem
    {
        public int Generation { get; set; }
        public string ItemSlug { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? Effect { get; set; }
        public string? SpriteUrl { get; set; }
        public int IsCompetitive { get; set; }
    }

    private class SeedAbility
    {
        public int Generation { get; set; }
        public string AbilitySlug { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? ShortEffect { get; set; }
        public string? Description { get; set; }
    }

    private class SeedSnapshot
    {
        public int Generation { get; set; }
        public int PokemonId { get; set; }
        public int SpeciesId { get; set; }
        public string ShowdownId { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
        public string? FormName { get; set; }
        public string Type1 { get; set; } = "Normal";
        public string? Type2 { get; set; }
        public int BaseHp { get; set; }
        public int BaseAtk { get; set; }
        public int BaseDef { get; set; }
        public int BaseSpA { get; set; }
        public int BaseSpD { get; set; }
        public int BaseSpe { get; set; }
        public string? Tier { get; set; }
        public List<BuildAbilityItemDto> Abilities { get; set; } = new();
        public List<BuildLearnableMoveEntryDto> LearnableMoves { get; set; } = new();
    }

    private class SeedPreset
    {
        public int Generation { get; set; }
        public string FormatCode { get; set; } = string.Empty;
        public int PokemonId { get; set; }
        public int SpeciesId { get; set; }
        public string SetName { get; set; } = string.Empty;
        public string BuildSourceType { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public string? AbilitySlug { get; set; }
        public string? ItemSlug { get; set; }
        public string? Nature { get; set; }
        public List<string> Moves { get; set; } = new();
        public BuildStatsConfigDto StatsConfig { get; set; } = new();
        public string TacticalNotes { get; set; } = string.Empty;
        public string? Pros { get; set; }
        public string? Cons { get; set; }
        public string SourceAttribution { get; set; } = string.Empty;
    }
}
