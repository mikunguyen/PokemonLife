using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Entity lưu trữ thông tin đơn hàng và snapshot tài chính.
/// </summary>
[Table("Orders")]
public class DbOrder
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string OrderCode { get; set; } = string.Empty;

    [Required]
    public int UserId { get; set; }

    [Required]
    [MaxLength(100)]
    public string RecipientName { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required]
    [MaxLength(500)]
    public string ShippingAddress { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Note { get; set; }

    [Required]
    [MaxLength(50)]
    public string PaymentMethod { get; set; } = "COD";

    [Required]
    [MaxLength(50)]
    public string PaymentStatus { get; set; } = "Pending";

    [Required]
    [MaxLength(50)]
    public string OrderStatus { get; set; } = "Pending";

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal Subtotal { get; set; }

    [MaxLength(40)]
    public string? VoucherCode { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal DiscountAmount { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal ShippingFee { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal TotalAmount { get; set; }

    [Required]
    [MaxLength(10)]
    public string Currency { get; set; } = "USD";

    [MaxLength(100)]
    public string? IdempotencyKey { get; set; }

    [MaxLength(200)]
    public string? RequestHash { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? CancelledAt { get; set; }

    [MaxLength(500)]
    public string? CancellationReason { get; set; }

    public DateTime? PaidAt { get; set; }

    public DateTime? RefundedAt { get; set; }

    // Navigation properties
    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }

    public List<DbSellerOrder> SellerOrders { get; set; } = new();

    public List<DbOrderItem> Items { get; set; } = new();

    public List<DbPaymentTransaction> PaymentTransactions { get; set; } = new();
}
