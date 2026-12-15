using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class CreateReviewRequest
{
    [Required]
    public int OrderId { get; set; }

    [Required]
    public int SellerOrderId { get; set; }

    [Required]
    public int ProductId { get; set; }

    [Range(1, 5, ErrorMessage = "Rating must be between 1 and 5.")]
    public int Rating { get; set; }

    [MaxLength(150)]
    public string? Title { get; set; }

    [Required(ErrorMessage = "Comment is required (min 5 characters).")]
    [StringLength(2000, MinimumLength = 5)]
    public string Comment { get; set; } = string.Empty;
}

public class SellerReplyReviewRequest
{
    [Required(ErrorMessage = "Reply is required (min 3 characters).")]
    [StringLength(1500, MinimumLength = 3)]
    public string Reply { get; set; } = string.Empty;
}

public class SellerReviewDto
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int SellerOrderId { get; set; }
    public int ProductId { get; set; }
    public string? ProductName { get; set; }
    public int? SellerId { get; set; }
    public string? SellerShopName { get; set; }
    public int UserId { get; set; }
    public string ReviewerUsername { get; set; } = string.Empty;
    public int Rating { get; set; }
    public string? Title { get; set; }
    public string Comment { get; set; } = string.Empty;
    public string? SellerReply { get; set; }
    public DateTime? SellerRepliedAt { get; set; }
    public DateTime CreatedAt { get; set; }

    public static SellerReviewDto FromEntity(DbSellerReview r) => new()
    {
        Id = r.Id,
        OrderId = r.OrderId,
        SellerOrderId = r.SellerOrderId,
        ProductId = r.ProductId,
        ProductName = r.Product?.Name,
        SellerId = r.SellerId,
        SellerShopName = r.Seller?.ShopName,
        UserId = r.UserId,
        ReviewerUsername = r.User?.Username ?? $"User #{r.UserId}",
        Rating = r.Rating,
        Title = r.Title,
        Comment = r.Comment,
        SellerReply = r.SellerReply,
        SellerRepliedAt = r.SellerRepliedAt,
        CreatedAt = r.CreatedAt
    };
}

public class CreateProductReportRequest
{
    [Required(ErrorMessage = "ReasonCategory is required.")]
    [MaxLength(50)]
    public string ReasonCategory { get; set; } = "Other";

    [Required(ErrorMessage = "Details are required (min 10 characters).")]
    [StringLength(2000, MinimumLength = 10)]
    public string Details { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? EvidenceUrl { get; set; }
}

public class ProductReportDto
{
    public int Id { get; set; }
    public string ReportCode { get; set; } = string.Empty;
    public int ProductId { get; set; }
    public string? ProductName { get; set; }
    public string? ProductApprovalStatus { get; set; }
    public int? SellerId { get; set; }
    public string? SellerShopName { get; set; }
    public string? SellerStatus { get; set; }
    public int ReporterUserId { get; set; }
    public string? ReporterUsername { get; set; }
    public string ReasonCategory { get; set; } = string.Empty;
    public string Severity { get; set; } = string.Empty;
    public string Details { get; set; } = string.Empty;
    public string? EvidenceUrl { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? ResolutionNote { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; }

    public static ProductReportDto FromEntity(DbProductReport r) => new()
    {
        Id = r.Id,
        ReportCode = r.ReportCode,
        ProductId = r.ProductId,
        ProductName = r.Product?.Name,
        ProductApprovalStatus = r.Product?.ApprovalStatus,
        SellerId = r.SellerId,
        SellerShopName = r.Seller?.ShopName,
        SellerStatus = r.Seller?.Status,
        ReporterUserId = r.ReporterUserId,
        ReporterUsername = r.ReporterUser?.Username,
        ReasonCategory = r.ReasonCategory,
        Severity = r.Severity,
        Details = r.Details,
        EvidenceUrl = r.EvidenceUrl,
        Status = r.Status,
        ResolutionNote = r.ResolutionNote,
        ReviewedAt = r.ReviewedAt,
        CreatedAt = r.CreatedAt
    };
}

public class AdminReviewReportRequest
{
    [Required]
    public string Action { get; set; } = string.Empty; // Investigate | Dismiss | SuspendProduct | SuspendProductAndSeller

    [Required(ErrorMessage = "ResolutionNote is required (min 5 characters).")]
    [StringLength(1000, MinimumLength = 5)]
    public string ResolutionNote { get; set; } = string.Empty;

    public bool SuspendProductImmediately { get; set; } = false;
}

public class AdminCreateViolationRequest
{
    [Required]
    public int SellerId { get; set; }

    public int? ProductId { get; set; }

    [Required]
    [MaxLength(50)]
    public string ViolationType { get; set; } = "PolicyViolation";

    [Required]
    public string Severity { get; set; } = "Medium"; // Low | Medium | High | Critical

    [Required]
    [StringLength(2000, MinimumLength = 10)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? EvidenceUrl { get; set; }

    [Required]
    public string ActionTaken { get; set; } = "Warning"; // Warning | Suspension | PermanentBan
}

public class SellerAppealViolationRequest
{
    [Required(ErrorMessage = "AppealNote is required (min 10 characters).")]
    [StringLength(1000, MinimumLength = 10)]
    public string AppealNote { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? EvidenceUrl { get; set; }
}

public class AdminReviewAppealRequest
{
    [Required]
    public string Decision { get; set; } = string.Empty; // Approve | Reject

    [Required(ErrorMessage = "ResolutionNote is required (min 5 characters).")]
    [StringLength(1000, MinimumLength = 5)]
    public string ResolutionNote { get; set; } = string.Empty;
}

public class SellerViolationDto
{
    public int Id { get; set; }
    public int SellerId { get; set; }
    public string? SellerShopName { get; set; }
    public string? SellerStatus { get; set; }
    public int? ProductId { get; set; }
    public string? ProductName { get; set; }
    public int? ReportId { get; set; }
    public string ViolationType { get; set; } = string.Empty;
    public string Severity { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? EvidenceUrl { get; set; }
    public string ActionTaken { get; set; } = string.Empty;
    public string AppealStatus { get; set; } = string.Empty;
    public string? AppealNote { get; set; }
    public DateTime? AppealSubmittedAt { get; set; }
    public string? AppealResolutionNote { get; set; }
    public DateTime? AppealReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }

    public static SellerViolationDto FromEntity(DbSellerViolation v) => new()
    {
        Id = v.Id,
        SellerId = v.SellerId,
        SellerShopName = v.Seller?.ShopName,
        SellerStatus = v.Seller?.Status,
        ProductId = v.ProductId,
        ProductName = v.Product?.Name,
        ReportId = v.ReportId,
        ViolationType = v.ViolationType,
        Severity = v.Severity,
        Description = v.Description,
        EvidenceUrl = v.EvidenceUrl,
        ActionTaken = v.ActionTaken,
        AppealStatus = v.AppealStatus,
        AppealNote = v.AppealNote,
        AppealSubmittedAt = v.AppealSubmittedAt,
        AppealResolutionNote = v.AppealResolutionNote,
        AppealReviewedAt = v.AppealReviewedAt,
        CreatedAt = v.CreatedAt,
        ResolvedAt = v.ResolvedAt
    };
}
