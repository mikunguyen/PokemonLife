using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Entity lưu trữ sản phẩm Merchandise của cửa hàng PokémonLife.
/// Tách biệt hoàn toàn với DbItem (bảng vật phẩm battle/in-game của Pokémon).
/// </summary>
[Table("Products")]
public class DbProduct
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string Slug { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Category { get; set; } = string.Empty;

    [MaxLength(50)]
    public string ProductType { get; set; } = "Original";

    [Column(TypeName = "decimal(18,2)")]
    public decimal Price { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal? OriginalPrice { get; set; }

    public double Rating { get; set; } = 5.0;

    public int ReviewCount { get; set; } = 0;

    public int StockQuantity { get; set; } = 15;

    public bool IsInStock { get; set; } = true;

    [MaxLength(50)]
    public string? Badge { get; set; }

    [Required]
    [MaxLength(1000)]
    public string ImageUrl { get; set; } = string.Empty;

    [Required]
    [MaxLength(4000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? Material { get; set; }

    [MaxLength(200)]
    public string? Dimensions { get; set; }

    [MaxLength(500)]
    public string? AvailableSizes { get; set; }

    [MaxLength(500)]
    public string? AvailableModels { get; set; }

    [MaxLength(100)]
    public string? FeaturedPokemon { get; set; }

    [MaxLength(20)]
    public string? PokemonDexNumber { get; set; }

    [MaxLength(80)]
    public string Brand { get; set; } = "PokémonLife";

    [MaxLength(40)]
    public string ProductCondition { get; set; } = "New"; // "New" | "Mint" | "Near Mint" | "Factory Sealed" | "Custom Made"

    public bool IsTradingCard { get; set; } = false;

    public bool IsCustom { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Hybrid Marketplace Ownership & Moderation Fields (Phase 2)
    public int? SellerId { get; set; }

    [Required]
    [MaxLength(30)]
    public string ProductSource { get; set; } = "Official"; // "Official" | "Marketplace"

    [Required]
    [MaxLength(30)]
    public string ApprovalStatus { get; set; } = "Approved"; // "Draft" | "Pending" | "Approved" | "Rejected" | "Suspended"

    public DateTime? ApprovedAt { get; set; }

    public int? ApprovedBy { get; set; }

    [MaxLength(1000)]
    public string? RejectionReason { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(ApprovedBy))]
    public DbUser? ApprovedByUser { get; set; }

    public List<DbProductModeration> ModerationHistory { get; set; } = new();

    public List<DbProductImage> Images { get; set; } = new();
}
