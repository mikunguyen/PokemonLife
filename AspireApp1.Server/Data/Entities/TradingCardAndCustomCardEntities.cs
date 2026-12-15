using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// User-created trading card design saved in Custom Card Creator.
/// </summary>
[Table("CustomCards")]
public class DbCustomCard
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    [MaxLength(80)]
    public string CardName { get; set; } = string.Empty;

    [MaxLength(80)]
    public string? CreatureName { get; set; }

    [Required]
    [MaxLength(50)]
    public string TemplateId { get; set; } = "classic-fantasy";

    [MaxLength(40)]
    public string? CardType { get; set; } = "Fire";

    public int? HP { get; set; }

    public int? Attack { get; set; }

    public int? Defense { get; set; }

    [MaxLength(40)]
    public string? Rarity { get; set; } = "Rare";

    [MaxLength(80)]
    public string? AbilityName { get; set; }

    [MaxLength(500)]
    public string? AbilityDescription { get; set; }

    [MaxLength(300)]
    public string? FlavorText { get; set; }

    [MaxLength(30)]
    public string? CardNumber { get; set; }

    [MaxLength(40)]
    public string? CardBackground { get; set; }

    [MaxLength(40)]
    public string? BorderStyle { get; set; } = "gold-foil";

    [MaxLength(30)]
    public string? TextColor { get; set; } = "#FFFFFF";

    [MaxLength(500)]
    public string? UploadedImageUrl { get; set; }

    public double ImageCropX { get; set; } = 50.0;

    public double ImageCropY { get; set; } = 50.0;

    public double ImageZoom { get; set; } = 1.0;

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Active"; // "Active" | "Reported" | "Disabled"

    public int ReportCount { get; set; } = 0;

    [MaxLength(500)]
    public string? AdminNote { get; set; }

    public int? ReviewedByUserId { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }

    [ForeignKey(nameof(ReviewedByUserId))]
    public DbUser? ReviewedByUser { get; set; }

    public List<DbCustomCardReport> Reports { get; set; } = new();
}

/// <summary>
/// Report submitted against a custom card design for administrative moderation.
/// </summary>
[Table("CustomCardReports")]
public class DbCustomCardReport
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(40)]
    public string ReportCode { get; set; } = string.Empty;

    [Required]
    public int CustomCardId { get; set; }

    [Required]
    public int ReporterUserId { get; set; }

    [Required]
    [MaxLength(120)]
    public string Reason { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Details { get; set; }

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Open"; // "Open" | "ResolvedDisabled" | "Dismissed"

    [MaxLength(500)]
    public string? ResolutionNote { get; set; }

    public int? ReviewedByUserId { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(CustomCardId))]
    public DbCustomCard? CustomCard { get; set; }

    [ForeignKey(nameof(ReporterUserId))]
    public DbUser? ReporterUser { get; set; }

    [ForeignKey(nameof(ReviewedByUserId))]
    public DbUser? ReviewedByUser { get; set; }
}
