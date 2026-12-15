using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Services;

public record CustomCardTemplateOption(
    string Id,
    string Name,
    string DefaultType,
    string DefaultBackground,
    string DefaultBorderStyle,
    string DefaultTextColor,
    string AccentHex,
    string Subtitle
);

public record CustomPrintSizeOption(
    string Id,
    string Label,
    decimal Surcharge
);

public record CustomPrintFinishOption(
    string Id,
    string Label,
    decimal Surcharge,
    string Description
);

public class CustomCardDesignSnapshot
{
    public int CustomCardId { get; set; }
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
    public string PrintSize { get; set; } = "Standard 63x88mm";
    public string PrintFinish { get; set; } = "Matte 350gsm";
    public DateTime CapturedAtUtc { get; set; } = DateTime.UtcNow;
}

public static class CustomCardPricingService
{
    public const string CustomPrintedProductSlug = "custom-printed-trading-card-base";
    public const decimal BasePrintPrice = 9.99m;

    public static readonly IReadOnlyList<CustomCardTemplateOption> Templates = new[]
    {
        new CustomCardTemplateOption("classic-fantasy", "Classic Fantasy", "Arcane", "#F5EEDB", "gold-foil", "#1E293B", "#D97706", "Timeless parchment crest & warm brass filigree"),
        new CustomCardTemplateOption("fire-element", "Fire Element", "Fire", "#3B1114", "gold-foil", "#FFF7ED", "#EF4444", "Volcanic ember gradient with forge-etched border"),
        new CustomCardTemplateOption("water-element", "Water Element", "Water", "#0B2942", "prismatic", "#F0F9FF", "#0EA5E9", "Deep abyssal sapphire frame with wavecrest accents"),
        new CustomCardTemplateOption("nature-element", "Nature Element", "Nature", "#122C1D", "classic-frame", "#ECFDF5", "#22C55E", "Ancient forest emerald motif with botanical trim"),
        new CustomCardTemplateOption("electric-element", "Electric Element", "Electric", "#2B2409", "gold-foil", "#FEFCE8", "#FACC15", "High-voltage amber circuit lines & kinetic glow"),
        new CustomCardTemplateOption("dark-element", "Dark Element", "Dark", "#161224", "dark-obsidian", "#F5F3FF", "#8B5CF6", "Shadow-forged obsidian frame with violet arcane runes"),
        new CustomCardTemplateOption("legendary-creature", "Legendary Creature", "Dragon", "#23192D", "prismatic", "#FFFBEB", "#F59E0B", "Royal holographic prism border for mythic heroes"),
        new CustomCardTemplateOption("minimalist-card", "Minimalist Card", "Neutral", "#FFFFFF", "minimal-clean", "#0F172A", "#475569", "Clean gallery-grade modern edge-to-edge typography")
    };

    public static readonly IReadOnlyList<CustomPrintSizeOption> SizeOptions = new[]
    {
        new CustomPrintSizeOption("Standard 63x88mm", "Standard (63 × 88 mm)", 0.00m),
        new CustomPrintSizeOption("Mini 59x86mm", "Mini Collectible (59 × 86 mm)", 0.00m),
        new CustomPrintSizeOption("Jumbo 89x127mm", "Jumbo Showcase (89 × 127 mm)", 4.00m)
    };

    public static readonly IReadOnlyList<CustomPrintFinishOption> FinishOptions = new[]
    {
        new CustomPrintFinishOption("Matte 350gsm", "Matte 350gsm Black-Core", 0.00m, "Smooth non-glare archival cardstock"),
        new CustomPrintFinishOption("Glossy UV", "High-Gloss UV Coating", 2.00m, "Vibrant crisp colors with protective UV gloss"),
        new CustomPrintFinishOption("Textured Linen", "Textured Linen Finish", 3.00m, "Micro-embossed tactile weave for shuffle & grip"),
        new CustomPrintFinishOption("Holographic Foil", "Full Holographic Foil", 5.00m, "Rainbow prismatic metallic foil layer")
    };

    public static (bool IsValid, string? NormalizedSize, string? NormalizedFinish, decimal UnitPrice, string? ErrorMessage)
        ValidateAndCalculatePrice(decimal productBasePrice, string? selectedSize, string? customFinish)
    {
        var sizeKey = string.IsNullOrWhiteSpace(selectedSize) ? "Standard 63x88mm" : selectedSize.Trim();
        var finishKey = string.IsNullOrWhiteSpace(customFinish) ? "Matte 350gsm" : customFinish.Trim();

        var sizeOpt = SizeOptions.FirstOrDefault(s =>
            string.Equals(s.Id, sizeKey, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(s.Label, sizeKey, StringComparison.OrdinalIgnoreCase));
        if (sizeOpt == null)
        {
            return (false, null, null, 0m, $"Invalid custom card print size '{sizeKey}'.");
        }

        var finishOpt = FinishOptions.FirstOrDefault(f =>
            string.Equals(f.Id, finishKey, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(f.Label, finishKey, StringComparison.OrdinalIgnoreCase));
        if (finishOpt == null)
        {
            return (false, null, null, 0m, $"Invalid custom card print finish '{finishKey}'.");
        }

        var basePrice = productBasePrice > 0 ? productBasePrice : BasePrintPrice;
        var finalUnitPrice = decimal.Round(basePrice + sizeOpt.Surcharge + finishOpt.Surcharge, 2, MidpointRounding.AwayFromZero);

        return (true, sizeOpt.Id, finishOpt.Id, finalUnitPrice, null);
    }

    public static decimal ResolveCartItemUnitPrice(DbCartItem item)
    {
        if (item.Product == null) return 0m;
        if (item.CustomCardId.HasValue)
        {
            var calc = ValidateAndCalculatePrice(item.Product.Price, item.SelectedSize, item.CustomFinish);
            if (calc.IsValid) return calc.UnitPrice;
        }
        return item.Product.Price;
    }

    public static CustomCardDesignSnapshot CreateSnapshot(DbCustomCard card, string printSize, string printFinish)
    {
        return new CustomCardDesignSnapshot
        {
            CustomCardId = card.Id,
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
            PrintSize = printSize,
            PrintFinish = printFinish,
            CapturedAtUtc = DateTime.UtcNow
        };
    }

    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    public static string SerializeSnapshot(CustomCardDesignSnapshot snapshot)
        => JsonSerializer.Serialize(snapshot, JsonOpts);

    public static CustomCardDesignSnapshot? TryDeserializeSnapshot(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            return JsonSerializer.Deserialize<CustomCardDesignSnapshot>(json, JsonOpts);
        }
        catch
        {
            return null;
        }
    }
}
