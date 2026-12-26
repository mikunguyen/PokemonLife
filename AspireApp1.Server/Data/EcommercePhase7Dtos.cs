using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class UserAddressUpsertRequest
{
    [Required(ErrorMessage = "Label is required.")]
    [StringLength(40, MinimumLength = 1)]
    public string Label { get; set; } = "Home";

    [Required(ErrorMessage = "RecipientName is required.")]
    [StringLength(100, MinimumLength = 2)]
    public string RecipientName { get; set; } = string.Empty;

    [Required(ErrorMessage = "PhoneNumber is required.")]
    [RegularExpression(@"^[0-9+-\s()]{8,25}$", ErrorMessage = "Invalid phone number format.")]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "ShippingAddress is required.")]
    [StringLength(500, MinimumLength = 5)]
    public string ShippingAddress { get; set; } = string.Empty;

    public bool IsDefault { get; set; } = false;
}

public class UserAddressResponseDto
{
    public int Id { get; set; }
    public string Label { get; set; } = "Home";
    public string RecipientName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string ShippingAddress { get; set; } = string.Empty;
    public bool IsDefault { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public static UserAddressResponseDto FromEntity(DbUserAddress a) => new()
    {
        Id = a.Id,
        Label = a.Label,
        RecipientName = a.RecipientName,
        PhoneNumber = a.PhoneNumber,
        ShippingAddress = a.ShippingAddress,
        IsDefault = a.IsDefault,
        CreatedAt = a.CreatedAt,
        UpdatedAt = a.UpdatedAt
    };
}

public class ProductImageAddRequest
{
    [Required]
    [MaxLength(1000)]
    public string ImageUrl { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? AltText { get; set; }

    public int SortOrder { get; set; } = 0;
}

public class VoucherUpsertRequest
{
    [Required(ErrorMessage = "Voucher code is required.")]
    [StringLength(40, MinimumLength = 3)]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Title is required.")]
    [StringLength(120, MinimumLength = 3)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Description { get; set; }

    public string ScopeType { get; set; } = "Official"; // All | Official | Marketplace

    [Required]
    public string DiscountType { get; set; } = "Percent"; // Percent | FixedAmount

    [Range(0.01, 10000)]
    public decimal DiscountValue { get; set; }

    [Range(0.01, 10000)]
    public decimal? MaxDiscountAmount { get; set; }

    [Range(0, 100000)]
    public decimal MinOrderSubtotal { get; set; } = 0m;

    [Range(1, 1000000)]
    public int? UsageLimit { get; set; }

    public DateTime? StartsAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public bool IsActive { get; set; } = true;
}

public class VoucherPreviewRequest
{
    [Required]
    [MaxLength(40)]
    public string VoucherCode { get; set; } = string.Empty;
}

public class VoucherResponseDto
{
    public int Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string ScopeType { get; set; } = "Official";
    public int? SellerId { get; set; }
    public string? SellerName { get; set; }
    public string DiscountType { get; set; } = "Percent";
    public decimal DiscountValue { get; set; }
    public decimal? MaxDiscountAmount { get; set; }
    public decimal MinOrderSubtotal { get; set; }
    public int? UsageLimit { get; set; }
    public int UsedCount { get; set; }
    public DateTime? StartsAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }

    public static VoucherResponseDto FromEntity(DbVoucher v) => new()
    {
        Id = v.Id,
        Code = v.Code,
        Title = v.Title,
        Description = v.Description,
        ScopeType = v.ScopeType,
        SellerId = v.SellerId,
        SellerName = v.Seller?.ShopName,
        DiscountType = v.DiscountType,
        DiscountValue = v.DiscountValue,
        MaxDiscountAmount = v.MaxDiscountAmount,
        MinOrderSubtotal = v.MinOrderSubtotal,
        UsageLimit = v.UsageLimit,
        UsedCount = v.UsedCount,
        StartsAt = v.StartsAt,
        ExpiresAt = v.ExpiresAt,
        IsActive = v.IsActive,
        CreatedAt = v.CreatedAt
    };
}
