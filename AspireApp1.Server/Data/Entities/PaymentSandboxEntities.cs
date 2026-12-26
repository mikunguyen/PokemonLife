using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Giao dịch thanh toán trực tuyến qua cổng Sandbox (VNPay, MoMo, Stripe) gắn với Parent Order.
/// </summary>
[Table("PaymentTransactions")]
public class DbPaymentTransaction
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(64)]
    public string TransactionCode { get; set; } = string.Empty;

    [Required]
    public int OrderId { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    [MaxLength(20)]
    public string Provider { get; set; } = "VNPAY"; // VNPAY | MOMO | STRIPE

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal Amount { get; set; }

    [Required]
    [MaxLength(10)]
    public string Currency { get; set; } = "USD";

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Pending"; // Pending | Succeeded | Failed | Cancelled | Refunded

    [MaxLength(120)]
    public string? ProviderReference { get; set; }

    [MaxLength(40)]
    public string? BankCode { get; set; }

    [MaxLength(10)]
    public string? CardLast4 { get; set; }

    [MaxLength(300)]
    public string? FailureReason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? CompletedAt { get; set; }

    [ForeignKey(nameof(OrderId))]
    public DbOrder? Order { get; set; }

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }
}
