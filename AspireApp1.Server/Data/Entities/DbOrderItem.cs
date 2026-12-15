using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Entity lưu trữ snapshot chi tiết sản phẩm tại thời điểm đặt hàng.
/// </summary>
[Table("OrderItems")]
public class DbOrderItem
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int OrderId { get; set; }

    public int? SellerOrderId { get; set; }

    public int? ProductId { get; set; }

    public int? SellerId { get; set; }

    [Required]
    [MaxLength(150)]
    public string SellerNameSnapshot { get; set; } = "PokémonLife Official Store";

    [Required]
    [MaxLength(20)]
    public string ProductSourceSnapshot { get; set; } = "Official";

    [MaxLength(100)]
    public string? VariantSnapshot { get; set; }

    [Required]
    [MaxLength(200)]
    public string ProductName { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? ProductImage { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal UnitPrice { get; set; }

    [Required]
    public int Quantity { get; set; }

    [MaxLength(50)]
    public string? SelectedSize { get; set; }

    [Required]
    [Column(TypeName = "decimal(18,2)")]
    public decimal LineTotal { get; set; }

    [MaxLength(100)]
    public string? CategorySnapshot { get; set; }

    [Column(TypeName = "decimal(5,2)")]
    public decimal CommissionRateSnapshot { get; set; }

    // Immutable Custom Printed Card snapshot captured at checkout
    public int? CustomCardId { get; set; }

    [MaxLength(80)]
    public string? CustomFinish { get; set; }

    public string? CustomDesignSnapshotJson { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal CommissionAmount { get; set; }

    // Navigation properties
    [ForeignKey(nameof(OrderId))]
    public DbOrder? Order { get; set; }

    [ForeignKey(nameof(SellerOrderId))]
    public DbSellerOrder? SellerOrder { get; set; }

    [ForeignKey(nameof(ProductId))]
    public DbProduct? Product { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }
}
