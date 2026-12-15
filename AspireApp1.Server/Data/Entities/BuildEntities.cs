using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

[Table("BuildFormats")]
public class DbBuildFormat
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(40)]
    public string Code { get; set; } = string.Empty;

    public int Generation { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string Category { get; set; } = "Singles";

    [MaxLength(500)]
    public string? RulesetSummary { get; set; }

    [MaxLength(200)]
    public string DataSource { get; set; } = "Pokémon Showdown / Smogon Strategy Dex";

    public bool IsDefault { get; set; }
}

[Table("BuildPokemonSnapshots")]
public class DbBuildPokemonSnapshot
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int Generation { get; set; }

    public int PokemonId { get; set; }

    public int SpeciesId { get; set; }

    [Required]
    [MaxLength(100)]
    public string ShowdownId { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? FormName { get; set; }

    [Required]
    [MaxLength(30)]
    public string Type1 { get; set; } = "Normal";

    [MaxLength(30)]
    public string? Type2 { get; set; }

    public int BaseHp { get; set; }
    public int BaseAtk { get; set; }
    public int BaseDef { get; set; }
    public int BaseSpA { get; set; }
    public int BaseSpD { get; set; }
    public int BaseSpe { get; set; }

    [MaxLength(50)]
    public string? Tier { get; set; }

    [Required]
    public string AbilitiesJson { get; set; } = "[]";

    [Required]
    public string LearnableMovesJson { get; set; } = "[]";

    [ForeignKey(nameof(PokemonId))]
    public DbPokemon? Pokemon { get; set; }
}

[Table("BuildMoves")]
public class DbBuildMove
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int Generation { get; set; }

    [Required]
    [MaxLength(80)]
    public string MoveSlug { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string Type { get; set; } = "Normal";

    [Required]
    [MaxLength(20)]
    public string Category { get; set; } = "Physical";

    public int? Power { get; set; }
    public int? Accuracy { get; set; }
    public int PP { get; set; } = 10;
    public int Priority { get; set; }

    [MaxLength(1000)]
    public string Description { get; set; } = string.Empty;
}

[Table("BuildItems")]
public class DbBuildItem
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int Generation { get; set; }

    [Required]
    [MaxLength(80)]
    public string ItemSlug { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(500)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string Effect { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? SpriteUrl { get; set; }

    public bool IsCompetitive { get; set; } = true;
}

[Table("BuildAbilities")]
public class DbBuildAbility
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int Generation { get; set; }

    [Required]
    [MaxLength(80)]
    public string AbilitySlug { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(500)]
    public string ShortEffect { get; set; } = string.Empty;

    [MaxLength(1500)]
    public string Description { get; set; } = string.Empty;
}

[Table("BuildPresets")]
public class DbBuildPreset
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int Generation { get; set; }

    [Required]
    [MaxLength(40)]
    public string FormatCode { get; set; } = string.Empty;

    public int PokemonId { get; set; }
    public int SpeciesId { get; set; }

    [Required]
    [MaxLength(120)]
    public string SetName { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string BuildSourceType { get; set; } = "Competitive Analysis";

    [Required]
    [MaxLength(50)]
    public string Role { get; set; } = "Offensive";

    [MaxLength(80)]
    public string? AbilitySlug { get; set; }

    [MaxLength(80)]
    public string? ItemSlug { get; set; }

    [MaxLength(40)]
    public string? Nature { get; set; }

    [Required]
    public string MovesJson { get; set; } = "[]";

    [Required]
    public string StatsConfigJson { get; set; } = "{}";

    [Required]
    [MaxLength(2000)]
    public string TacticalNotes { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Pros { get; set; }

    [MaxLength(1000)]
    public string? Cons { get; set; }

    [Required]
    [MaxLength(200)]
    public string SourceAttribution { get; set; } = string.Empty;

    [ForeignKey(nameof(PokemonId))]
    public DbPokemon? Pokemon { get; set; }
}

[Table("UserTeams")]
public class DbUserTeam
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int UserId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public int Generation { get; set; }

    [Required]
    [MaxLength(40)]
    public string FormatCode { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }

    public List<DbUserTeamMember> Members { get; set; } = new();
}

[Table("UserTeamMembers")]
public class DbUserTeamMember
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    public int TeamId { get; set; }

    public int SlotIndex { get; set; }

    public int PokemonId { get; set; }

    [MaxLength(60)]
    public string? Nickname { get; set; }

    public int Level { get; set; } = 100;

    [MaxLength(80)]
    public string? AbilitySlug { get; set; }

    [MaxLength(80)]
    public string? ItemSlug { get; set; }

    [MaxLength(40)]
    public string? Nature { get; set; }

    [Required]
    public string MovesJson { get; set; } = "[]";

    [Required]
    public string StatsConfigJson { get; set; } = "{}";

    [ForeignKey(nameof(TeamId))]
    public DbUserTeam? Team { get; set; }

    [ForeignKey(nameof(PokemonId))]
    public DbPokemon? Pokemon { get; set; }
}
