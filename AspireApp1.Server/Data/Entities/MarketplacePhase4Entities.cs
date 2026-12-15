using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Quy tắc tỷ lệ hoa hồng theo từng danh mục sản phẩm Marketplace (Admin cấu hình được).
/// </summary>
[Table("CommissionRules")]
public class DbCommissionRule
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string CategoryName { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string CategorySlug { get; set; } = string.Empty;

    [Required]
    [Column(TypeName = "decimal(5,2)")]
    public decimal CommissionRatePercent { get; set; } = 10.00m;

    [MaxLength(300)]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;

    public int? UpdatedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UpdatedByUserId))]
    public DbUser? UpdatedByUser { get; set; }
}

/// <summary>
/// Yêu cầu rút tiền (Payout) của Seller từ AvailableBalance đã đối soát thanh toán.
/// </summary>
[Table("SellerPayouts")]
public class DbSellerPayout
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(60)]
    public string PayoutCode { get; set; } = string.Empty;

    [Required]
    public int SellerId { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal Amount { get; set; }

    [Required]
    [MaxLength(10)]
    public string Currency { get; set; } = "USD";

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Pending"; // Pending | Approved | Paid | Rejected

    [Required]
    [MaxLength(50)]
    public string PayoutMethod { get; set; } = "BankTransfer";

    [Required]
    [MaxLength(120)]
    public string BankName { get; set; } = string.Empty;

    [Required]
    [MaxLength(40)]
    public string AccountNumberMasked { get; set; } = string.Empty;

    [Required]
    [MaxLength(120)]
    public string AccountHolderName { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? SellerNote { get; set; }

    [MaxLength(500)]
    public string? AdminNote { get; set; }

    [MaxLength(500)]
    public string? RejectionReason { get; set; }

    [MaxLength(120)]
    public string? TransactionReference { get; set; }

    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;

    public int? ReviewedByUserId { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public DateTime? PaidAt { get; set; }

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(ReviewedByUserId))]
    public DbUser? ReviewedByUser { get; set; }
}

/// <summary>
/// Sổ cái tài chính bất biến (Append-only Auditable Ledger) cho từng giao dịch của Seller.
/// Seller không thể chỉnh sửa trực tiếp; số dư được tính từ tổng Amount theo từng BalanceBucket.
/// </summary>
[Table("SellerLedger")]
public class DbSellerLedgerEntry
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(60)]
    public string LedgerCode { get; set; } = string.Empty;

    [Required]
    public int SellerId { get; set; }

    public int? SellerOrderId { get; set; }

    public int? PayoutId { get; set; }

    [Required]
    [MaxLength(50)]
    public string EntryType { get; set; } = string.Empty;
    // PendingCredit | ReconciliationReleasePending | ReconciliationAvailableCredit | PayoutHold | PayoutRelease | RefundReversalPending | RefundClawbackAvailable | AdminAdjustment

    [Required]
    [MaxLength(20)]
    public string BalanceBucket { get; set; } = "Pending"; // Pending | Available

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal GrossAmount { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal CommissionAmount { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal Amount { get; set; }

    [Required]
    [MaxLength(10)]
    public string Currency { get; set; } = "USD";

    [Required]
    [MaxLength(500)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? ReferenceCode { get; set; }

    [MaxLength(120)]
    public string? IdempotencyKey { get; set; }

    public int? CreatedByUserId { get; set; }

    [Required]
    [MaxLength(30)]
    public string CreatedByRole { get; set; } = "System"; // System | Admin | Seller

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(SellerOrderId))]
    public DbSellerOrder? SellerOrder { get; set; }

    [ForeignKey(nameof(PayoutId))]
    public DbSellerPayout? Payout { get; set; }

    [ForeignKey(nameof(CreatedByUserId))]
    public DbUser? CreatedByUser { get; set; }
}
