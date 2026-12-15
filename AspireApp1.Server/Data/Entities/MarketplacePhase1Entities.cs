using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

[Table("SellerCategories")]
public class DbSellerCategory
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Slug { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;

    public int DisplayOrder { get; set; } = 0;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

[Table("UserVerificationCodes")]
public class DbUserVerificationCode
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    [MaxLength(20)]
    public string Channel { get; set; } = "Email"; // "Email" | "Phone"

    [Required]
    [MaxLength(200)]
    public string Target { get; set; } = string.Empty;

    [Required]
    [MaxLength(128)]
    public string CodeHash { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }

    public DateTime? VerifiedAt { get; set; }

    public int AttemptCount { get; set; } = 0;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }
}

[Table("SellerApplications")]
public class DbSellerApplication
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    [MaxLength(120)]
    public string ShopName { get; set; } = string.Empty;

    [Required]
    [MaxLength(140)]
    public string ShopSlug { get; set; } = string.Empty;

    [Required]
    [MaxLength(40)]
    public string BusinessType { get; set; } = "Individual"; // Individual | Studio | RegisteredBusiness

    [Required]
    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string ContactEmail { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string ContactPhone { get; set; } = string.Empty;

    [Required]
    [MaxLength(400)]
    public string PickupAddress { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string PrimaryCategory { get; set; } = "Apparel";

    [MaxLength(40)]
    public string? IdentityNumberMasked { get; set; }

    [MaxLength(128)]
    public string? IdentityNumberHash { get; set; }

    [MaxLength(500)]
    public string? PortfolioUrl { get; set; }

    [MaxLength(40)]
    public string? TaxCodeMasked { get; set; }

    [Required]
    [MaxLength(40)]
    public string Status { get; set; } = "Submitted"; // Submitted | PendingReview | NeedsMoreInfo | EnhancedReviewHold | Approved | Rejected

    [Required]
    [MaxLength(30)]
    public string VerificationStatus { get; set; } = "Unverified"; // Unverified | Partial | Verified

    public int RiskScore { get; set; } = 0;

    [Required]
    [MaxLength(20)]
    public string RiskLevel { get; set; } = "Medium"; // Low | Medium | High

    [Required]
    public string RiskFactorsJson { get; set; } = "[]";

    public bool AutoDecisionApplied { get; set; } = false;

    [MaxLength(1000)]
    public string? AdminNote { get; set; }

    [MaxLength(1000)]
    public string? RejectionReason { get; set; }

    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;

    public DateTime? ResubmittedAt { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public int? ReviewedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }

    [ForeignKey(nameof(ReviewedByUserId))]
    public DbUser? ReviewedByUser { get; set; }

    public List<DbSellerDocument> Documents { get; set; } = new();

    public List<DbSellerApplicationAudit> Audits { get; set; } = new();
}

[Table("SellerApplicationAudits")]
public class DbSellerApplicationAudit
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int ApplicationId { get; set; }

    [Required]
    [MaxLength(60)]
    public string Action { get; set; } = string.Empty;

    [MaxLength(40)]
    public string? PreviousStatus { get; set; }

    [Required]
    [MaxLength(40)]
    public string NewStatus { get; set; } = string.Empty;

    public int RiskScoreSnapshot { get; set; } = 0;

    [Required]
    [MaxLength(20)]
    public string RiskLevelSnapshot { get; set; } = "Medium";

    public int? ActorUserId { get; set; }

    [Required]
    [MaxLength(30)]
    public string ActorRole { get; set; } = "System"; // System | User | Admin

    [MaxLength(1000)]
    public string? Note { get; set; }

    public string DetailsJson { get; set; } = "{}";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(ApplicationId))]
    public DbSellerApplication? Application { get; set; }

    [ForeignKey(nameof(ActorUserId))]
    public DbUser? ActorUser { get; set; }
}

[Table("Sellers")]
public class DbSeller
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    public int ApplicationId { get; set; }

    [Required]
    [MaxLength(120)]
    public string ShopName { get; set; } = string.Empty;

    [Required]
    [MaxLength(140)]
    public string Slug { get; set; } = string.Empty;

    [Required]
    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [Required]
    [MaxLength(40)]
    public string BusinessType { get; set; } = "Individual";

    [Required]
    [MaxLength(200)]
    public string ContactEmail { get; set; } = string.Empty;

    [Required]
    [MaxLength(30)]
    public string ContactPhone { get; set; } = string.Empty;

    [Required]
    [MaxLength(400)]
    public string PickupAddress { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string PrimaryCategory { get; set; } = "Apparel";

    [MaxLength(1000)]
    public string? AvatarUrl { get; set; }

    [MaxLength(1000)]
    public string? BannerUrl { get; set; }

    [Required]
    [MaxLength(30)]
    public string Status { get; set; } = "Approved"; // Approved | Suspended | Banned

    public bool VerificationBadge { get; set; } = true;

    public DateTime ApprovedAt { get; set; } = DateTime.UtcNow;

    public int? ApprovedByUserId { get; set; }

    public DateTime? SuspendedAt { get; set; }

    [MaxLength(1000)]
    public string? SuspensionReason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }

    [ForeignKey(nameof(ApplicationId))]
    public DbSellerApplication? Application { get; set; }

    [ForeignKey(nameof(ApprovedByUserId))]
    public DbUser? ApprovedByUser { get; set; }

    public List<DbSellerDocument> Documents { get; set; } = new();

    public List<DbSellerViolation> Violations { get; set; } = new();
}

[Table("SellerDocuments")]
public class DbSellerDocument
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int ApplicationId { get; set; }

    public int? SellerId { get; set; }

    [Required]
    [MaxLength(50)]
    public string DocumentType { get; set; } = "GovernmentId";

    [Required]
    [MaxLength(150)]
    public string DocumentLabel { get; set; } = string.Empty;

    [MaxLength(60)]
    public string? ReferenceNumberMasked { get; set; }

    [MaxLength(128)]
    public string? DocumentHash { get; set; }

    [MaxLength(1000)]
    public string? DocumentUrl { get; set; }

    [Required]
    [MaxLength(30)]
    public string VerificationStatus { get; set; } = "Pending"; // Pending | Verified | Rejected

    public int? VerifiedByUserId { get; set; }

    public DateTime? VerifiedAt { get; set; }

    [MaxLength(500)]
    public string? Note { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(ApplicationId))]
    public DbSellerApplication? Application { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(VerifiedByUserId))]
    public DbUser? VerifiedByUser { get; set; }
}

[Table("SellerViolations")]
public class DbSellerViolation
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int SellerId { get; set; }

    [Required]
    [MaxLength(50)]
    public string ViolationType { get; set; } = "PolicyViolation";

    [Required]
    [MaxLength(20)]
    public string Severity { get; set; } = "Low"; // Low | Medium | High | Critical

    [Required]
    [MaxLength(2000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? EvidenceUrl { get; set; }

    [Required]
    [MaxLength(40)]
    public string ActionTaken { get; set; } = "Warning"; // Warning | Suspension | PermanentBan | Dismissed

    [Required]
    [MaxLength(30)]
    public string AppealStatus { get; set; } = "None"; // None | Pending | Approved | Rejected

    [MaxLength(1000)]
    public string? AppealNote { get; set; }

    public int? RecordedByUserId { get; set; }

    public int? ProductId { get; set; }

    public int? ReportId { get; set; }

    public DateTime? AppealSubmittedAt { get; set; }

    [MaxLength(1000)]
    public string? AppealResolutionNote { get; set; }

    public int? AppealReviewedByUserId { get; set; }

    public DateTime? AppealReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? ResolvedAt { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(RecordedByUserId))]
    public DbUser? RecordedByUser { get; set; }

    [ForeignKey(nameof(ProductId))]
    public DbProduct? Product { get; set; }

    [ForeignKey(nameof(AppealReviewedByUserId))]
    public DbUser? AppealReviewedByUser { get; set; }
}
