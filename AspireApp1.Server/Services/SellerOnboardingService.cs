using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AspireApp1.Server.Services;

public class RiskAssessmentResult
{
    public int Score { get; set; }
    public string Level { get; set; } = "Medium"; // Low | Medium | High
    public string VerificationStatus { get; set; } = "Unverified"; // Unverified | Partial | Verified
    public bool MandatoryRequirementsSatisfied { get; set; }
    public bool EligibleForAutoApprove { get; set; }
    public List<RiskFactorDto> Factors { get; set; } = new();
}

public class SellerOnboardingService
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    private readonly IConfiguration _config;
    private readonly IHostEnvironment _env;
    private readonly ILogger<SellerOnboardingService> _logger;

    public SellerOnboardingService(
        IConfiguration config,
        IHostEnvironment env,
        ILogger<SellerOnboardingService> logger)
    {
        _config = config;
        _env = env;
        _logger = logger;
    }

    public RiskScoringConfigDto GetRiskConfigSummary()
    {
        var sec = _config.GetSection("MarketplaceSettings:RiskScoring");
        return new RiskScoringConfigDto
        {
            AutoApproveLowRisk = sec.GetValue("AutoApproveLowRisk", true),
            LowRiskMaxScore = sec.GetValue("LowRiskMaxScore", 25),
            MediumRiskMaxScore = sec.GetValue("MediumRiskMaxScore", 59),
            MinimumAccountAgeHoursForAutoApprove = sec.GetValue("MinimumAccountAgeHoursForAutoApprove", 24)
        };
    }

    public async Task<(bool Ok, string Message, RequestVerificationCodeResponse? Response)> RequestVerificationCodeAsync(
        PokemonDbContext db,
        int userId,
        string channel,
        string target)
    {
        var cleanChannel = NormalizeChannel(channel);
        if (cleanChannel == null)
        {
            return (false, "Channel must be 'Email' or 'Phone'.", null);
        }

        var cleanTarget = target?.Trim() ?? string.Empty;
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
        {
            return (false, "User account not found.", null);
        }

        if (cleanChannel == "Email")
        {
            cleanTarget = cleanTarget.ToLowerInvariant();
            if (!Regex.IsMatch(cleanTarget, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            {
                return (false, "Invalid email address format.", null);
            }

            // Phải khớp email tài khoản hoặc không trùng với tài khoản khác
            var emailOwnedByOther = await db.Users.AnyAsync(u => u.Id != userId && u.Email.ToLower() == cleanTarget);
            if (emailOwnedByOther)
            {
                return (false, "This email address is already registered by another account.", null);
            }
        }
        else
        {
            cleanTarget = NormalizePhone(cleanTarget);
            if (cleanTarget.Length < 8 || cleanTarget.Length > 20 || !Regex.IsMatch(cleanTarget, @"^\+?[0-9]{8,20}$"))
            {
                return (false, "Invalid phone number format (8-20 digits, optional leading '+').", null);
            }

            var phoneOwnedByOther = await db.Users.AnyAsync(u => u.Id != userId && u.PhoneVerified && u.PhoneNumber == cleanTarget);
            if (phoneOwnedByOther)
            {
                return (false, "This phone number is already verified on another account.", null);
            }
        }

        var expiryMinutes = Math.Clamp(_config.GetValue("MarketplaceSettings:Verification:OtpExpiryMinutes", 15), 3, 60);
        var exposeDevOtp = _env.IsDevelopment() && _config.GetValue("MarketplaceSettings:Verification:ExposeOtpInDevResponse", true);

        // Vô hiệu hóa mã cũ chưa sử dụng trên cùng channel
        var staleCodes = await db.UserVerificationCodes
            .Where(c => c.UserId == userId && c.Channel == cleanChannel && c.VerifiedAt == null)
            .ToListAsync();
        if (staleCodes.Count > 0)
        {
            db.UserVerificationCodes.RemoveRange(staleCodes);
        }

        var otp = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var codeHash = ComputeVerificationHash(userId, cleanChannel, cleanTarget, otp);
        var now = DateTime.UtcNow;

        var record = new DbUserVerificationCode
        {
            UserId = userId,
            Channel = cleanChannel,
            Target = cleanTarget,
            CodeHash = codeHash,
            ExpiresAt = now.AddMinutes(expiryMinutes),
            AttemptCount = 0,
            CreatedAt = now
        };

        await db.UserVerificationCodes.AddAsync(record);
        await db.SaveChangesAsync();

        var masked = MaskTarget(cleanChannel, cleanTarget);
        if (exposeDevOtp)
        {
            _logger.LogInformation("[DEV VERIFICATION] User #{UserId} {Channel} ({TargetMasked}) verification OTP: {Otp}", userId, cleanChannel, masked, otp);
        }
        else
        {
            _logger.LogInformation("Verification OTP issued for User #{UserId} on {Channel} ({TargetMasked}).", userId, cleanChannel, masked);
        }

        return (true, $"Verification code generated for {cleanChannel}.", new RequestVerificationCodeResponse
        {
            Message = $"Verification code prepared for {masked}. Valid for {expiryMinutes} minutes.",
            Channel = cleanChannel,
            TargetMasked = masked,
            ExpiresAt = record.ExpiresAt,
            DevPreviewCode = exposeDevOtp ? otp : null
        });
    }

    public async Task<(bool Ok, string Message, VerificationStatusDto? Status)> ConfirmVerificationCodeAsync(
        PokemonDbContext db,
        int userId,
        string channel,
        string target,
        string code)
    {
        var cleanChannel = NormalizeChannel(channel);
        if (cleanChannel == null)
        {
            return (false, "Channel must be 'Email' or 'Phone'.", null);
        }

        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
        {
            return (false, "User account not found.", null);
        }

        var cleanTarget = cleanChannel == "Email"
            ? target.Trim().ToLowerInvariant()
            : NormalizePhone(target);

        var maxAttempts = Math.Clamp(_config.GetValue("MarketplaceSettings:Verification:MaxVerifyAttempts", 5), 1, 10);
        var record = await db.UserVerificationCodes
            .Where(c => c.UserId == userId && c.Channel == cleanChannel && c.Target == cleanTarget && c.VerifiedAt == null)
            .OrderByDescending(c => c.Id)
            .FirstOrDefaultAsync();

        if (record == null)
        {
            return (false, "No pending verification code found for this target. Please request a new code.", null);
        }

        var now = DateTime.UtcNow;
        if (record.ExpiresAt < now)
        {
            return (false, "Verification code has expired. Please request a new code.", null);
        }

        if (record.AttemptCount >= maxAttempts)
        {
            return (false, "Maximum verification attempts exceeded. Please request a new code.", null);
        }

        var expectedHashBytes = Encoding.UTF8.GetBytes(record.CodeHash);
        var actualHashBytes = Encoding.UTF8.GetBytes(ComputeVerificationHash(userId, cleanChannel, cleanTarget, code.Trim()));
        var matches = expectedHashBytes.Length == actualHashBytes.Length &&
                      CryptographicOperations.FixedTimeEquals(expectedHashBytes, actualHashBytes);

        if (!matches)
        {
            record.AttemptCount += 1;
            await db.SaveChangesAsync();
            return (false, $"Invalid verification code ({maxAttempts - record.AttemptCount} attempts remaining).", null);
        }

        record.VerifiedAt = now;

        if (cleanChannel == "Email")
        {
            var emailOwnedByOther = await db.Users.AnyAsync(u => u.Id != userId && u.Email.ToLower() == cleanTarget);
            if (emailOwnedByOther)
            {
                return (false, "Email address is already claimed by another user.", null);
            }

            user.Email = cleanTarget;
            user.EmailVerified = true;
            user.EmailVerifiedAt = now;
        }
        else
        {
            var phoneOwnedByOther = await db.Users.AnyAsync(u => u.Id != userId && u.PhoneVerified && u.PhoneNumber == cleanTarget);
            if (phoneOwnedByOther)
            {
                return (false, "Phone number is already claimed by another user.", null);
            }

            user.PhoneNumber = cleanTarget;
            user.PhoneVerified = true;
            user.PhoneVerifiedAt = now;
        }

        await db.SaveChangesAsync();

        return (true, $"{cleanChannel} verified successfully.", new VerificationStatusDto
        {
            Email = user.Email,
            EmailVerified = user.EmailVerified,
            EmailVerifiedAt = user.EmailVerifiedAt,
            PhoneNumber = user.PhoneNumber,
            PhoneVerified = user.PhoneVerified,
            PhoneVerifiedAt = user.PhoneVerifiedAt,
            AccountCreatedAt = user.CreatedAt
        });
    }

    public async Task<RiskAssessmentResult> EvaluateApplicationRiskAsync(
        PokemonDbContext db,
        DbUser user,
        string shopName,
        string shopSlug,
        string description,
        string contactEmail,
        string normalizedPhone,
        string primaryCategory,
        string? identityNumberHash,
        bool hasIdentityDocument,
        int? excludeApplicationId = null)
    {
        var sec = _config.GetSection("MarketplaceSettings:RiskScoring");
        bool autoApproveEnabled = sec.GetValue("AutoApproveLowRisk", true);
        int lowMax = sec.GetValue("LowRiskMaxScore", 25);
        int medMax = sec.GetValue("MediumRiskMaxScore", 59);
        int minAgeHours = sec.GetValue("MinimumAccountAgeHoursForAutoApprove", 24);

        int wUnverifiedEmail = sec.GetValue("WeightUnverifiedEmail", 35);
        int wUnverifiedPhone = sec.GetValue("WeightUnverifiedPhone", 35);
        int wNewAccount = sec.GetValue("WeightNewAccountScore", 15);
        int wMissingDoc = sec.GetValue("WeightMissingIdentityDoc", 30);
        int wDupShop = sec.GetValue("WeightDuplicateShopName", 45);
        int wDupPhone = sec.GetValue("WeightDuplicateContactPhone", 40);
        int wDupDoc = sec.GetValue("WeightDuplicateIdentityDoc", 60);
        int wKeyword = sec.GetValue("WeightSuspiciousKeyword", 35);
        int wHighRiskCat = sec.GetValue("WeightHighRiskCategory", 10);
        int wPriorRejected = sec.GetValue("WeightPriorRejectedApplication", 30);

        var highRiskCats = sec.GetSection("HighRiskCategories").Get<string[]>() ?? Array.Empty<string>();
        var suspiciousKeywords = sec.GetSection("SuspiciousKeywords").Get<string[]>() ?? Array.Empty<string>();

        int score = 0;
        var factors = new List<RiskFactorDto>();

        // 1. Email & Phone verification status
        bool emailMatchesVerified = user.EmailVerified &&
            string.Equals(user.Email.Trim(), contactEmail.Trim(), StringComparison.OrdinalIgnoreCase);
        bool phoneMatchesVerified = user.PhoneVerified &&
            !string.IsNullOrWhiteSpace(user.PhoneNumber) &&
            string.Equals(NormalizePhone(user.PhoneNumber), normalizedPhone, StringComparison.Ordinal);

        if (!emailMatchesVerified)
        {
            score += wUnverifiedEmail;
            factors.Add(new RiskFactorDto
            {
                Code = "EMAIL_UNVERIFIED",
                Label = "Email not verified or differs from verified account email",
                ScoreImpact = wUnverifiedEmail,
                Severity = "Warning",
                Detail = user.EmailVerified ? "Contact email differs from verified account email." : "Account email has not completed OTP verification."
            });
        }
        else
        {
            factors.Add(new RiskFactorDto
            {
                Code = "EMAIL_VERIFIED",
                Label = "Account email verified",
                ScoreImpact = 0,
                Severity = "Info",
                Detail = "Contact email matches verified user account email."
            });
        }

        if (!phoneMatchesVerified)
        {
            score += wUnverifiedPhone;
            factors.Add(new RiskFactorDto
            {
                Code = "PHONE_UNVERIFIED",
                Label = "Phone number not verified or differs from verified phone",
                ScoreImpact = wUnverifiedPhone,
                Severity = "Warning",
                Detail = user.PhoneVerified ? "Contact phone differs from verified account phone." : "Account phone has not completed OTP verification."
            });
        }
        else
        {
            factors.Add(new RiskFactorDto
            {
                Code = "PHONE_VERIFIED",
                Label = "Account phone verified",
                ScoreImpact = 0,
                Severity = "Info",
                Detail = "Contact phone matches verified user phone."
            });
        }

        string verificationStatus = (emailMatchesVerified, phoneMatchesVerified) switch
        {
            (true, true) => "Verified",
            (true, false) or (false, true) => "Partial",
            _ => "Unverified"
        };

        // 2. Account age check
        double accountAgeHours = (DateTime.UtcNow - user.CreatedAt).TotalHours;
        bool accountOldEnough = accountAgeHours >= minAgeHours;
        if (!accountOldEnough)
        {
            score += wNewAccount;
            factors.Add(new RiskFactorDto
            {
                Code = "NEW_ACCOUNT",
                Label = $"Account age below {minAgeHours}h threshold ({accountAgeHours:F1}h)",
                ScoreImpact = wNewAccount,
                Severity = "Warning",
                Detail = "Newly registered accounts require manual review before storefront activation."
            });
        }

        // 3. Identity document check
        if (!hasIdentityDocument || string.IsNullOrWhiteSpace(identityNumberHash))
        {
            score += wMissingDoc;
            factors.Add(new RiskFactorDto
            {
                Code = "MISSING_IDENTITY_DOC",
                Label = "Identity document reference missing",
                ScoreImpact = wMissingDoc,
                Severity = "Warning",
                Detail = "Seller did not supply a verifiable identity document reference."
            });
        }

        // 4. Duplicate & conflict checks across existing Sellers & Applications
        var lowerShopName = shopName.Trim().ToLowerInvariant();
        bool dupShopInSellers = await db.Sellers.AnyAsync(s =>
            s.UserId != user.Id && (s.Slug == shopSlug || s.ShopName.ToLower() == lowerShopName));
        bool dupShopInApps = await db.SellerApplications.AnyAsync(a =>
            a.UserId != user.Id &&
            (excludeApplicationId == null || a.Id != excludeApplicationId.Value) &&
            a.Status != "Rejected" &&
            (a.ShopSlug == shopSlug || a.ShopName.ToLower() == lowerShopName));

        if (dupShopInSellers || dupShopInApps)
        {
            score += wDupShop;
            factors.Add(new RiskFactorDto
            {
                Code = "DUPLICATE_SHOP_NAME",
                Label = "Shop name or slug collides with another merchant/application",
                ScoreImpact = wDupShop,
                Severity = "High",
                Detail = "A similar shop identity already exists on the marketplace."
            });
        }

        bool dupPhoneOtherUser = await db.SellerApplications.AnyAsync(a =>
            a.UserId != user.Id &&
            (excludeApplicationId == null || a.Id != excludeApplicationId.Value) &&
            a.Status != "Rejected" &&
            a.ContactPhone == normalizedPhone)
            || await db.Sellers.AnyAsync(s => s.UserId != user.Id && s.ContactPhone == normalizedPhone);

        if (dupPhoneOtherUser)
        {
            score += wDupPhone;
            factors.Add(new RiskFactorDto
            {
                Code = "DUPLICATE_PHONE",
                Label = "Contact phone used by another Seller or application",
                ScoreImpact = wDupPhone,
                Severity = "High",
                Detail = "Cross-account phone reuse increases impersonation/ban-evasion risk."
            });
        }

        bool dupDocOtherUser = false;
        if (!string.IsNullOrWhiteSpace(identityNumberHash))
        {
            dupDocOtherUser = await db.SellerApplications.AnyAsync(a =>
                a.UserId != user.Id &&
                (excludeApplicationId == null || a.Id != excludeApplicationId.Value) &&
                a.IdentityNumberHash == identityNumberHash);

            if (!dupDocOtherUser)
            {
                dupDocOtherUser = await db.SellerDocuments.AnyAsync(d =>
                    d.DocumentHash == identityNumberHash &&
                    d.Application != null &&
                    d.Application.UserId != user.Id);
            }

            if (dupDocOtherUser)
            {
                score += wDupDoc;
                factors.Add(new RiskFactorDto
                {
                    Code = "DUPLICATE_IDENTITY_DOC",
                    Label = "Identity document hash already associated with another account",
                    ScoreImpact = wDupDoc,
                    Severity = "High",
                    Detail = "Hold required for enhanced manual identity verification."
                });
            }
        }

        // 5. Suspicious keyword scan (deterministic lexical scan)
        var combinedText = $"{shopName} {description}".ToLowerInvariant();
        var matchedKeywords = suspiciousKeywords
            .Where(kw => !string.IsNullOrWhiteSpace(kw) && combinedText.Contains(kw.Trim().ToLowerInvariant()))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (matchedKeywords.Count > 0)
        {
            score += wKeyword;
            factors.Add(new RiskFactorDto
            {
                Code = "SUSPICIOUS_KEYWORDS",
                Label = $"Suspicious keyword match ({string.Join(", ", matchedKeywords)})",
                ScoreImpact = wKeyword,
                Severity = "High",
                Detail = "Automated keyword screening flagged potentially prohibited merchandise terminology."
            });
        }

        // 6. Category risk & Prior rejections
        if (highRiskCats.Any(c => string.Equals(c.Trim(), primaryCategory.Trim(), StringComparison.OrdinalIgnoreCase)))
        {
            score += wHighRiskCat;
            factors.Add(new RiskFactorDto
            {
                Code = "HIGH_RISK_CATEGORY",
                Label = $"Elevated counterfeit-monitoring category ({primaryCategory})",
                ScoreImpact = wHighRiskCat,
                Severity = "Info",
                Detail = "Category carries minor baseline weight for authenticity tracking."
            });
        }

        bool hasPriorRejection = await db.SellerApplications.AnyAsync(a =>
            a.UserId == user.Id &&
            (excludeApplicationId == null || a.Id != excludeApplicationId.Value) &&
            a.Status == "Rejected");

        if (hasPriorRejection)
        {
            score += wPriorRejected;
            factors.Add(new RiskFactorDto
            {
                Code = "PRIOR_REJECTED_APP",
                Label = "Applicant has a previously rejected Seller application",
                ScoreImpact = wPriorRejected,
                Severity = "Warning",
                Detail = "Re-application requires manual Admin confirmation."
            });
        }

        string level = score <= lowMax ? "Low" : (score <= medMax ? "Medium" : "High");

        bool mandatorySatisfied =
            emailMatchesVerified &&
            phoneMatchesVerified &&
            hasIdentityDocument &&
            !string.IsNullOrWhiteSpace(identityNumberHash) &&
            !dupShopInSellers &&
            !dupShopInApps &&
            !dupPhoneOtherUser &&
            !dupDocOtherUser &&
            matchedKeywords.Count == 0 &&
            !hasPriorRejection &&
            accountOldEnough;

        bool eligibleForAutoApprove = autoApproveEnabled && level == "Low" && mandatorySatisfied;

        return new RiskAssessmentResult
        {
            Score = score,
            Level = level,
            VerificationStatus = verificationStatus,
            MandatoryRequirementsSatisfied = mandatorySatisfied,
            EligibleForAutoApprove = eligibleForAutoApprove,
            Factors = factors
        };
    }

    public SellerApplicationDto MapApplicationToDto(DbSellerApplication app)
    {
        List<RiskFactorDto> factors;
        try
        {
            factors = JsonSerializer.Deserialize<List<RiskFactorDto>>(app.RiskFactorsJson, JsonOpts) ?? new();
        }
        catch
        {
            factors = new();
        }

        return new SellerApplicationDto
        {
            Id = app.Id,
            UserId = app.UserId,
            ApplicantUsername = app.User?.Username,
            ApplicantEmail = app.User?.Email,
            ApplicantEmailVerified = app.User?.EmailVerified ?? false,
            ApplicantPhoneVerified = app.User?.PhoneVerified ?? false,
            ShopName = app.ShopName,
            ShopSlug = app.ShopSlug,
            BusinessType = app.BusinessType,
            Description = app.Description,
            ContactEmail = app.ContactEmail,
            ContactPhone = app.ContactPhone,
            PickupAddress = app.PickupAddress,
            PrimaryCategory = app.PrimaryCategory,
            IdentityNumberMasked = app.IdentityNumberMasked,
            PortfolioUrl = app.PortfolioUrl,
            TaxCodeMasked = app.TaxCodeMasked,
            Status = app.Status,
            VerificationStatus = app.VerificationStatus,
            RiskScore = app.RiskScore,
            RiskLevel = app.RiskLevel,
            RiskFactors = factors,
            AutoDecisionApplied = app.AutoDecisionApplied,
            AdminNote = app.AdminNote,
            RejectionReason = app.RejectionReason,
            SubmittedAt = app.SubmittedAt,
            ResubmittedAt = app.ResubmittedAt,
            ReviewedAt = app.ReviewedAt,
            CreatedAt = app.CreatedAt,
            UpdatedAt = app.UpdatedAt,
            Documents = app.Documents.OrderBy(d => d.Id).Select(SellerDocumentDto.FromEntity).ToList(),
            Audits = app.Audits.OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id).Select(SellerApplicationAuditDto.FromEntity).ToList()
        };
    }

    public static string? NormalizeChannel(string? raw)
    {
        if (string.Equals(raw?.Trim(), "Email", StringComparison.OrdinalIgnoreCase)) return "Email";
        if (string.Equals(raw?.Trim(), "Phone", StringComparison.OrdinalIgnoreCase)) return "Phone";
        return null;
    }

    public static string NormalizePhone(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var trimmed = raw.Trim();
        var hasPlus = trimmed.StartsWith('+');
        var digits = Regex.Replace(trimmed, @"[^0-9]", "");
        return hasPlus ? $"+{digits}" : digits;
    }

    public static string GenerateShopSlug(string shopName)
    {
        var slug = shopName.ToLowerInvariant().Trim();
        slug = Regex.Replace(slug, @"[^a-z0-9\s-]", "");
        slug = Regex.Replace(slug, @"\s+", "-").Trim('-');
        return string.IsNullOrWhiteSpace(slug) ? $"shop-{Guid.NewGuid().ToString("N")[..6]}" : slug;
    }

    public static string? MaskSecret(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var clean = raw.Trim();
        if (clean.Length <= 4) return new string('*', clean.Length);
        return new string('*', Math.Min(8, clean.Length - 4)) + clean[^4..];
    }

    public static string ComputeSha256(string input)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private static string ComputeVerificationHash(int userId, string channel, string target, string otp)
        => ComputeSha256($"PKL-OTP-V1|{userId}|{channel}|{target}|{otp}");

    private static string MaskTarget(string channel, string target)
    {
        if (channel == "Email")
        {
            var parts = target.Split('@');
            if (parts.Length != 2) return "***";
            var name = parts[0];
            var shown = name.Length <= 2 ? name[..1] : name[..2];
            return $"{shown}***@{parts[1]}";
        }
        return MaskSecret(target) ?? "***";
    }
}
