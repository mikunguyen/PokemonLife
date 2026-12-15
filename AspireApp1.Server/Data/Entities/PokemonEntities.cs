using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

public class DbPokemon
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    public int SpeciesId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(20)]
    public string PokedexNumber { get; set; } = string.Empty;

    public int Order { get; set; }

    public int Height { get; set; } // decimeters

    public int Weight { get; set; } // hectograms

    public int? BaseExperience { get; set; }

    public bool IsDefault { get; set; } = true;

    [MaxLength(500)]
    public string? SpriteFrontDefault { get; set; }

    [MaxLength(500)]
    public string? SpriteFrontShiny { get; set; }

    [MaxLength(500)]
    public string? ArtworkUrl { get; set; }

    [MaxLength(500)]
    public string? ArtworkShinyUrl { get; set; }

    [MaxLength(500)]
    public string? CryUrl { get; set; }

    // Navigation
    public DbPokemonSpecies? Species { get; set; }
    public List<DbPokemonStat> Stats { get; set; } = new();
    public List<DbPokemonType> Types { get; set; } = new();
    public List<DbPokemonAbility> Abilities { get; set; } = new();
    public List<DbPokemonLearnset> Learnsets { get; set; } = new();
    public List<DbPokemonForm> Forms { get; set; } = new();
}

public class DbPokemonSpecies
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public int Order { get; set; }

    public int GenderRate { get; set; }

    public int CaptureRate { get; set; }

    public int BaseHappiness { get; set; }

    public bool IsBaby { get; set; }

    public bool IsLegendary { get; set; }

    public bool IsMythical { get; set; }

    public int HatchCounter { get; set; }

    public bool HasGenderDifferences { get; set; }

    public bool FormsSwitchable { get; set; }

    [MaxLength(50)]
    public string? GrowthRate { get; set; }

    public int? EvolutionChainId { get; set; }

    [MaxLength(1000)]
    public string? FlavorText { get; set; }

    [MaxLength(100)]
    public string? Genus { get; set; }

    [MaxLength(50)]
    public string? GenerationName { get; set; }

    // Navigation
    public DbEvolutionChain? EvolutionChain { get; set; }
    public List<DbPokemon> PokemonList { get; set; } = new();
}

public class DbPokemonForm
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    public int PokemonId { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? FormName { get; set; }

    public bool IsDefault { get; set; }

    public bool IsBattleOnly { get; set; }

    public bool IsMega { get; set; }

    public int FormOrder { get; set; }

    [MaxLength(500)]
    public string? SpriteUrl { get; set; }

    // Navigation
    public DbPokemon? Pokemon { get; set; }
}

public class DbPokemonStat
{
    [Key]
    public int Id { get; set; }

    public int PokemonId { get; set; }

    [Required]
    [MaxLength(50)]
    public string StatName { get; set; } = string.Empty; // hp, attack, defense, special-attack, special-defense, speed

    public int BaseStat { get; set; }

    public int Effort { get; set; }

    // Navigation
    public DbPokemon? Pokemon { get; set; }
}

public class DbPokemonType
{
    [Key]
    public int Id { get; set; }

    public int PokemonId { get; set; }

    public int Slot { get; set; } // 1 or 2

    [Required]
    [MaxLength(50)]
    public string TypeName { get; set; } = string.Empty;

    // Navigation
    public DbPokemon? Pokemon { get; set; }
}

public class DbAbility
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Description { get; set; }

    [MaxLength(1000)]
    public string? ShortEffect { get; set; }

    [MaxLength(50)]
    public string? Generation { get; set; }

    // Navigation
    public List<DbPokemonAbility> PokemonAbilities { get; set; } = new();
}

public class DbPokemonAbility
{
    [Key]
    public int Id { get; set; }

    public int PokemonId { get; set; }

    public int AbilityId { get; set; }

    public bool IsHidden { get; set; }

    public int Slot { get; set; }

    // Navigation
    public DbPokemon? Pokemon { get; set; }
    public DbAbility? Ability { get; set; }
}

public class DbMove
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    public int? Power { get; set; }

    public int? Accuracy { get; set; }

    public int? PP { get; set; }

    [MaxLength(50)]
    public string? DamageClass { get; set; } // physical, special, status

    [MaxLength(50)]
    public string? TypeName { get; set; }

    [MaxLength(2000)]
    public string? Description { get; set; }

    public int Priority { get; set; }

    // Navigation
    public List<DbPokemonLearnset> Learnsets { get; set; } = new();
}

public class DbPokemonLearnset
{
    [Key]
    public int Id { get; set; }

    public int PokemonId { get; set; }

    public int MoveId { get; set; }

    [Required]
    [MaxLength(100)]
    public string VersionGroupName { get; set; } = string.Empty; // e.g. "scarlet-violet", "sword-shield", "red-blue"

    [Required]
    [MaxLength(50)]
    public string LearnMethod { get; set; } = string.Empty; // level-up, machine, egg, tutor

    public int LevelLearnedAt { get; set; }

    // Navigation
    public DbPokemon? Pokemon { get; set; }
    public DbMove? Move { get; set; }
}

public class DbEvolutionChain
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    public int? BabyTriggerItemId { get; set; }

    // Navigation
    public List<DbPokemonSpecies> SpeciesList { get; set; } = new();
    public List<DbPokemonEvolution> Evolutions { get; set; } = new();
}

public class DbPokemonEvolution
{
    [Key]
    public int Id { get; set; }

    public int EvolutionChainId { get; set; }

    public int FromSpeciesId { get; set; }

    [MaxLength(100)]
    public string FromPokemonName { get; set; } = string.Empty;

    public int ToSpeciesId { get; set; }

    [MaxLength(100)]
    public string ToPokemonName { get; set; } = string.Empty;

    [MaxLength(50)]
    public string Trigger { get; set; } = "level-up";

    public int? MinLevel { get; set; }

    [MaxLength(100)]
    public string? ItemName { get; set; }

    [MaxLength(100)]
    public string? HeldItemName { get; set; }

    [MaxLength(50)]
    public string? TimeOfDay { get; set; }

    [MaxLength(100)]
    public string? KnownMoveName { get; set; }

    [MaxLength(100)]
    public string? Location { get; set; }

    // Navigation
    public DbEvolutionChain? EvolutionChain { get; set; }
}

public class DbItem
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Category { get; set; }

    public int Cost { get; set; }

    [MaxLength(500)]
    public string? SpriteUrl { get; set; }

    [MaxLength(2000)]
    public string? Effect { get; set; }
}

public class DbNature
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(50)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? IncreasedStat { get; set; }

    [MaxLength(50)]
    public string? DecreasedStat { get; set; }

    [MaxLength(50)]
    public string? LikesFlavor { get; set; }

    [MaxLength(50)]
    public string? HatesFlavor { get; set; }
}

public class DbGameVersion
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    public int VersionGroupId { get; set; }

    // Navigation
    public DbVersionGroup? VersionGroup { get; set; }
}

public class DbVersionGroup
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? GenerationName { get; set; }

    public int Order { get; set; }

    // Navigation
    public List<DbGameVersion> GameVersions { get; set; } = new();
}

public class DbDataImportLog
{
    [Key]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string ResourceType { get; set; } = string.Empty;

    public DateTime StartedAt { get; set; } = DateTime.UtcNow;

    public DateTime? CompletedAt { get; set; }

    public int RecordsImported { get; set; }

    public int RecordsFailed { get; set; }

    [MaxLength(50)]
    public string Status { get; set; } = "Running";

    [MaxLength(4000)]
    public string? Details { get; set; }
}
