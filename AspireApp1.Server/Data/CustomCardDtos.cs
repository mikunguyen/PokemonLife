using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class CustomCardUpsertRequest
{
    [Required(ErrorMessage = "CardName is required.")]
    [StringLength(80, MinimumLength = 1, ErrorMessage = "CardName must be between 1 and 80 characters.")]
    public string CardName { get; set; } = string.Empty;

    [MaxLength(80)]
    public string? CreatureName { get; set; }

    [Required(ErrorMessage = "TemplateId is required.")]
    [MaxLength(50)]
    public string TemplateId { get; set; } = "classic-fantasy";

    [MaxLength(40)]
    public string? CardType { get; set; }

    [Range(0, 9999)]
    public int? HP { get; set; }

    [Range(0, 9999)]
    public int? Attack { get; set; }

    [Range(0, 9999)]
    public int? Defense { get; set; }

    [MaxLength(40)]
    public string? Rarity { get; set; }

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
    public string? BorderStyle { get; set; }

    [MaxLength(30)]
    public string? TextColor { get; set; }

    [MaxLength(500)]
    public string? UploadedImageUrl { get; set; }

    [Range(0, 100)]
    public double? ImageCropX { get; set; }

    [Range(0, 100)]
    public double? ImageCropY { get; set; }

    [Range(1.0, 3.0)]
    public double? ImageZoom { get; set; }
}

public class CustomCardResponseDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string? OwnerUsername { get; set; }
    public string CardName { get; set; } = string.Empty;
    public string? CreatureName { get; set; }
    public string TemplateId { get; set; } = "classic-fantasy";
    public string? CardType { get; set; }
    public int? HP { get; set; }
    public int? Attack { get; set; }
    public int? Defense { get; set; }
    public string? Rarity { get; set; }
    public string? AbilityName { get; set; }
    public string? AbilityDescription { get; set; }
    public string? FlavorText { get; set; }
    public string? CardNumber { get; set; }
    public string? CardBackground { get; set; }
    public string? BorderStyle { get; set; }
    public string? TextColor { get; set; }
    public string? UploadedImageUrl { get; set; }
    public double ImageCropX { get; set; }
    public double ImageCropY { get; set; }
    public double ImageZoom { get; set; }
    public string Status { get; set; } = "Active";
    public int ReportCount { get; set; }
    public string? AdminNote { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public static CustomCardResponseDto FromEntity(DbCustomCard card, bool includeOwnerInfo = false) => new()
    {
        Id = card.Id,
        UserId = card.UserId,
        OwnerUsername = includeOwnerInfo ? card.User?.Username : null,
        CardName = card.CardName,
        CreatureName = card.CreatureName,
        TemplateId = card.TemplateId,
        CardType = card.CardType,
        HP = card.HP,
        Attack = card.Attack,
        Defense = card.Defense,
        Rarity = card.Rarity,
        AbilityName = card.AbilityName,
        AbilityDescription = card.AbilityDescription,
        FlavorText = card.FlavorText,
        CardNumber = card.CardNumber,
        CardBackground = card.CardBackground,
        BorderStyle = card.BorderStyle,
        TextColor = card.TextColor,
        UploadedImageUrl = card.UploadedImageUrl,
        ImageCropX = card.ImageCropX,
        ImageCropY = card.ImageCropY,
        ImageZoom = card.ImageZoom,
        Status = card.Status,
        ReportCount = card.ReportCount,
        AdminNote = card.AdminNote,
        ReviewedAt = card.ReviewedAt,
        CreatedAt = card.CreatedAt,
        UpdatedAt = card.UpdatedAt
    };
}

public class ReportCustomCardRequest
{
    [Required(ErrorMessage = "Reason is required.")]
    [StringLength(120, MinimumLength = 3)]
    public string Reason { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Details { get; set; }
}

public class ModerateCustomCardRequest
{
    [Required]
    public string Action { get; set; } = "Disable"; // "Disable" | "Enable" | "DismissReports"

    [MaxLength(500)]
    public string? AdminNote { get; set; }
}

public class AdminCustomCardReportDto
{
    public int Id { get; set; }
    public string ReportCode { get; set; } = string.Empty;
    public int ReporterUserId { get; set; }
    public string? ReporterUsername { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? Details { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? ResolutionNote { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class AdminCustomCardItemDto
{
    public CustomCardResponseDto Card { get; set; } = new();
    public List<AdminCustomCardReportDto> Reports { get; set; } = new();
}
