using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Đơn hàng con tách riêng theo từng Seller (hoặc Official Store khi SellerId = null) trong một Parent Order.
/// Hỗ trợ tính phí ship riêng, trạng thái xử lý và hoàn kho từng phần độc lập.
/// </summary>
[Table("SellerOrders")]
public class DbSellerOrder
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(60)]
    public string SellerOrderCode { get; set; } = string.Empty;

    [Required]
    public int OrderId { get; set; }

    /// <summary>
    /// NULL đối với Official Store; ID của DbSeller đối với sản phẩm Marketplace.
    /// </summary>
    public int? SellerId { get; set; }

    [Required]
    [MaxLength(20)]
    public string SourceType { get; set; } = "Official"; // Official | Marketplace

    [Required]
    [MaxLength(150)]
    public string SellerNameSnapshot { get; set; } = "PokémonLife Official Store";

    [MaxLength(150)]
    public string? SellerSlugSnapshot { get; set; }

    [Required]
    [MaxLength(50)]
    public string OrderStatus { get; set; } = "Pending"; // Pending | Confirmed | Shipped | Delivered | Cancelled

    [Required]
    [MaxLength(50)]
    public string PaymentStatus { get; set; } = "Pending"; // Pending | Paid | Refunded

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
    public string? CarrierName { get; set; }

    [MaxLength(100)]
    public string? TrackingNumber { get; set; }

    [MaxLength(500)]
    public string? ShippingNote { get; set; }

    public DateTime? ConfirmedAt { get; set; }

    public DateTime? ShippedAt { get; set; }

    public DateTime? DeliveredAt { get; set; }

    public DateTime? CancelledAt { get; set; }

    [MaxLength(30)]
    public string? CancelledBy { get; set; } // Customer | Seller | Admin

    [MaxLength(500)]
    public string? CancellationReason { get; set; }

    public DateTime? PaidAt { get; set; }

    public DateTime? RefundedAt { get; set; }

    // Phase 4: Commission & COD Reconciliation
    [Column(TypeName = "decimal(18,2)")]
    public decimal CommissionAmount { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal NetSellerAmount { get; set; }

    [Required]
    [MaxLength(30)]
    public string ReconciliationStatus { get; set; } = "Unreconciled"; // Unreconciled | PendingReconciliation | Reconciled | Refunded

    public DateTime? ReconciledAt { get; set; }

    public int? ReconciledByUserId { get; set; }

    [MaxLength(500)]
    public string? ReconciliationNote { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    [ForeignKey(nameof(OrderId))]
    public DbOrder? Order { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(ReconciledByUserId))]
    public DbUser? ReconciledByUser { get; set; }

    public List<DbOrderItem> Items { get; set; } = new();
}
