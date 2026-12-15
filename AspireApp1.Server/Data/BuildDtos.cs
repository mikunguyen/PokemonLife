using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace AspireApp1.Server.Data;

public class BuildAbilityItemDto
{
    public string AbilitySlug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ShortEffect { get; set; } = string.Empty;
    public int Slot { get; set; }
}

public class BuildLearnableMoveEntryDto
{
    public string Slug { get; set; } = string.Empty;
    public List<string> Methods { get; set; } = new();
}

public class BuildMoveDto
{
    public string MoveSlug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = "Normal";
    public string Category { get; set; } = "Physical";
    public int? Power { get; set; }
    public int? Accuracy { get; set; }
    public int PP { get; set; }
    public int Priority { get; set; }
    public string Description { get; set; } = string.Empty;
}

public class BuildLearnableMoveDetailDto : BuildMoveDto
{
    public List<string> Methods { get; set; } = new();
}

public class BuildItemDto
{
    public string ItemSlug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Effect { get; set; } = string.Empty;
    public string? SpriteUrl { get; set; }
}

public class BuildAbilityDto
{
    public string AbilitySlug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string ShortEffect { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}

public class BuildNatureDto
{
    public string Name { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? IncreasedStat { get; set; }
    public string? DecreasedStat { get; set; }
}

public class BuildFormatDto
{
    public string Code { get; set; } = string.Empty;
    public int Generation { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = "Singles";
    public string? RulesetSummary { get; set; }
    public bool IsDefault { get; set; }
}

public class BuildMechanicsInfoDto
{
    public int Generation { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool HasAbilities { get; set; }
    public bool HasHeldItems { get; set; }
    public bool HasNatures { get; set; }
    public bool UnifiedSpecialStat { get; set; }
    public string StatSystem { get; set; } = "dv-statexp"; // "dv-statexp" | "iv-ev"
    public string PhysicalSpecialRule { get; set; } = "Type-based";
    public int MaxSpeciesId { get; set; }
    public int MaxEvTotal { get; set; }
    public int MaxEvPerStat { get; set; }
    public int MaxIv { get; set; }
}

public class BuildGenerationMetaResponseDto
{
    public BuildMechanicsInfoDto Mechanics { get; set; } = new();
    public List<BuildFormatDto> Formats { get; set; } = new();
    public List<BuildItemDto> Items { get; set; } = new();
    public List<BuildAbilityDto> Abilities { get; set; } = new();
    public List<BuildNatureDto> Natures { get; set; } = new();
    public List<BuildMoveDto> Moves { get; set; } = new();
    public List<string> DataSources { get; set; } = new();
}

public class BuildPokemonListItemDto
{
    public int PokemonId { get; set; }
    public int SpeciesId { get; set; }
    public string PokedexNumber { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? FormName { get; set; }
    public string? ArtworkUrl { get; set; }
    public string? SpriteUrl { get; set; }
    public List<string> Types { get; set; } = new();
    public string Tier { get; set; } = "Unranked";
    public int BaseHp { get; set; }
    public int BaseAtk { get; set; }
    public int BaseDef { get; set; }
    public int BaseSpA { get; set; }
    public int BaseSpD { get; set; }
    public int BaseSpe { get; set; }
    public int PresetCount { get; set; }
    public bool HasCompetitivePreset { get; set; }
}

public class BuildStatsConfigDto
{
    public string Mode { get; set; } = "dv-statexp"; // "dv-statexp" | "iv-ev"
    public int Level { get; set; } = 100;
    public Dictionary<string, int>? Dvs { get; set; }
    public Dictionary<string, int>? StatExp { get; set; }
    public Dictionary<string, int>? Ivs { get; set; }
    public Dictionary<string, int>? Evs { get; set; }
}

public class BuildPresetDto
{
    public int Id { get; set; }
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

public class BuildPokemonDetailDto
{
    public int Generation { get; set; }
    public int PokemonId { get; set; }
    public int SpeciesId { get; set; }
    public string PokedexNumber { get; set; } = string.Empty;
    public string ShowdownId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? FormName { get; set; }
    public string? ArtworkUrl { get; set; }
    public string? SpriteUrl { get; set; }
    public List<string> Types { get; set; } = new();
    public string Tier { get; set; } = "Unranked";
    public int BaseHp { get; set; }
    public int BaseAtk { get; set; }
    public int BaseDef { get; set; }
    public int BaseSpA { get; set; }
    public int BaseSpD { get; set; }
    public int BaseSpe { get; set; }
    public List<BuildAbilityItemDto> Abilities { get; set; } = new();
    public List<BuildLearnableMoveDetailDto> LearnableMoves { get; set; } = new();
    public List<BuildPresetDto> Presets { get; set; } = new();
}

public class ValidateBuildRequest
{
    public int Generation { get; set; }
    public string FormatCode { get; set; } = string.Empty;
    public int PokemonId { get; set; }
    public int Level { get; set; } = 100;
    public string? AbilitySlug { get; set; }
    public string? ItemSlug { get; set; }
    public string? Nature { get; set; }
    public List<string> Moves { get; set; } = new();
    public BuildStatsConfigDto StatsConfig { get; set; } = new();
}

public class CalculatedStatsDto
{
    public int Hp { get; set; }
    public int Atk { get; set; }
    public int Def { get; set; }
    public int SpA { get; set; }
    public int SpD { get; set; }
    public int Spe { get; set; }
}

public class ValidateBuildResponseDto
{
    public bool IsValid { get; set; }
    public List<string> Errors { get; set; } = new();
    public List<string> Warnings { get; set; } = new();
    public CalculatedStatsDto CalculatedStats { get; set; } = new();
}

public class SaveTeamMemberDto
{
    public int SlotIndex { get; set; }
    public int PokemonId { get; set; }
    [MaxLength(60)]
    public string? Nickname { get; set; }
    public int Level { get; set; } = 100;
    public string? AbilitySlug { get; set; }
    public string? ItemSlug { get; set; }
    public string? Nature { get; set; }
    public List<string> Moves { get; set; } = new();
    public BuildStatsConfigDto StatsConfig { get; set; } = new();
}

public class SaveTeamRequest
{
    [Required]
    [StringLength(100, MinimumLength = 1)]
    public string Name { get; set; } = string.Empty;

    public int Generation { get; set; }

    [Required]
    [MaxLength(40)]
    public string FormatCode { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Notes { get; set; }

    public List<SaveTeamMemberDto> Members { get; set; } = new();
}

public class TeamMemberResponseDto : SaveTeamMemberDto
{
    public int Id { get; set; }
    public int SpeciesId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? ArtworkUrl { get; set; }
    public List<string> Types { get; set; } = new();
}

public class TeamResponseDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int Generation { get; set; }
    public string FormatCode { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<TeamMemberResponseDto> Members { get; set; } = new();
}
