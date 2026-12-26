using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Saved shipping address entry in a customer's Address Book.
/// </summary>
[Table("UserAddresses")]
public class DbUserAddress
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    [MaxLength(40)]
    public string Label { get; set; } = "Home";

    [Required]
    [MaxLength(100)]
    public string RecipientName { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required]
    [MaxLength(500)]
    public string ShippingAddress { get; set; } = string.Empty;

    public bool IsDefault { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }
}

/// <summary>
/// Additional product image gallery entries for multi-angle viewing & zoom.
/// </summary>
[Table("ProductImages")]
public class DbProductImage
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int ProductId { get; set; }

    [Required]
    [MaxLength(1000)]
    public string ImageUrl { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? AltText { get; set; }

    public int SortOrder { get; set; } = 0;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(ProductId))]
    public DbProduct? Product { get; set; }
}

/// <summary>
/// Promotional voucher / coupon scoped to Official Store, a specific Seller, or All Catalog.
/// </summary>
[Table("Vouchers")]
public class DbVoucher
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(40)]
    public string Code { get; set; } = string.Empty;

    [Required]
    [MaxLength(120)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Description { get; set; }

    [Required]
    [MaxLength(30)]
    public string ScopeType { get; set; } = "Official"; // "All" | "Official" | "Marketplace"

    public int? SellerId { get; set; }

    [Required]
    [MaxLength(20)]
    public string DiscountType { get; set; } = "Percent"; // "Percent" | "FixedAmount"

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal DiscountValue { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal? MaxDiscountAmount { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal MinOrderSubtotal { get; set; } = 0m;

    public int? UsageLimit { get; set; }

    public int UsedCount { get; set; } = 0;

    public DateTime? StartsAt { get; set; }

    public DateTime? ExpiresAt { get; set; }

    public bool IsActive { get; set; } = true;

    public int? CreatedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(CreatedByUserId))]
    public DbUser? CreatedByUser { get; set; }
}

/// <summary>
/// Audit record linking a redeemed voucher to an Order and User (prevents abuse).
/// </summary>
[Table("VoucherRedemptions")]
public class DbVoucherRedemption
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int VoucherId { get; set; }

    [Required]
    public int OrderId { get; set; }

    public int? SellerOrderId { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal DiscountAmount { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(VoucherId))]
    public DbVoucher? Voucher { get; set; }

    [ForeignKey(nameof(OrderId))]
    public DbOrder? Order { get; set; }

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }
}
