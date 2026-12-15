using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Đánh giá của khách hàng sau khi đơn hàng được giao (Delivered) đối với sản phẩm / Seller.
/// </summary>
[Table("SellerReviews")]
public class DbSellerReview
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int OrderId { get; set; }

    [Required]
    public int SellerOrderId { get; set; }

    [Required]
    public int ProductId { get; set; }

    public int? SellerId { get; set; }

    [Required]
    public int UserId { get; set; }

    [Range(1, 5)]
    public int Rating { get; set; } = 5;

    [MaxLength(150)]
    public string? Title { get; set; }

    [Required]
    [MaxLength(2000)]
    public string Comment { get; set; } = string.Empty;

    [MaxLength(1500)]
    public string? SellerReply { get; set; }

    public DateTime? SellerRepliedAt { get; set; }

    public bool IsVisible { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(OrderId))]
    public DbOrder? Order { get; set; }

    [ForeignKey(nameof(SellerOrderId))]
    public DbSellerOrder? SellerOrder { get; set; }

    [ForeignKey(nameof(ProductId))]
    public DbProduct? Product { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }
}

/// <summary>
/// Báo cáo vi phạm sản phẩm từ người dùng (hàng giả, bản quyền, lừa đảo, mô tả sai...).
/// </summary>
[Table("ProductReports")]
public class DbProductReport
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(60)]
    public string ReportCode { get; set; } = string.Empty;

    [Required]
    public int ProductId { get; set; }

    public int? SellerId { get; set; }

    [Required]
    public int ReporterUserId { get; set; }

    [Required]
    [MaxLength(50)]
    public string ReasonCategory { get; set; } = "Other";
    // Counterfeit | IPViolation | Fraud | MisleadingDescription | SafetyHazard | InappropriateContent | Other

    [Required]
    [MaxLength(20)]
    public string Severity { get; set; } = "Medium"; // Low | Medium | High | Critical

    [Required]
    [MaxLength(2000)]
    public string Details { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? EvidenceUrl { get; set; }

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Open"; // Open | UnderInvestigation | ResolvedActionTaken | Dismissed

    [MaxLength(1000)]
    public string? ResolutionNote { get; set; }

    public int? ReviewedByUserId { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(ProductId))]
    public DbProduct? Product { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(ReporterUserId))]
    public DbUser? ReporterUser { get; set; }

    [ForeignKey(nameof(ReviewedByUserId))]
    public DbUser? ReviewedByUser { get; set; }
}
