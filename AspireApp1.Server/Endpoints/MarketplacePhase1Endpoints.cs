using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class MarketplacePhase1Endpoints
{
    private static readonly JsonSerializerOptions JsonOpts = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    private static readonly HashSet<string> ValidBusinessTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Individual", "Studio", "RegisteredBusiness"
    };

    private static readonly HashSet<string> ValidDocTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "GovernmentId", "BusinessLicense", "PortfolioProof", "TaxRegistration", "AddressProof", "AdditionalInfo"
    };

    public static IEndpointRouteBuilder MapMarketplacePhase1Api(this IEndpointRouteBuilder routes)
    {
        // =====================================================================
        // 1. PUBLIC MARKETPLACE DISCOVERY (Categories & Storefront)
        // =====================================================================
        var marketGroup = routes.MapGroup("api/marketplace")
                                .WithTags("Marketplace Public");

        marketGroup.MapGet("categories", async ([FromServices] PokemonDbContext db) =>
        {
            var cats = await db.SellerCategories
                .AsNoTracking()
                .Where(c => c.IsActive)
                .OrderBy(c => c.DisplayOrder)
                .ThenBy(c => c.Name)
                .Select(c => new SellerCategoryDto
                {
                    Id = c.Id,
                    Name = c.Name,
                    Slug = c.Slug,
                    Description = c.Description,
                    DisplayOrder = c.DisplayOrder
                })
                .ToListAsync();

            return Results.Ok(cats);
        })
        .WithName("GetMarketplaceCategories")
        .WithSummary("Lấy danh mục sản phẩm hợp lệ của Marketplace")
        .AllowAnonymous();

        marketGroup.MapGet("sellers/{slug}", async ([FromServices] PokemonDbContext db, string slug) =>
        {
            var cleanSlug = slug.Trim().ToLowerInvariant();
            var seller = await db.Sellers
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.Slug == cleanSlug && s.Status == "Approved");

            if (seller == null)
            {
                return Results.NotFound(new { message = $"Seller storefront '{slug}' was not found or is currently unavailable." });
            }

            var activeProductCount = await db.Products.CountAsync(p =>
                p.SellerId == seller.Id &&
                p.ProductSource == "Marketplace" &&
                p.ApprovalStatus == "Approved");

            return Results.Ok(new PublicSellerStorefrontDto
            {
                Id = seller.Id,
                ShopName = seller.ShopName,
                Slug = seller.Slug,
                Description = seller.Description,
                BusinessType = seller.BusinessType,
                PrimaryCategory = seller.PrimaryCategory,
                AvatarUrl = seller.AvatarUrl,
                BannerUrl = seller.BannerUrl,
                VerificationBadge = seller.VerificationBadge,
                Status = seller.Status,
                ApprovedAt = seller.ApprovedAt,
                ActiveProductCount = activeProductCount
            });
        })
        .WithName("GetPublicSellerStorefront")
        .WithSummary("Xem trang thông tin công khai của Seller đã được duyệt")
        .AllowAnonymous();

        // =====================================================================
        // 2. SELLER APPLICATION & DETERMINISTIC VERIFICATION (/api/seller-applications)
        // =====================================================================
        var appGroup = routes.MapGroup("api/seller-applications")
                             .WithTags("Seller Applications")
                             .RequireAuthorization();

        appGroup.MapGet("verification-status", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId.Value);
            if (user == null) return Results.Unauthorized();

            return Results.Ok(new VerificationStatusDto
            {
                Email = user.Email,
                EmailVerified = user.EmailVerified,
                EmailVerifiedAt = user.EmailVerifiedAt,
                PhoneNumber = user.PhoneNumber,
                PhoneVerified = user.PhoneVerified,
                PhoneVerifiedAt = user.PhoneVerifiedAt,
                AccountCreatedAt = user.CreatedAt
            });
        })
        .WithName("GetSellerVerificationStatus")
        .WithSummary("Kiểm tra trạng thái xác minh Email và SĐT của tài khoản hiện tại");

        appGroup.MapPost("verification/request", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding,
            [FromBody] RequestVerificationCodeRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var (ok, message, response) = await onboarding.RequestVerificationCodeAsync(db, userId.Value, req.Channel, req.Target);
            if (!ok || response == null)
            {
                return Results.BadRequest(new { message });
            }

            return Results.Ok(response);
        })
        .WithName("RequestSellerVerificationCode")
        .WithSummary("Tạo mã OTP deterministic xác thực Email hoặc SĐT cho quy trình đăng ký Seller");

        appGroup.MapPost("verification/confirm", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding,
            [FromBody] ConfirmVerificationCodeRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var (ok, message, status) = await onboarding.ConfirmVerificationCodeAsync(db, userId.Value, req.Channel, req.Target, req.Code);
            if (!ok || status == null)
            {
                return Results.BadRequest(new { message });
            }

            return Results.Ok(new { message, verification = status });
        })
        .WithName("ConfirmSellerVerificationCode")
        .WithSummary("Xác nhận mã OTP để đánh dấu Email hoặc SĐT đã xác thực");

        appGroup.MapGet("my", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId.Value);
            if (user == null) return Results.Unauthorized();

            var apps = await db.SellerApplications
                .AsNoTracking()
                .Include(a => a.User)
                .Include(a => a.Documents)
                .Include(a => a.Audits)
                    .ThenInclude(au => au.ActorUser)
                .Where(a => a.UserId == userId.Value)
                .OrderByDescending(a => a.SubmittedAt)
                .ToListAsync();

            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId.Value);
            var violationCount = seller != null
                ? await db.SellerViolations.CountAsync(v => v.SellerId == seller.Id)
                : 0;

            return Results.Ok(new
            {
                verification = new VerificationStatusDto
                {
                    Email = user.Email,
                    EmailVerified = user.EmailVerified,
                    EmailVerifiedAt = user.EmailVerifiedAt,
                    PhoneNumber = user.PhoneNumber,
                    PhoneVerified = user.PhoneVerified,
                    PhoneVerifiedAt = user.PhoneVerifiedAt,
                    AccountCreatedAt = user.CreatedAt
                },
                riskConfig = onboarding.GetRiskConfigSummary(),
                seller = seller != null ? SellerProfileDto.FromEntity(seller, violationCount) : null,
                applications = apps.Select(onboarding.MapApplicationToDto).ToList()
            });
        })
        .WithName("GetMySellerApplications")
        .WithSummary("Lấy danh sách hồ sơ đăng ký Seller và trạng thái cửa hàng của tài khoản hiện tại");

        appGroup.MapPost("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding,
            [FromBody] SubmitSellerApplicationRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId.Value);
            if (user == null) return Results.Unauthorized();

            if (await db.Sellers.AnyAsync(s => s.UserId == userId.Value))
            {
                return Results.Conflict(new { message = "Your account already owns a registered Seller storefront." });
            }

            var hasActiveApp = await db.SellerApplications.AnyAsync(a =>
                a.UserId == userId.Value &&
                a.Status != "Rejected");
            if (hasActiveApp)
            {
                return Results.Conflict(new { message = "You already have an active or pending Seller application." });
            }

            var validationErr = await ValidateApplicationInputAsync(db, req);
            if (validationErr != null)
            {
                return Results.BadRequest(new { message = validationErr });
            }

            var cleanShopName = req.ShopName.Trim();
            var shopSlug = SellerOnboardingService.GenerateShopSlug(cleanShopName);
            var slugExistsAsApprovedSeller = await db.Sellers.AnyAsync(s => s.Slug == shopSlug);
            if (slugExistsAsApprovedSeller)
            {
                return Results.Conflict(new { message = $"Storefront URL slug '{shopSlug}' is already taken by an existing Seller." });
            }

            var cleanEmail = req.ContactEmail.Trim().ToLowerInvariant();
            var cleanPhone = SellerOnboardingService.NormalizePhone(req.ContactPhone);
            var cleanIdNum = req.IdentityNumber?.Trim();
            var idHash = string.IsNullOrWhiteSpace(cleanIdNum) ? null : SellerOnboardingService.ComputeSha256(cleanIdNum);
            var hasIdDoc = !string.IsNullOrWhiteSpace(idHash) || req.Documents.Any(d =>
                string.Equals(d.DocumentType, "GovernmentId", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(d.DocumentType, "BusinessLicense", StringComparison.OrdinalIgnoreCase));

            var risk = await onboarding.EvaluateApplicationRiskAsync(
                db, user, cleanShopName, shopSlug, req.Description.Trim(), cleanEmail, cleanPhone,
                req.PrimaryCategory.Trim(), idHash, hasIdDoc);

            var now = DateTime.UtcNow;
            string initialDecisionStatus;
            string decisionAuditAction;
            string decisionAuditNote;

            if (risk.EligibleForAutoApprove)
            {
                initialDecisionStatus = "Approved";
                decisionAuditAction = "AutoApproved";
                decisionAuditNote = $"Low risk score ({risk.Score}) with all mandatory verification checks satisfied. Automatically approved.";
            }
            else if (risk.Level == "High")
            {
                initialDecisionStatus = "EnhancedReviewHold";
                decisionAuditAction = "HeldEnhancedReview";
                decisionAuditNote = $"High risk score ({risk.Score}). Placed on enhanced verification hold for Admin review.";
            }
            else
            {
                initialDecisionStatus = "PendingReview";
                decisionAuditAction = "MarkedPendingReview";
                decisionAuditNote = risk.Level == "Low"
                    ? $"Low risk score ({risk.Score}), but mandatory auto-approval prerequisites (verified email/phone, identity doc, account age) are incomplete. Routed to Admin queue."
                    : $"Medium risk score ({risk.Score}). Routed to Admin review queue.";
            }

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var appEntity = new DbSellerApplication
                {
                    UserId = user.Id,
                    ShopName = cleanShopName,
                    ShopSlug = shopSlug,
                    BusinessType = NormalizeBusinessType(req.BusinessType),
                    Description = req.Description.Trim(),
                    ContactEmail = cleanEmail,
                    ContactPhone = cleanPhone,
                    PickupAddress = req.PickupAddress.Trim(),
                    PrimaryCategory = req.PrimaryCategory.Trim(),
                    IdentityNumberMasked = SellerOnboardingService.MaskSecret(cleanIdNum),
                    IdentityNumberHash = idHash,
                    PortfolioUrl = string.IsNullOrWhiteSpace(req.PortfolioUrl) ? null : req.PortfolioUrl.Trim(),
                    TaxCodeMasked = SellerOnboardingService.MaskSecret(req.TaxCode),
                    Status = initialDecisionStatus,
                    VerificationStatus = risk.VerificationStatus,
                    RiskScore = risk.Score,
                    RiskLevel = risk.Level,
                    RiskFactorsJson = JsonSerializer.Serialize(risk.Factors, JsonOpts),
                    AutoDecisionApplied = risk.EligibleForAutoApprove,
                    SubmittedAt = now,
                    ReviewedAt = risk.EligibleForAutoApprove ? now : null,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await db.SellerApplications.AddAsync(appEntity);
                await db.SaveChangesAsync();

                var docs = BuildDocumentEntities(appEntity.Id, cleanIdNum, idHash, req.Documents, risk.EligibleForAutoApprove, now);
                if (docs.Count > 0)
                {
                    await db.SellerDocuments.AddRangeAsync(docs);
                }

                await db.SellerApplicationAudits.AddRangeAsync(
                    new DbSellerApplicationAudit
                    {
                        ApplicationId = appEntity.Id,
                        Action = "Submitted",
                        PreviousStatus = null,
                        NewStatus = "Submitted",
                        RiskScoreSnapshot = risk.Score,
                        RiskLevelSnapshot = risk.Level,
                        ActorUserId = user.Id,
                        ActorRole = "User",
                        Note = $"Application submitted for shop '{cleanShopName}'.",
                        DetailsJson = JsonSerializer.Serialize(new { risk.VerificationStatus, factorCount = risk.Factors.Count }, JsonOpts),
                        CreatedAt = now
                    },
                    new DbSellerApplicationAudit
                    {
                        ApplicationId = appEntity.Id,
                        Action = decisionAuditAction,
                        PreviousStatus = "Submitted",
                        NewStatus = initialDecisionStatus,
                        RiskScoreSnapshot = risk.Score,
                        RiskLevelSnapshot = risk.Level,
                        ActorUserId = null,
                        ActorRole = "System",
                        Note = decisionAuditNote,
                        DetailsJson = JsonSerializer.Serialize(risk.Factors, JsonOpts),
                        CreatedAt = now.AddMilliseconds(1)
                    });

                DbSeller? createdSeller = null;
                if (risk.EligibleForAutoApprove)
                {
                    createdSeller = new DbSeller
                    {
                        UserId = user.Id,
                        ApplicationId = appEntity.Id,
                        ShopName = cleanShopName,
                        Slug = shopSlug,
                        Description = appEntity.Description,
                        BusinessType = appEntity.BusinessType,
                        ContactEmail = cleanEmail,
                        ContactPhone = cleanPhone,
                        PickupAddress = appEntity.PickupAddress,
                        PrimaryCategory = appEntity.PrimaryCategory,
                        Status = "Approved",
                        VerificationBadge = true,
                        ApprovedAt = now,
                        ApprovedByUserId = null,
                        CreatedAt = now,
                        UpdatedAt = now
                    };
                    await db.Sellers.AddAsync(createdSeller);
                    await db.SaveChangesAsync();

                    foreach (var d in docs)
                    {
                        d.SellerId = createdSeller.Id;
                    }
                }

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var hydrated = await db.SellerApplications
                    .AsNoTracking()
                    .Include(a => a.User)
                    .Include(a => a.Documents)
                    .Include(a => a.Audits).ThenInclude(au => au.ActorUser)
                    .FirstAsync(a => a.Id == appEntity.Id);

                return Results.Created($"/api/seller-applications/{appEntity.Id}", new
                {
                    application = onboarding.MapApplicationToDto(hydrated),
                    seller = createdSeller != null ? SellerProfileDto.FromEntity(createdSeller) : null
                });
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("SubmitSellerApplication")
        .WithSummary("Gửi hồ sơ đăng ký mở gian hàng Seller trên Marketplace");

        appGroup.MapPut("{id:int}/resubmit", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding,
            [FromBody] SubmitSellerApplicationRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var appEntity = await db.SellerApplications
                .Include(a => a.User)
                .Include(a => a.Documents)
                .FirstOrDefaultAsync(a => a.Id == id && a.UserId == userId.Value);

            if (appEntity == null)
            {
                return Results.NotFound(new { message = $"Application #{id} not found." });
            }

            if (appEntity.Status != "NeedsMoreInfo")
            {
                return Results.BadRequest(new { message = $"Only applications with status 'NeedsMoreInfo' can be resubmitted (current status: '{appEntity.Status}')." });
            }

            var validationErr = await ValidateApplicationInputAsync(db, req);
            if (validationErr != null)
            {
                return Results.BadRequest(new { message = validationErr });
            }

            var cleanShopName = req.ShopName.Trim();
            var shopSlug = SellerOnboardingService.GenerateShopSlug(cleanShopName);
            if (await db.Sellers.AnyAsync(s => s.Slug == shopSlug && s.UserId != userId.Value))
            {
                return Results.Conflict(new { message = $"Storefront URL slug '{shopSlug}' is already taken." });
            }

            var cleanEmail = req.ContactEmail.Trim().ToLowerInvariant();
            var cleanPhone = SellerOnboardingService.NormalizePhone(req.ContactPhone);
            var cleanIdNum = req.IdentityNumber?.Trim();
            var idHash = string.IsNullOrWhiteSpace(cleanIdNum)
                ? appEntity.IdentityNumberHash
                : SellerOnboardingService.ComputeSha256(cleanIdNum);
            var hasIdDoc = !string.IsNullOrWhiteSpace(idHash) ||
                           req.Documents.Any(d => d.DocumentType is "GovernmentId" or "BusinessLicense") ||
                           appEntity.Documents.Any(d => d.DocumentType is "GovernmentId" or "BusinessLicense");

            var user = appEntity.User!;
            var risk = await onboarding.EvaluateApplicationRiskAsync(
                db, user, cleanShopName, shopSlug, req.Description.Trim(), cleanEmail, cleanPhone,
                req.PrimaryCategory.Trim(), idHash, hasIdDoc, excludeApplicationId: appEntity.Id);

            var now = DateTime.UtcNow;
            string prevStatus = appEntity.Status;
            string newStatus = risk.Level == "High" ? "EnhancedReviewHold" : "PendingReview";

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                appEntity.ShopName = cleanShopName;
                appEntity.ShopSlug = shopSlug;
                appEntity.BusinessType = NormalizeBusinessType(req.BusinessType);
                appEntity.Description = req.Description.Trim();
                appEntity.ContactEmail = cleanEmail;
                appEntity.ContactPhone = cleanPhone;
                appEntity.PickupAddress = req.PickupAddress.Trim();
                appEntity.PrimaryCategory = req.PrimaryCategory.Trim();
                if (!string.IsNullOrWhiteSpace(cleanIdNum))
                {
                    appEntity.IdentityNumberMasked = SellerOnboardingService.MaskSecret(cleanIdNum);
                    appEntity.IdentityNumberHash = idHash;
                }
                appEntity.PortfolioUrl = string.IsNullOrWhiteSpace(req.PortfolioUrl) ? null : req.PortfolioUrl.Trim();
                if (!string.IsNullOrWhiteSpace(req.TaxCode))
                {
                    appEntity.TaxCodeMasked = SellerOnboardingService.MaskSecret(req.TaxCode);
                }
                appEntity.VerificationStatus = risk.VerificationStatus;
                appEntity.RiskScore = risk.Score;
                appEntity.RiskLevel = risk.Level;
                appEntity.RiskFactorsJson = JsonSerializer.Serialize(risk.Factors, JsonOpts);
                appEntity.Status = newStatus;
                appEntity.ResubmittedAt = now;
                appEntity.UpdatedAt = now;

                var newDocs = BuildDocumentEntities(appEntity.Id, cleanIdNum, string.IsNullOrWhiteSpace(cleanIdNum) ? null : idHash, req.Documents, autoVerified: false, now);
                if (newDocs.Count > 0)
                {
                    await db.SellerDocuments.AddRangeAsync(newDocs);
                }

                await db.SellerApplicationAudits.AddAsync(new DbSellerApplicationAudit
                {
                    ApplicationId = appEntity.Id,
                    Action = "Resubmitted",
                    PreviousStatus = prevStatus,
                    NewStatus = newStatus,
                    RiskScoreSnapshot = risk.Score,
                    RiskLevelSnapshot = risk.Level,
                    ActorUserId = user.Id,
                    ActorRole = "User",
                    Note = $"Applicant resubmitted updated information. Risk reassessed as {risk.Level} ({risk.Score}).",
                    DetailsJson = JsonSerializer.Serialize(risk.Factors, JsonOpts),
                    CreatedAt = now
                });

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var hydrated = await db.SellerApplications
                    .AsNoTracking()
                    .Include(a => a.User)
                    .Include(a => a.Documents)
                    .Include(a => a.Audits).ThenInclude(au => au.ActorUser)
                    .FirstAsync(a => a.Id == appEntity.Id);

                return Results.Ok(onboarding.MapApplicationToDto(hydrated));
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("ResubmitSellerApplication")
        .WithSummary("Nộp bổ sung thông tin hồ sơ Seller theo yêu cầu của Admin");

        // =====================================================================
        // 3. SELLER PORTAL ENDPOINTS (/api/seller/*) - Approved Seller Only (DB-checked)
        // =====================================================================
        var sellerGroup = routes.MapGroup("api/seller")
                                .WithTags("Seller Portal")
                                .RequireAuthorization()
                                .AddEndpointFilter(async (ctx, next) =>
                                {
                                    var httpContext = ctx.HttpContext;
                                    var userId = GetCurrentUserId(httpContext);
                                    if (userId == null) return Results.Unauthorized();

                                    var db = httpContext.RequestServices.GetRequiredService<PokemonDbContext>();
                                    var seller = await db.Sellers
                                        .AsNoTracking()
                                        .FirstOrDefaultAsync(s => s.UserId == userId.Value);

                                    if (seller == null)
                                    {
                                        return Results.Json(
                                            new { message = "Seller account required. Please apply and obtain Seller approval first." },
                                            statusCode: StatusCodes.Status403Forbidden);
                                    }

                                    if (!string.Equals(seller.Status, "Approved", StringComparison.OrdinalIgnoreCase))
                                    {
                                        return Results.Json(
                                            new { message = $"Your Seller storefront is currently '{seller.Status}' and cannot access Seller Center." },
                                            statusCode: StatusCodes.Status403Forbidden);
                                    }

                                    return await next(ctx);
                                });

        sellerGroup.MapGet("profile", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext)!.Value;
            var seller = await db.Sellers.AsNoTracking().FirstAsync(s => s.UserId == userId);
            var violationCount = await db.SellerViolations.CountAsync(v => v.SellerId == seller.Id);
            return Results.Ok(SellerProfileDto.FromEntity(seller, violationCount));
        })
        .WithName("GetSellerProfile")
        .WithSummary("Lấy thông tin cửa hàng của Seller đã được phê duyệt");

        sellerGroup.MapPut("profile", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] UpdateSellerProfileRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext)!.Value;
            var seller = await db.Sellers.FirstAsync(s => s.UserId == userId);

            if (!string.IsNullOrWhiteSpace(req.ShopName))
            {
                var cleanName = req.ShopName.Trim();
                if (cleanName.Length < 3 || cleanName.Length > 120)
                    return Results.BadRequest(new { message = "ShopName must be 3-120 characters." });

                var nextSlug = SellerOnboardingService.GenerateShopSlug(cleanName);
                var collision = await db.Sellers.AnyAsync(s => s.Id != seller.Id && s.Slug == nextSlug);
                if (collision)
                    return Results.Conflict(new { message = $"Shop slug '{nextSlug}' is already in use by another Seller." });

                seller.ShopName = cleanName;
                seller.Slug = nextSlug;
            }

            if (!string.IsNullOrWhiteSpace(req.Description))
            {
                var desc = req.Description.Trim();
                if (desc.Length < 20) return Results.BadRequest(new { message = "Description must be at least 20 characters." });
                seller.Description = desc;
            }

            if (!string.IsNullOrWhiteSpace(req.PickupAddress))
            {
                var addr = req.PickupAddress.Trim();
                if (addr.Length < 10) return Results.BadRequest(new { message = "PickupAddress must be at least 10 characters." });
                seller.PickupAddress = addr;
            }

            if (!string.IsNullOrWhiteSpace(req.PrimaryCategory))
            {
                var catOk = await db.SellerCategories.AnyAsync(c => c.IsActive && c.Name.ToLower() == req.PrimaryCategory.Trim().ToLower());
                if (!catOk) return Results.BadRequest(new { message = $"Category '{req.PrimaryCategory}' is not an active marketplace category." });
                seller.PrimaryCategory = req.PrimaryCategory.Trim();
            }

            if (req.AvatarUrl != null) seller.AvatarUrl = string.IsNullOrWhiteSpace(req.AvatarUrl) ? null : req.AvatarUrl.Trim();
            if (req.BannerUrl != null) seller.BannerUrl = string.IsNullOrWhiteSpace(req.BannerUrl) ? null : req.BannerUrl.Trim();

            seller.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            var violationCount = await db.SellerViolations.CountAsync(v => v.SellerId == seller.Id);
            return Results.Ok(SellerProfileDto.FromEntity(seller, violationCount));
        })
        .WithName("UpdateSellerProfile")
        .WithSummary("Cập nhật thông tin cửa hàng của chính Seller");

        // =====================================================================
        // 4. ADMIN MARKETPLACE MANAGEMENT (/api/admin/marketplace/*)
        // =====================================================================
        var adminGroup = routes.MapGroup("api/admin/marketplace")
                               .WithTags("Admin Marketplace Management")
                               .RequireAuthorization("AdminOnly");

        adminGroup.MapGet("sellers/applications", async (
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding,
            [FromQuery] string? status = null,
            [FromQuery] string? riskLevel = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.SellerApplications
                .AsNoTracking()
                .Include(a => a.User)
                .Include(a => a.Documents)
                .Include(a => a.Audits).ThenInclude(au => au.ActorUser)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = status.Trim();
                query = query.Where(a => a.Status == st);
            }

            if (!string.IsNullOrWhiteSpace(riskLevel) && !riskLevel.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var rl = riskLevel.Trim();
                query = query.Where(a => a.RiskLevel == rl);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(a =>
                    EF.Functions.Like(a.ShopName, $"%{term}%") ||
                    EF.Functions.Like(a.ContactEmail, $"%{term}%") ||
                    (a.User != null && EF.Functions.Like(a.User.Username, $"%{term}%")));
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(a => a.SubmittedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var summaryCounts = new
            {
                total = await db.SellerApplications.CountAsync(),
                pendingReview = await db.SellerApplications.CountAsync(a => a.Status == "PendingReview"),
                enhancedHold = await db.SellerApplications.CountAsync(a => a.Status == "EnhancedReviewHold"),
                needsMoreInfo = await db.SellerApplications.CountAsync(a => a.Status == "NeedsMoreInfo"),
                approved = await db.SellerApplications.CountAsync(a => a.Status == "Approved"),
                rejected = await db.SellerApplications.CountAsync(a => a.Status == "Rejected")
            };

            return Results.Ok(new
            {
                applications = items.Select(onboarding.MapApplicationToDto).ToList(),
                summary = summaryCounts,
                riskConfig = onboarding.GetRiskConfigSummary(),
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("AdminGetSellerApplications")
        .WithSummary("Admin xem danh sách hồ sơ đăng ký Seller");

        adminGroup.MapGet("sellers/applications/{id:int}", async (
            int id,
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding) =>
        {
            var appEntity = await db.SellerApplications
                .AsNoTracking()
                .Include(a => a.User)
                .Include(a => a.Documents)
                .Include(a => a.Audits).ThenInclude(au => au.ActorUser)
                .FirstOrDefaultAsync(a => a.Id == id);

            if (appEntity == null)
            {
                return Results.NotFound(new { message = $"Seller application #{id} not found." });
            }

            return Results.Ok(onboarding.MapApplicationToDto(appEntity));
        })
        .WithName("AdminGetSellerApplicationDetail")
        .WithSummary("Admin xem chi tiết hồ sơ, điểm rủi ro và lịch sử quyết định");

        adminGroup.MapPost("sellers/applications/{id:int}/review", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromServices] SellerOnboardingService onboarding,
            [FromBody] AdminReviewApplicationRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var decision = req.Decision?.Trim();
            if (!string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "Reject", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "RequestMoreInfo", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Decision must be 'Approve', 'Reject', or 'RequestMoreInfo'." });
            }

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var appEntity = await db.SellerApplications
                    .Include(a => a.User)
                    .Include(a => a.Documents)
                    .FirstOrDefaultAsync(a => a.Id == id);

                if (appEntity == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"Application #{id} not found." });
                }

                if (appEntity.UserId == adminId.Value && string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase))
                {
                    await tx.RollbackAsync();
                    return Results.Json(new { message = "Conflict of interest: Administrators cannot approve their own Seller application." }, statusCode: StatusCodes.Status403Forbidden);
                }

                if (appEntity.Status is "Approved" or "Rejected")
                {
                    await tx.RollbackAsync();
                    return Results.Conflict(new { message = $"Application #{id} is already finalized with status '{appEntity.Status}'." });
                }

                var now = DateTime.UtcNow;
                var prevStatus = appEntity.Status;
                string newStatus;
                string auditAction;
                string auditNote;
                DbSeller? createdSeller = null;

                if (string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase))
                {
                    if (await db.Sellers.AnyAsync(s => s.UserId == appEntity.UserId))
                    {
                        await tx.RollbackAsync();
                        return Results.Conflict(new { message = "Applicant already has a Seller storefront record." });
                    }

                    if (await db.Sellers.AnyAsync(s => s.Slug == appEntity.ShopSlug))
                    {
                        await tx.RollbackAsync();
                        return Results.Conflict(new { message = $"Shop slug '{appEntity.ShopSlug}' is already claimed by another Seller." });
                    }

                    newStatus = "Approved";
                    auditAction = "Approved";
                    auditNote = string.IsNullOrWhiteSpace(req.Note)
                        ? "Manually approved by Admin after review."
                        : req.Note.Trim();

                    appEntity.Status = newStatus;
                    appEntity.AdminNote = req.Note?.Trim();
                    appEntity.RejectionReason = null;
                    appEntity.ReviewedAt = now;
                    appEntity.ReviewedByUserId = adminId.Value;
                    appEntity.UpdatedAt = now;

                    createdSeller = new DbSeller
                    {
                        UserId = appEntity.UserId,
                        ApplicationId = appEntity.Id,
                        ShopName = appEntity.ShopName,
                        Slug = appEntity.ShopSlug,
                        Description = appEntity.Description,
                        BusinessType = appEntity.BusinessType,
                        ContactEmail = appEntity.ContactEmail,
                        ContactPhone = appEntity.ContactPhone,
                        PickupAddress = appEntity.PickupAddress,
                        PrimaryCategory = appEntity.PrimaryCategory,
                        Status = "Approved",
                        VerificationBadge = true,
                        ApprovedAt = now,
                        ApprovedByUserId = adminId.Value,
                        CreatedAt = now,
                        UpdatedAt = now
                    };
                    await db.Sellers.AddAsync(createdSeller);
                    await db.SaveChangesAsync();

                    foreach (var doc in appEntity.Documents)
                    {
                        doc.SellerId = createdSeller.Id;
                        doc.VerificationStatus = "Verified";
                        doc.VerifiedAt = now;
                        doc.VerifiedByUserId = adminId.Value;
                    }
                }
                else if (string.Equals(decision, "Reject", StringComparison.OrdinalIgnoreCase))
                {
                    var reason = req.RejectionReason?.Trim();
                    if (string.IsNullOrWhiteSpace(reason) || reason.Length < 5)
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = "RejectionReason (min 5 characters) is required when rejecting an application." });
                    }

                    newStatus = "Rejected";
                    auditAction = "Rejected";
                    auditNote = reason;

                    appEntity.Status = newStatus;
                    appEntity.RejectionReason = reason;
                    appEntity.AdminNote = req.Note?.Trim();
                    appEntity.ReviewedAt = now;
                    appEntity.ReviewedByUserId = adminId.Value;
                    appEntity.UpdatedAt = now;

                    foreach (var doc in appEntity.Documents)
                    {
                        doc.VerificationStatus = "Rejected";
                        doc.VerifiedAt = now;
                        doc.VerifiedByUserId = adminId.Value;
                    }
                }
                else // RequestMoreInfo
                {
                    var note = req.Note?.Trim();
                    if (string.IsNullOrWhiteSpace(note) || note.Length < 5)
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = "Note (min 5 characters) explaining requested documents/details is required." });
                    }

                    newStatus = "NeedsMoreInfo";
                    auditAction = "RequestedMoreInfo";
                    auditNote = note;

                    appEntity.Status = newStatus;
                    appEntity.AdminNote = note;
                    appEntity.ReviewedAt = now;
                    appEntity.ReviewedByUserId = adminId.Value;
                    appEntity.UpdatedAt = now;
                }

                await db.SellerApplicationAudits.AddAsync(new DbSellerApplicationAudit
                {
                    ApplicationId = appEntity.Id,
                    Action = auditAction,
                    PreviousStatus = prevStatus,
                    NewStatus = newStatus,
                    RiskScoreSnapshot = appEntity.RiskScore,
                    RiskLevelSnapshot = appEntity.RiskLevel,
                    ActorUserId = adminId.Value,
                    ActorRole = "Admin",
                    Note = auditNote,
                    DetailsJson = JsonSerializer.Serialize(new { decision = auditAction, adminNote = req.Note }, JsonOpts),
                    CreatedAt = now
                });

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var hydrated = await db.SellerApplications
                    .AsNoTracking()
                    .Include(a => a.User)
                    .Include(a => a.Documents)
                    .Include(a => a.Audits).ThenInclude(au => au.ActorUser)
                    .FirstAsync(a => a.Id == appEntity.Id);

                return Results.Ok(new
                {
                    application = onboarding.MapApplicationToDto(hydrated),
                    seller = createdSeller != null ? SellerProfileDto.FromEntity(createdSeller) : null
                });
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("AdminReviewSellerApplication")
        .WithSummary("Admin duyệt, từ chối hoặc yêu cầu bổ sung thông tin hồ sơ Seller");

        adminGroup.MapGet("sellers", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? status = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.Sellers.AsNoTracking().Include(s => s.User).AsQueryable();

            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = status.Trim();
                query = query.Where(s => s.Status == st);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(s =>
                    EF.Functions.Like(s.ShopName, $"%{term}%") ||
                    EF.Functions.Like(s.Slug, $"%{term}%") ||
                    EF.Functions.Like(s.ContactEmail, $"%{term}%") ||
                    (s.User != null && EF.Functions.Like(s.User.Username, $"%{term}%")));
            }

            var totalCount = await query.CountAsync();
            var sellers = await query
                .OrderByDescending(s => s.ApprovedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var sellerIds = sellers.Select(s => s.Id).ToList();
            var violationMap = await db.SellerViolations
                .Where(v => sellerIds.Contains(v.SellerId))
                .GroupBy(v => v.SellerId)
                .Select(g => new { SellerId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.SellerId, x => x.Count);

            return Results.Ok(new
            {
                sellers = sellers.Select(s => SellerProfileDto.FromEntity(s, violationMap.GetValueOrDefault(s.Id, 0))).ToList(),
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("AdminGetSellers")
        .WithSummary("Admin xem danh sách các Seller trên Marketplace");

        adminGroup.MapPut("sellers/{id:int}/status", async (
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminUpdateSellerStatusRequest req) =>
        {
            var target = req.Status?.Trim();
            if (!string.Equals(target, "Approved", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(target, "Suspended", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(target, "Banned", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Status must be 'Approved', 'Suspended', or 'Banned'." });
            }

            var seller = await db.Sellers.FirstOrDefaultAsync(s => s.Id == id);
            if (seller == null) return Results.NotFound(new { message = $"Seller #{id} not found." });

            var normalized = string.Equals(target, "Approved", StringComparison.OrdinalIgnoreCase)
                ? "Approved"
                : (string.Equals(target, "Suspended", StringComparison.OrdinalIgnoreCase) ? "Suspended" : "Banned");

            if (normalized is "Suspended" or "Banned")
            {
                if (string.IsNullOrWhiteSpace(req.Reason) || req.Reason.Trim().Length < 5)
                    return Results.BadRequest(new { message = "Reason (min 5 characters) is required when suspending or banning a Seller." });

                seller.Status = normalized;
                seller.SuspendedAt = DateTime.UtcNow;
                seller.SuspensionReason = req.Reason.Trim();
            }
            else
            {
                seller.Status = "Approved";
                seller.SuspendedAt = null;
                seller.SuspensionReason = null;
            }

            seller.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            var violationCount = await db.SellerViolations.CountAsync(v => v.SellerId == seller.Id);
            return Results.Ok(SellerProfileDto.FromEntity(seller, violationCount));
        })
        .WithName("AdminUpdateSellerStatus")
        .WithSummary("Admin kích hoạt lại, tạm đình chỉ hoặc khóa tài khoản Seller");

        return routes;
    }

    private static async Task<string?> ValidateApplicationInputAsync(PokemonDbContext db, SubmitSellerApplicationRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.ShopName) || req.ShopName.Trim().Length < 3)
            return "ShopName is required (min 3 characters).";

        if (!ValidBusinessTypes.Contains(req.BusinessType?.Trim() ?? ""))
            return "BusinessType must be 'Individual', 'Studio', or 'RegisteredBusiness'.";

        if (string.IsNullOrWhiteSpace(req.Description) || req.Description.Trim().Length < 20)
            return "Shop description must be at least 20 characters.";

        var email = req.ContactEmail?.Trim() ?? "";
        if (!Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            return "ContactEmail must be a valid email address.";

        var phone = SellerOnboardingService.NormalizePhone(req.ContactPhone);
        if (phone.Length < 8 || phone.Length > 20 || !Regex.IsMatch(phone, @"^\+?[0-9]{8,20}$"))
            return "ContactPhone must be a valid phone number (8-20 digits).";

        if (string.IsNullOrWhiteSpace(req.PickupAddress) || req.PickupAddress.Trim().Length < 10)
            return "PickupAddress is required (min 10 characters).";

        var catExists = await db.SellerCategories.AnyAsync(c => c.IsActive && c.Name.ToLower() == (req.PrimaryCategory ?? "").Trim().ToLower());
        if (!catExists)
            return $"PrimaryCategory '{req.PrimaryCategory}' is not a valid active Marketplace category.";

        foreach (var d in req.Documents)
        {
            if (!ValidDocTypes.Contains(d.DocumentType?.Trim() ?? ""))
                return $"Invalid DocumentType '{d.DocumentType}'.";
            if (string.IsNullOrWhiteSpace(d.DocumentLabel))
                return "DocumentLabel is required for each uploaded document.";
        }

        return null;
    }

    private static string NormalizeBusinessType(string raw)
    {
        if (string.Equals(raw.Trim(), "Studio", StringComparison.OrdinalIgnoreCase)) return "Studio";
        if (string.Equals(raw.Trim(), "RegisteredBusiness", StringComparison.OrdinalIgnoreCase)) return "RegisteredBusiness";
        return "Individual";
    }

    private static List<DbSellerDocument> BuildDocumentEntities(
        int applicationId,
        string? identityNumber,
        string? identityHash,
        List<SubmitSellerDocumentInput> docInputs,
        bool autoVerified,
        DateTime now)
    {
        var list = new List<DbSellerDocument>();
        if (!string.IsNullOrWhiteSpace(identityNumber) && !string.IsNullOrWhiteSpace(identityHash))
        {
            list.Add(new DbSellerDocument
            {
                ApplicationId = applicationId,
                DocumentType = "GovernmentId",
                DocumentLabel = "Primary Identity Verification Reference",
                ReferenceNumberMasked = SellerOnboardingService.MaskSecret(identityNumber),
                DocumentHash = identityHash,
                VerificationStatus = autoVerified ? "Verified" : "Pending",
                VerifiedAt = autoVerified ? now : null,
                CreatedAt = now
            });
        }

        foreach (var item in docInputs)
        {
            var refTrim = item.ReferenceNumber?.Trim();
            list.Add(new DbSellerDocument
            {
                ApplicationId = applicationId,
                DocumentType = ValidDocTypes.First(v => string.Equals(v, item.DocumentType.Trim(), StringComparison.OrdinalIgnoreCase)),
                DocumentLabel = item.DocumentLabel.Trim(),
                ReferenceNumberMasked = SellerOnboardingService.MaskSecret(refTrim),
                DocumentHash = string.IsNullOrWhiteSpace(refTrim) ? null : SellerOnboardingService.ComputeSha256(refTrim),
                DocumentUrl = string.IsNullOrWhiteSpace(item.DocumentUrl) ? null : item.DocumentUrl.Trim(),
                VerificationStatus = autoVerified ? "Verified" : "Pending",
                VerifiedAt = autoVerified ? now : null,
                CreatedAt = now
            });
        }

        return list;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
