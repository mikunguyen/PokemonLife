using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class SellerCategoryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DisplayOrder { get; set; }
}

public class VerificationStatusDto
{
    public string Email { get; set; } = string.Empty;
    public bool EmailVerified { get; set; }
    public DateTime? EmailVerifiedAt { get; set; }
    public string? PhoneNumber { get; set; }
    public bool PhoneVerified { get; set; }
    public DateTime? PhoneVerifiedAt { get; set; }
    public DateTime AccountCreatedAt { get; set; }
}

public class RequestVerificationCodeRequest
{
    [Required]
    public string Channel { get; set; } = "Email"; // Email | Phone

    [Required]
    [MaxLength(200)]
    public string Target { get; set; } = string.Empty;
}

public class RequestVerificationCodeResponse
{
    public string Message { get; set; } = string.Empty;
    public string Channel { get; set; } = string.Empty;
    public string TargetMasked { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public string? DevPreviewCode { get; set; }
}

public class ConfirmVerificationCodeRequest
{
    [Required]
    public string Channel { get; set; } = "Email"; // Email | Phone

    [Required]
    [MaxLength(200)]
    public string Target { get; set; } = string.Empty;

    [Required]
    [StringLength(12, MinimumLength = 4)]
    public string Code { get; set; } = string.Empty;
}

public class RiskFactorDto
{
    public string Code { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public int ScoreImpact { get; set; }
    public string Severity { get; set; } = "Info"; // Info | Warning | High
    public string Detail { get; set; } = string.Empty;
}

public class SubmitSellerDocumentInput
{
    [Required]
    [MaxLength(50)]
    public string DocumentType { get; set; } = "GovernmentId";

    [Required]
    [MaxLength(150)]
    public string DocumentLabel { get; set; } = string.Empty;

    [MaxLength(60)]
    public string? ReferenceNumber { get; set; }

    [MaxLength(1000)]
    public string? DocumentUrl { get; set; }
}

public class SubmitSellerApplicationRequest
{
    [Required]
    [StringLength(120, MinimumLength = 3)]
    public string ShopName { get; set; } = string.Empty;

    [Required]
    [MaxLength(40)]
    public string BusinessType { get; set; } = "Individual"; // Individual | Studio | RegisteredBusiness

    [Required]
    [StringLength(2000, MinimumLength = 20)]
    public string Description { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string ContactEmail { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string ContactPhone { get; set; } = string.Empty;

    [Required]
    [StringLength(400, MinimumLength = 10)]
    public string PickupAddress { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string PrimaryCategory { get; set; } = "Apparel";

    [MaxLength(50)]
    public string? IdentityNumber { get; set; }

    [MaxLength(500)]
    public string? PortfolioUrl { get; set; }

    [MaxLength(40)]
    public string? TaxCode { get; set; }

    public List<SubmitSellerDocumentInput> Documents { get; set; } = new();
}

public class SellerDocumentDto
{
    public int Id { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string DocumentLabel { get; set; } = string.Empty;
    public string? ReferenceNumberMasked { get; set; }
    public string? DocumentUrl { get; set; }
    public string VerificationStatus { get; set; } = string.Empty;
    public DateTime? VerifiedAt { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }

    public static SellerDocumentDto FromEntity(DbSellerDocument d) => new()
    {
        Id = d.Id,
        DocumentType = d.DocumentType,
        DocumentLabel = d.DocumentLabel,
        ReferenceNumberMasked = d.ReferenceNumberMasked,
        DocumentUrl = d.DocumentUrl,
        VerificationStatus = d.VerificationStatus,
        VerifiedAt = d.VerifiedAt,
        Note = d.Note,
        CreatedAt = d.CreatedAt
    };
}

public class SellerApplicationAuditDto
{
    public int Id { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? PreviousStatus { get; set; }
    public string NewStatus { get; set; } = string.Empty;
    public int RiskScoreSnapshot { get; set; }
    public string RiskLevelSnapshot { get; set; } = string.Empty;
    public int? ActorUserId { get; set; }
    public string? ActorUsername { get; set; }
    public string ActorRole { get; set; } = string.Empty;
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }

    public static SellerApplicationAuditDto FromEntity(DbSellerApplicationAudit a) => new()
    {
        Id = a.Id,
        Action = a.Action,
        PreviousStatus = a.PreviousStatus,
        NewStatus = a.NewStatus,
        RiskScoreSnapshot = a.RiskScoreSnapshot,
        RiskLevelSnapshot = a.RiskLevelSnapshot,
        ActorUserId = a.ActorUserId,
        ActorUsername = a.ActorUser?.Username,
        ActorRole = a.ActorRole,
        Note = a.Note,
        CreatedAt = a.CreatedAt
    };
}

public class SellerApplicationDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string? ApplicantUsername { get; set; }
    public string? ApplicantEmail { get; set; }
    public bool ApplicantEmailVerified { get; set; }
    public bool ApplicantPhoneVerified { get; set; }
    public string ShopName { get; set; } = string.Empty;
    public string ShopSlug { get; set; } = string.Empty;
    public string BusinessType { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string ContactEmail { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string PickupAddress { get; set; } = string.Empty;
    public string PrimaryCategory { get; set; } = string.Empty;
    public string? IdentityNumberMasked { get; set; }
    public string? PortfolioUrl { get; set; }
    public string? TaxCodeMasked { get; set; }
    public string Status { get; set; } = string.Empty;
    public string VerificationStatus { get; set; } = string.Empty;
    public int RiskScore { get; set; }
    public string RiskLevel { get; set; } = string.Empty;
    public List<RiskFactorDto> RiskFactors { get; set; } = new();
    public bool AutoDecisionApplied { get; set; }
    public string? AdminNote { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime SubmittedAt { get; set; }
    public DateTime? ResubmittedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<SellerDocumentDto> Documents { get; set; } = new();
    public List<SellerApplicationAuditDto> Audits { get; set; } = new();
}

public class AdminReviewApplicationRequest
{
    [Required]
    public string Decision { get; set; } = string.Empty; // Approve | Reject | RequestMoreInfo

    [MaxLength(1000)]
    public string? Note { get; set; }

    [MaxLength(1000)]
    public string? RejectionReason { get; set; }
}

public class SellerProfileDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int ApplicationId { get; set; }
    public string ShopName { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string BusinessType { get; set; } = string.Empty;
    public string ContactEmail { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string PickupAddress { get; set; } = string.Empty;
    public string PrimaryCategory { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public string? BannerUrl { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool VerificationBadge { get; set; }
    public DateTime ApprovedAt { get; set; }
    public DateTime? SuspendedAt { get; set; }
    public string? SuspensionReason { get; set; }
    public int ViolationCount { get; set; }

    public static SellerProfileDto FromEntity(DbSeller s, int violationCount = 0) => new()
    {
        Id = s.Id,
        UserId = s.UserId,
        ApplicationId = s.ApplicationId,
        ShopName = s.ShopName,
        Slug = s.Slug,
        Description = s.Description,
        BusinessType = s.BusinessType,
        ContactEmail = s.ContactEmail,
        ContactPhone = s.ContactPhone,
        PickupAddress = s.PickupAddress,
        PrimaryCategory = s.PrimaryCategory,
        AvatarUrl = s.AvatarUrl,
        BannerUrl = s.BannerUrl,
        Status = s.Status,
        VerificationBadge = s.VerificationBadge,
        ApprovedAt = s.ApprovedAt,
        SuspendedAt = s.SuspendedAt,
        SuspensionReason = s.SuspensionReason,
        ViolationCount = violationCount
    };
}

public class UpdateSellerProfileRequest
{
    [StringLength(120, MinimumLength = 3)]
    public string? ShopName { get; set; }

    [StringLength(2000, MinimumLength = 20)]
    public string? Description { get; set; }

    [MaxLength(400)]
    public string? PickupAddress { get; set; }

    [MaxLength(100)]
    public string? PrimaryCategory { get; set; }

    [MaxLength(1000)]
    public string? AvatarUrl { get; set; }

    [MaxLength(1000)]
    public string? BannerUrl { get; set; }
}

public class PublicSellerStorefrontDto
{
    public int Id { get; set; }
    public string ShopName { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string BusinessType { get; set; } = string.Empty;
    public string PrimaryCategory { get; set; } = string.Empty;
    public string? AvatarUrl { get; set; }
    public string? BannerUrl { get; set; }
    public bool VerificationBadge { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime ApprovedAt { get; set; }
    public int ActiveProductCount { get; set; }
}

public class AdminUpdateSellerStatusRequest
{
    [Required]
    public string Status { get; set; } = string.Empty; // Approved | Suspended | Banned

    [MaxLength(1000)]
    public string? Reason { get; set; }
}

public class RiskScoringConfigDto
{
    public bool AutoApproveLowRisk { get; set; }
    public int LowRiskMaxScore { get; set; }
    public int MediumRiskMaxScore { get; set; }
    public int MinimumAccountAgeHoursForAutoApprove { get; set; }
}
