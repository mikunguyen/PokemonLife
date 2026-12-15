using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class CommissionRuleDto
{
    public int Id { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string CategorySlug { get; set; } = string.Empty;
    public decimal CommissionRatePercent { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public DateTime UpdatedAt { get; set; }

    public static CommissionRuleDto FromEntity(DbCommissionRule r) => new()
    {
        Id = r.Id,
        CategoryName = r.CategoryName,
        CategorySlug = r.CategorySlug,
        CommissionRatePercent = r.CommissionRatePercent,
        Description = r.Description,
        IsActive = r.IsActive,
        UpdatedAt = r.UpdatedAt
    };
}

public class AdminUpdateCommissionRuleRequest
{
    [Range(0, 50, ErrorMessage = "CommissionRatePercent must be between 0 and 50.")]
    public decimal CommissionRatePercent { get; set; }

    [MaxLength(300)]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;
}

public class SellerLedgerEntryDto
{
    public int Id { get; set; }
    public string LedgerCode { get; set; } = string.Empty;
    public int SellerId { get; set; }
    public int? SellerOrderId { get; set; }
    public int? PayoutId { get; set; }
    public string EntryType { get; set; } = string.Empty;
    public string BalanceBucket { get; set; } = string.Empty;
    public decimal GrossAmount { get; set; }
    public decimal CommissionAmount { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "USD";
    public string Description { get; set; } = string.Empty;
    public string? ReferenceCode { get; set; }
    public string CreatedByRole { get; set; } = "System";
    public DateTime CreatedAt { get; set; }

    public static SellerLedgerEntryDto FromEntity(DbSellerLedgerEntry e) => new()
    {
        Id = e.Id,
        LedgerCode = e.LedgerCode,
        SellerId = e.SellerId,
        SellerOrderId = e.SellerOrderId,
        PayoutId = e.PayoutId,
        EntryType = e.EntryType,
        BalanceBucket = e.BalanceBucket,
        GrossAmount = e.GrossAmount,
        CommissionAmount = e.CommissionAmount,
        Amount = e.Amount,
        Currency = e.Currency,
        Description = e.Description,
        ReferenceCode = e.ReferenceCode,
        CreatedByRole = e.CreatedByRole,
        CreatedAt = e.CreatedAt
    };
}

public class SellerPayoutDto
{
    public int Id { get; set; }
    public string PayoutCode { get; set; } = string.Empty;
    public int SellerId { get; set; }
    public string? SellerShopName { get; set; }
    public string? SellerSlug { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "USD";
    public string Status { get; set; } = "Pending";
    public string PayoutMethod { get; set; } = "BankTransfer";
    public string BankName { get; set; } = string.Empty;
    public string AccountNumberMasked { get; set; } = string.Empty;
    public string AccountHolderName { get; set; } = string.Empty;
    public string? SellerNote { get; set; }
    public string? AdminNote { get; set; }
    public string? RejectionReason { get; set; }
    public string? TransactionReference { get; set; }
    public DateTime RequestedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public static SellerPayoutDto FromEntity(DbSellerPayout p) => new()
    {
        Id = p.Id,
        PayoutCode = p.PayoutCode,
        SellerId = p.SellerId,
        SellerShopName = p.Seller?.ShopName,
        SellerSlug = p.Seller?.Slug,
        Amount = p.Amount,
        Currency = p.Currency,
        Status = p.Status,
        PayoutMethod = p.PayoutMethod,
        BankName = p.BankName,
        AccountNumberMasked = p.AccountNumberMasked,
        AccountHolderName = p.AccountHolderName,
        SellerNote = p.SellerNote,
        AdminNote = p.AdminNote,
        RejectionReason = p.RejectionReason,
        TransactionReference = p.TransactionReference,
        RequestedAt = p.RequestedAt,
        ReviewedAt = p.ReviewedAt,
        PaidAt = p.PaidAt,
        UpdatedAt = p.UpdatedAt
    };
}

public class SellerCreatePayoutRequest
{
    [Range(1.0, 1000000.0, ErrorMessage = "Payout amount must be at least $1.00.")]
    public decimal Amount { get; set; }

    [MaxLength(50)]
    public string PayoutMethod { get; set; } = "BankTransfer";

    [Required(ErrorMessage = "BankName is required.")]
    [StringLength(120, MinimumLength = 2)]
    public string BankName { get; set; } = string.Empty;

    [Required(ErrorMessage = "AccountNumber is required.")]
    [StringLength(40, MinimumLength = 4)]
    public string AccountNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "AccountHolderName is required.")]
    [StringLength(120, MinimumLength = 2)]
    public string AccountHolderName { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Note { get; set; }
}

public class AdminReviewPayoutRequest
{
    [Required]
    public string Decision { get; set; } = string.Empty; // Approve | MarkPaid | Reject

    [MaxLength(500)]
    public string? Note { get; set; }

    [MaxLength(500)]
    public string? RejectionReason { get; set; }

    [MaxLength(120)]
    public string? TransactionReference { get; set; }
}

public class AdminReconcileOrderRequest
{
    [MaxLength(500)]
    public string? Note { get; set; }
}

public class AdminLedgerAdjustmentRequest
{
    [Required]
    public string BalanceBucket { get; set; } = "Available"; // Available | Pending

    public decimal Amount { get; set; } // Positive or Negative

    [Required(ErrorMessage = "Reason/Description is required (min 5 characters).")]
    [StringLength(500, MinimumLength = 5)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? ReferenceCode { get; set; }
}

public class ReconciliationSellerOrderDto
{
    public int Id { get; set; }
    public string SellerOrderCode { get; set; } = string.Empty;
    public int OrderId { get; set; }
    public string ParentOrderCode { get; set; } = string.Empty;
    public int SellerId { get; set; }
    public string SellerNameSnapshot { get; set; } = string.Empty;
    public string? SellerSlugSnapshot { get; set; }
    public string OrderStatus { get; set; } = string.Empty;
    public string PaymentStatus { get; set; } = string.Empty;
    public string ReconciliationStatus { get; set; } = string.Empty;
    public decimal Subtotal { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal CommissionAmount { get; set; }
    public decimal NetSellerAmount { get; set; }
    public string Currency { get; set; } = "USD";
    public DateTime? DeliveredAt { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime? ReconciledAt { get; set; }
    public string? ReconciliationNote { get; set; }
    public bool CanReconcile { get; set; }
    public DateTime CreatedAt { get; set; }

    public static ReconciliationSellerOrderDto FromEntity(DbSellerOrder so) => new()
    {
        Id = so.Id,
        SellerOrderCode = so.SellerOrderCode,
        OrderId = so.OrderId,
        ParentOrderCode = so.Order?.OrderCode ?? string.Empty,
        SellerId = so.SellerId ?? 0,
        SellerNameSnapshot = so.SellerNameSnapshot,
        SellerSlugSnapshot = so.SellerSlugSnapshot,
        OrderStatus = so.OrderStatus,
        PaymentStatus = so.PaymentStatus,
        ReconciliationStatus = so.ReconciliationStatus,
        Subtotal = so.Subtotal,
        ShippingFee = so.ShippingFee,
        CommissionAmount = so.CommissionAmount,
        NetSellerAmount = so.NetSellerAmount,
        Currency = so.Currency,
        DeliveredAt = so.DeliveredAt,
        PaidAt = so.PaidAt,
        ReconciledAt = so.ReconciledAt,
        ReconciliationNote = so.ReconciliationNote,
        CanReconcile = so.SellerId != null &&
                       string.Equals(so.OrderStatus, "Delivered", StringComparison.OrdinalIgnoreCase) &&
                       string.Equals(so.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase) &&
                       so.ReconciliationStatus is "Unreconciled" or "PendingReconciliation",
        CreatedAt = so.CreatedAt
    };
}
