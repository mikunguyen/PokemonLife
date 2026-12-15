using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class MarketplacePhase5Endpoints
{
    private static readonly HashSet<string> ValidReportReasons = new(StringComparer.OrdinalIgnoreCase)
    {
        "Counterfeit", "IPViolation", "Fraud", "MisleadingDescription", "SafetyHazard", "InappropriateContent", "Other"
    };

    private static readonly HashSet<string> SevereReportReasons = new(StringComparer.OrdinalIgnoreCase)
    {
        "Counterfeit", "IPViolation", "Fraud"
    };

    public static IEndpointRouteBuilder MapMarketplacePhase5Api(this IEndpointRouteBuilder routes)
    {
        // =====================================================================
        // 1. PUBLIC & CUSTOMER REVIEWS + PRODUCT REPORTS (/api/marketplace)
        // =====================================================================
        var marketGroup = routes.MapGroup("api/marketplace")
            .WithTags("Marketplace Quality Control");

        marketGroup.MapGet("products/{productId:int}/reviews", async (
            int productId,
            [FromServices] PokemonDbContext db,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 50);

            var query = db.SellerReviews
                .AsNoTracking()
                .Include(r => r.User)
                .Include(r => r.Product)
                .Include(r => r.Seller)
                .Where(r => r.ProductId == productId && r.IsVisible);

            var totalCount = await query.CountAsync();
            var reviews = await query
                .OrderByDescending(r => r.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var avgRating = totalCount > 0
                ? Math.Round(await query.AverageAsync(r => r.Rating), 2)
                : 0.0;

            return Results.Ok(new
            {
                reviews = reviews.Select(SellerReviewDto.FromEntity).ToList(),
                averageRating = avgRating,
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetProductReviews")
        .AllowAnonymous();

        marketGroup.MapGet("sellers/{slug}/reviews", async (
            string slug,
            [FromServices] PokemonDbContext db,
            [FromServices] IConfiguration config,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            var cleanSlug = slug.Trim().ToLowerInvariant();
            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.Slug == cleanSlug);
            if (seller == null)
            {
                return Results.NotFound(new { message = $"Seller '{slug}' not found." });
            }

            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 50);

            var query = db.SellerReviews
                .AsNoTracking()
                .Include(r => r.User)
                .Include(r => r.Product)
                .Include(r => r.Seller)
                .Where(r => r.SellerId == seller.Id && r.IsVisible);

            var totalCount = await query.CountAsync();
            var reviews = await query
                .OrderByDescending(r => r.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var perf = await QualityControlService.ComputeSellerPerformanceAsync(db, seller, config);

            return Results.Ok(new
            {
                reviews = reviews.Select(SellerReviewDto.FromEntity).ToList(),
                performance = new
                {
                    perf.AverageRating,
                    perf.TotalReviews,
                    perf.PerformanceScore,
                    perf.HealthStanding,
                    perf.OnTimeShippingRate
                },
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetPublicSellerReviews")
        .AllowAnonymous();

        marketGroup.MapPost("reviews", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] CreateReviewRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            if (req.Rating < 1 || req.Rating > 5)
            {
                return Results.BadRequest(new { message = "Rating must be between 1 and 5." });
            }

            var cleanComment = req.Comment?.Trim() ?? string.Empty;
            if (cleanComment.Length < 5)
            {
                return Results.BadRequest(new { message = "Review comment must be at least 5 characters." });
            }

            var subOrder = await db.SellerOrders
                .Include(so => so.Order)
                .Include(so => so.Items)
                .FirstOrDefaultAsync(so =>
                    so.Id == req.SellerOrderId &&
                    so.OrderId == req.OrderId &&
                    so.Order != null &&
                    so.Order.UserId == userId.Value);

            if (subOrder == null)
            {
                return Results.NotFound(new { message = "Order sub-package not found for your account." });
            }

            if (!string.Equals(subOrder.OrderStatus, "Delivered", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "You can only review items after the sub-order has been Delivered." });
            }

            if (!subOrder.Items.Any(i => i.ProductId == req.ProductId))
            {
                return Results.BadRequest(new { message = $"Product #{req.ProductId} was not part of sub-order '{subOrder.SellerOrderCode}'." });
            }

            bool duplicate = await db.SellerReviews.AnyAsync(r =>
                r.UserId == userId.Value &&
                r.SellerOrderId == req.SellerOrderId &&
                r.ProductId == req.ProductId);

            if (duplicate)
            {
                return Results.Conflict(new { message = "You have already submitted a review for this item in this sub-order." });
            }

            var now = DateTime.UtcNow;
            var review = new DbSellerReview
            {
                OrderId = req.OrderId,
                SellerOrderId = req.SellerOrderId,
                ProductId = req.ProductId,
                SellerId = subOrder.SellerId,
                UserId = userId.Value,
                Rating = req.Rating,
                Title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim(),
                Comment = cleanComment,
                IsVisible = true,
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.SellerReviews.AddAsync(review);
            await db.SaveChangesAsync();

            await QualityControlService.RecalculateProductRatingAsync(db, req.ProductId);
            await db.SaveChangesAsync();

            var hydrated = await db.SellerReviews
                .AsNoTracking()
                .Include(r => r.User)
                .Include(r => r.Product)
                .Include(r => r.Seller)
                .FirstAsync(r => r.Id == review.Id);

            return Results.Created($"/api/marketplace/products/{req.ProductId}/reviews", SellerReviewDto.FromEntity(hydrated));
        })
        .WithName("CreateVerifiedPurchaseReview")
        .RequireAuthorization();

        marketGroup.MapPost("products/{id:int}/report", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] CreateProductReportRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var reasonCat = req.ReasonCategory?.Trim() ?? "Other";
            if (!ValidReportReasons.Contains(reasonCat))
            {
                return Results.BadRequest(new { message = $"Invalid ReasonCategory '{req.ReasonCategory}'." });
            }

            var cleanDetails = req.Details?.Trim() ?? string.Empty;
            if (cleanDetails.Length < 10)
            {
                return Results.BadRequest(new { message = "Report details must be at least 10 characters." });
            }

            var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id);
            if (product == null)
            {
                return Results.NotFound(new { message = $"Product #{id} not found." });
            }

            bool existingOpen = await db.ProductReports.AnyAsync(r =>
                r.ProductId == id &&
                r.ReporterUserId == userId.Value &&
                (r.Status == "Open" || r.Status == "UnderInvestigation"));

            if (existingOpen)
            {
                return Results.Conflict(new { message = "You already have an active report under review for this product." });
            }

            string severity = SevereReportReasons.Contains(reasonCat)
                ? "Critical"
                : string.Equals(reasonCat, "SafetyHazard", StringComparison.OrdinalIgnoreCase)
                    ? "High"
                    : string.Equals(reasonCat, "MisleadingDescription", StringComparison.OrdinalIgnoreCase)
                        ? "Medium"
                        : "Low";

            var now = DateTime.UtcNow;
            var report = new DbProductReport
            {
                ReportCode = $"RPT-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                ProductId = product.Id,
                SellerId = product.SellerId,
                ReporterUserId = userId.Value,
                ReasonCategory = reasonCat,
                Severity = severity,
                Details = cleanDetails,
                EvidenceUrl = string.IsNullOrWhiteSpace(req.EvidenceUrl) ? null : req.EvidenceUrl.Trim(),
                Status = "Open",
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.ProductReports.AddAsync(report);
            await db.SaveChangesAsync();

            var hydrated = await db.ProductReports
                .AsNoTracking()
                .Include(r => r.Product)
                .Include(r => r.Seller)
                .Include(r => r.ReporterUser)
                .FirstAsync(r => r.Id == report.Id);

            return Results.Created($"/api/admin/marketplace/reports", ProductReportDto.FromEntity(hydrated));
        })
        .WithName("ReportMarketplaceProduct")
        .RequireAuthorization();

        // =====================================================================
        // 2. SELLER REVIEWS, PERFORMANCE & VIOLATIONS/APPEALS (/api/seller)
        // =====================================================================
        var sellerQcGroup = routes.MapGroup("api/seller")
            .WithTags("Seller Quality Control")
            .RequireAuthorization()
            .AddEndpointFilter(async (ctx, next) =>
            {
                var httpContext = ctx.HttpContext;
                var userId = GetCurrentUserId(httpContext);
                if (userId == null) return Results.Unauthorized();

                var db = httpContext.RequestServices.GetRequiredService<PokemonDbContext>();
                var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId.Value);
                if (seller == null)
                {
                    return Results.Json(new { message = "Seller account required." }, statusCode: StatusCodes.Status403Forbidden);
                }

                // Cho phép cả Seller bị Suspended truy cập để xem vi phạm/khiếu nại (chỉ chặn Banned khi reply review)
                httpContext.Items["CurrentSeller"] = seller;
                return await next(ctx);
            });

        sellerQcGroup.MapGet("reviews", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            var seller = (DbSeller)httpContext.Items["CurrentSeller"]!;
            if (!string.Equals(seller.Status, "Approved", StringComparison.OrdinalIgnoreCase))
            {
                return Results.Json(new { message = $"Storefront is '{seller.Status}'." }, statusCode: StatusCodes.Status403Forbidden);
            }

            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 50);

            var query = db.SellerReviews
                .AsNoTracking()
                .Include(r => r.User)
                .Include(r => r.Product)
                .Include(r => r.Seller)
                .Where(r => r.SellerId == seller.Id && r.IsVisible);

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(r => r.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var avgRating = totalCount > 0 ? Math.Round(await query.AverageAsync(r => r.Rating), 2) : 5.0;

            return Results.Ok(new
            {
                reviews = items.Select(SellerReviewDto.FromEntity).ToList(),
                averageRating = avgRating,
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("SellerGetReviews");

        sellerQcGroup.MapPost("reviews/{reviewId:int}/reply", async (
            HttpContext httpContext,
            int reviewId,
            [FromServices] PokemonDbContext db,
            [FromBody] SellerReplyReviewRequest req) =>
        {
            var seller = (DbSeller)httpContext.Items["CurrentSeller"]!;
            if (!string.Equals(seller.Status, "Approved", StringComparison.OrdinalIgnoreCase))
            {
                return Results.Json(new { message = $"Storefront is '{seller.Status}'." }, statusCode: StatusCodes.Status403Forbidden);
            }

            var cleanReply = req.Reply?.Trim() ?? string.Empty;
            if (cleanReply.Length < 3)
            {
                return Results.BadRequest(new { message = "Reply must be at least 3 characters." });
            }

            var review = await db.SellerReviews
                .Include(r => r.User)
                .Include(r => r.Product)
                .Include(r => r.Seller)
                .FirstOrDefaultAsync(r => r.Id == reviewId && r.SellerId == seller.Id);

            if (review == null)
            {
                return Results.NotFound(new { message = $"Review #{reviewId} not found in your store." });
            }

            review.SellerReply = cleanReply;
            review.SellerRepliedAt = DateTime.UtcNow;
            review.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            return Results.Ok(SellerReviewDto.FromEntity(review));
        })
        .WithName("SellerReplyReview");

        sellerQcGroup.MapGet("performance", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] IConfiguration config) =>
        {
            var seller = (DbSeller)httpContext.Items["CurrentSeller"]!;
            var perf = await QualityControlService.ComputeSellerPerformanceAsync(db, seller, config);
            return Results.Ok(perf);
        })
        .WithName("SellerGetPerformance");

        sellerQcGroup.MapGet("violations", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var seller = (DbSeller)httpContext.Items["CurrentSeller"]!;
            var list = await db.SellerViolations
                .AsNoTracking()
                .Include(v => v.Seller)
                .Include(v => v.Product)
                .Where(v => v.SellerId == seller.Id)
                .OrderByDescending(v => v.CreatedAt)
                .ToListAsync();

            return Results.Ok(list.Select(SellerViolationDto.FromEntity).ToList());
        })
        .WithName("SellerGetViolations");

        sellerQcGroup.MapPost("violations/{violationId:int}/appeal", async (
            HttpContext httpContext,
            int violationId,
            [FromServices] PokemonDbContext db,
            [FromBody] SellerAppealViolationRequest req) =>
        {
            var seller = (DbSeller)httpContext.Items["CurrentSeller"]!;
            var cleanNote = req.AppealNote?.Trim() ?? string.Empty;
            if (cleanNote.Length < 10)
            {
                return Results.BadRequest(new { message = "AppealNote must be at least 10 characters." });
            }

            var violation = await db.SellerViolations
                .Include(v => v.Seller)
                .Include(v => v.Product)
                .FirstOrDefaultAsync(v => v.Id == violationId && v.SellerId == seller.Id);

            if (violation == null)
            {
                return Results.NotFound(new { message = $"Violation #{violationId} not found." });
            }

            if (violation.ActionTaken == "Dismissed")
            {
                return Results.BadRequest(new { message = "Dismissed violations do not require an appeal." });
            }

            if (violation.AppealStatus == "Pending" || violation.AppealStatus == "Approved")
            {
                return Results.BadRequest(new { message = $"Violation appeal is already '{violation.AppealStatus}'." });
            }

            violation.AppealStatus = "Pending";
            violation.AppealNote = string.IsNullOrWhiteSpace(req.EvidenceUrl)
                ? cleanNote
                : $"{cleanNote} (Evidence: {req.EvidenceUrl.Trim()})";
            violation.AppealSubmittedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();
            return Results.Ok(SellerViolationDto.FromEntity(violation));
        })
        .WithName("SellerAppealViolation");

        // =====================================================================
        // 3. ADMIN PRODUCT REPORTS, VIOLATIONS, APPEALS & PERFORMANCE (/api/admin/marketplace)
        // =====================================================================
        var adminQcGroup = routes.MapGroup("api/admin/marketplace")
            .WithTags("Admin Marketplace Quality Control")
            .RequireAuthorization("AdminOnly");

        adminQcGroup.MapGet("reports", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? status = "All",
            [FromQuery] string? severity = "All",
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 25) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var all = await db.ProductReports
                .AsNoTracking()
                .Include(r => r.Product)
                .Include(r => r.Seller)
                .Include(r => r.ReporterUser)
                .OrderByDescending(r => r.CreatedAt)
                .ToListAsync();

            var filtered = all.AsEnumerable();
            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                filtered = filtered.Where(r => string.Equals(r.Status, status.Trim(), StringComparison.OrdinalIgnoreCase));
            }
            if (!string.IsNullOrWhiteSpace(severity) && !severity.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                filtered = filtered.Where(r => string.Equals(r.Severity, severity.Trim(), StringComparison.OrdinalIgnoreCase));
            }
            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLowerInvariant();
                filtered = filtered.Where(r =>
                    r.ReportCode.ToLowerInvariant().Contains(term) ||
                    r.ReasonCategory.ToLowerInvariant().Contains(term) ||
                    (r.Product != null && r.Product.Name.ToLowerInvariant().Contains(term)) ||
                    (r.Seller != null && r.Seller.ShopName.ToLowerInvariant().Contains(term)));
            }

            var list = filtered.ToList();
            var paged = list.Skip((page - 1) * pageSize).Take(pageSize).Select(ProductReportDto.FromEntity).ToList();

            return Results.Ok(new
            {
                reports = paged,
                summary = new
                {
                    total = all.Count,
                    open = all.Count(r => r.Status == "Open"),
                    underInvestigation = all.Count(r => r.Status == "UnderInvestigation"),
                    resolvedActionTaken = all.Count(r => r.Status == "ResolvedActionTaken"),
                    dismissed = all.Count(r => r.Status == "Dismissed"),
                    criticalOpen = all.Count(r => r.Severity == "Critical" && (r.Status == "Open" || r.Status == "UnderInvestigation"))
                },
                totalCount = list.Count,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)list.Count / pageSize))
            });
        })
        .WithName("AdminGetProductReports");

        adminQcGroup.MapPost("reports/{id:int}/review", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminReviewReportRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var action = req.Action?.Trim();
            if (!string.Equals(action, "Investigate", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(action, "Dismiss", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(action, "SuspendProduct", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(action, "SuspendProductAndSeller", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Action must be 'Investigate', 'Dismiss', 'SuspendProduct', or 'SuspendProductAndSeller'." });
            }

            var note = req.ResolutionNote?.Trim() ?? string.Empty;
            if (note.Length < 5)
            {
                return Results.BadRequest(new { message = "ResolutionNote (min 5 characters) is required." });
            }

            var now = DateTime.UtcNow;

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var report = await db.ProductReports
                    .Include(r => r.Product)
                    .Include(r => r.Seller)
                    .Include(r => r.ReporterUser)
                    .FirstOrDefaultAsync(r => r.Id == id);

                if (report == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"Report #{id} not found." });
                }

                if (string.Equals(action, "Dismiss", StringComparison.OrdinalIgnoreCase))
                {
                    report.Status = "Dismissed";
                    report.ResolutionNote = note;
                    report.ReviewedByUserId = adminId.Value;
                    report.ReviewedAt = now;
                    report.UpdatedAt = now;
                }
                else if (string.Equals(action, "Investigate", StringComparison.OrdinalIgnoreCase))
                {
                    report.Status = "UnderInvestigation";
                    report.ResolutionNote = note;
                    report.ReviewedByUserId = adminId.Value;
                    report.ReviewedAt = now;
                    report.UpdatedAt = now;

                    if (req.SuspendProductImmediately && report.Product != null && report.Product.ApprovalStatus != "Suspended")
                    {
                        var prev = report.Product.ApprovalStatus;
                        report.Product.ApprovalStatus = "Suspended";
                        report.Product.RejectionReason = $"Suspended pending investigation ({report.ReportCode}): {note}";
                        report.Product.UpdatedAt = now;

                        await db.ProductModerations.AddAsync(new DbProductModeration
                        {
                            ProductId = report.Product.Id,
                            SellerId = report.Product.SellerId,
                            Action = "Suspended",
                            PreviousStatus = prev,
                            NewStatus = "Suspended",
                            ActorUserId = adminId.Value,
                            ActorRole = "Admin",
                            Reason = report.Product.RejectionReason,
                            Note = $"Immediate moderation hold from report {report.ReportCode}.",
                            CreatedAt = now
                        });
                    }
                }
                else
                {
                    bool suspendSellerToo = string.Equals(action, "SuspendProductAndSeller", StringComparison.OrdinalIgnoreCase);

                    report.Status = "ResolvedActionTaken";
                    report.ResolutionNote = note;
                    report.ReviewedByUserId = adminId.Value;
                    report.ReviewedAt = now;
                    report.UpdatedAt = now;

                    if (report.Product != null && report.Product.ApprovalStatus != "Suspended")
                    {
                        var prev = report.Product.ApprovalStatus;
                        report.Product.ApprovalStatus = "Suspended";
                        report.Product.RejectionReason = $"Moderated due to report {report.ReportCode} ({report.ReasonCategory}): {note}";
                        report.Product.UpdatedAt = now;

                        await db.ProductModerations.AddAsync(new DbProductModeration
                        {
                            ProductId = report.Product.Id,
                            SellerId = report.Product.SellerId,
                            Action = "Suspended",
                            PreviousStatus = prev,
                            NewStatus = "Suspended",
                            ActorUserId = adminId.Value,
                            ActorRole = "Admin",
                            Reason = report.Product.RejectionReason,
                            Note = $"Report {report.ReportCode} enforcement.",
                            CreatedAt = now
                        });
                    }

                    if (report.SellerId.HasValue && report.Seller != null)
                    {
                        await db.SellerViolations.AddAsync(new DbSellerViolation
                        {
                            SellerId = report.SellerId.Value,
                            ProductId = report.ProductId,
                            ReportId = report.Id,
                            ViolationType = report.ReasonCategory,
                            Severity = report.Severity,
                            Description = $"[{report.ReportCode}] {note}",
                            EvidenceUrl = report.EvidenceUrl,
                            ActionTaken = suspendSellerToo ? "Suspension" : "Warning",
                            AppealStatus = "None",
                            RecordedByUserId = adminId.Value,
                            CreatedAt = now
                        });

                        if (suspendSellerToo && report.Seller.Status == "Approved")
                        {
                            report.Seller.Status = "Suspended";
                            report.Seller.SuspendedAt = now;
                            report.Seller.SuspensionReason = $"Severe violation ({report.ReasonCategory} / {report.ReportCode}): {note}";
                            report.Seller.UpdatedAt = now;
                        }
                    }
                }

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                return Results.Ok(ProductReportDto.FromEntity(report));
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("AdminReviewProductReport");

        adminQcGroup.MapGet("violations", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? severity = "All",
            [FromQuery] string? appealStatus = "All",
            [FromQuery] int? sellerId = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 25) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var all = await db.SellerViolations
                .AsNoTracking()
                .Include(v => v.Seller)
                .Include(v => v.Product)
                .OrderByDescending(v => v.CreatedAt)
                .ToListAsync();

            var filtered = all.AsEnumerable();
            if (!string.IsNullOrWhiteSpace(severity) && !severity.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                filtered = filtered.Where(v => string.Equals(v.Severity, severity.Trim(), StringComparison.OrdinalIgnoreCase));
            }
            if (!string.IsNullOrWhiteSpace(appealStatus) && !appealStatus.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                filtered = filtered.Where(v => string.Equals(v.AppealStatus, appealStatus.Trim(), StringComparison.OrdinalIgnoreCase));
            }
            if (sellerId.HasValue)
            {
                filtered = filtered.Where(v => v.SellerId == sellerId.Value);
            }

            var list = filtered.ToList();
            var paged = list.Skip((page - 1) * pageSize).Take(pageSize).Select(SellerViolationDto.FromEntity).ToList();

            return Results.Ok(new
            {
                violations = paged,
                summary = new
                {
                    total = all.Count,
                    pendingAppeals = all.Count(v => v.AppealStatus == "Pending"),
                    critical = all.Count(v => v.Severity == "Critical" && v.ActionTaken != "Dismissed"),
                    suspensions = all.Count(v => v.ActionTaken == "Suspension")
                },
                totalCount = list.Count,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)list.Count / pageSize))
            });
        })
        .WithName("AdminGetSellerViolations");

        adminQcGroup.MapPost("violations", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminCreateViolationRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var action = req.ActionTaken?.Trim();
            if (action is not ("Warning" or "Suspension" or "PermanentBan"))
            {
                return Results.BadRequest(new { message = "ActionTaken must be 'Warning', 'Suspension', or 'PermanentBan'." });
            }

            var seller = await db.Sellers.FirstOrDefaultAsync(s => s.Id == req.SellerId);
            if (seller == null)
            {
                return Results.NotFound(new { message = $"Seller #{req.SellerId} not found." });
            }

            var now = DateTime.UtcNow;
            var v = new DbSellerViolation
            {
                SellerId = seller.Id,
                ProductId = req.ProductId,
                ViolationType = req.ViolationType.Trim(),
                Severity = req.Severity.Trim(),
                Description = req.Description.Trim(),
                EvidenceUrl = string.IsNullOrWhiteSpace(req.EvidenceUrl) ? null : req.EvidenceUrl.Trim(),
                ActionTaken = action,
                AppealStatus = "None",
                RecordedByUserId = adminId.Value,
                CreatedAt = now
            };

            await db.SellerViolations.AddAsync(v);

            if (action == "Suspension")
            {
                seller.Status = "Suspended";
                seller.SuspendedAt = now;
                seller.SuspensionReason = req.Description.Trim();
                seller.UpdatedAt = now;
            }
            else if (action == "PermanentBan")
            {
                seller.Status = "Banned";
                seller.SuspendedAt = now;
                seller.SuspensionReason = req.Description.Trim();
                seller.UpdatedAt = now;
            }

            await db.SaveChangesAsync();

            var hydrated = await db.SellerViolations
                .AsNoTracking()
                .Include(x => x.Seller)
                .Include(x => x.Product)
                .FirstAsync(x => x.Id == v.Id);

            return Results.Created($"/api/admin/marketplace/violations", SellerViolationDto.FromEntity(hydrated));
        })
        .WithName("AdminCreateSellerViolation");

        adminQcGroup.MapPost("violations/{id:int}/appeal-review", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminReviewAppealRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var decision = req.Decision?.Trim();
            if (!string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "Reject", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Decision must be 'Approve' or 'Reject'." });
            }

            var note = req.ResolutionNote?.Trim() ?? string.Empty;
            if (note.Length < 5)
            {
                return Results.BadRequest(new { message = "ResolutionNote (min 5 characters) is required." });
            }

            var now = DateTime.UtcNow;

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var violation = await db.SellerViolations
                    .Include(v => v.Seller)
                    .Include(v => v.Product)
                    .FirstOrDefaultAsync(v => v.Id == id);

                if (violation == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"Violation #{id} not found." });
                }

                if (!string.Equals(violation.AppealStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new { message = $"Only violations with 'Pending' appeal can be reviewed (current: '{violation.AppealStatus}')." });
                }

                violation.AppealReviewedByUserId = adminId.Value;
                violation.AppealReviewedAt = now;
                violation.AppealResolutionNote = note;

                if (string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase))
                {
                    violation.AppealStatus = "Approved";
                    violation.ActionTaken = "Dismissed";
                    violation.ResolvedAt = now;

                    if (violation.Seller != null && violation.Seller.Status == "Suspended")
                    {
                        bool otherBlockingViolation = await db.SellerViolations.AnyAsync(v =>
                            v.SellerId == violation.SellerId &&
                            v.Id != violation.Id &&
                            (v.ActionTaken == "Suspension" || v.ActionTaken == "PermanentBan") &&
                            v.AppealStatus != "Approved");

                        if (!otherBlockingViolation)
                        {
                            violation.Seller.Status = "Approved";
                            violation.Seller.SuspendedAt = null;
                            violation.Seller.SuspensionReason = null;
                            violation.Seller.UpdatedAt = now;
                        }
                    }
                }
                else
                {
                    violation.AppealStatus = "Rejected";
                }

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                return Results.Ok(SellerViolationDto.FromEntity(violation));
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("AdminReviewSellerAppeal");

        adminQcGroup.MapGet("sellers/{sellerId:int}/performance", async (
            int sellerId,
            [FromServices] PokemonDbContext db,
            [FromServices] IConfiguration config) =>
        {
            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.Id == sellerId);
            if (seller == null)
            {
                return Results.NotFound(new { message = $"Seller #{sellerId} not found." });
            }

            var perf = await QualityControlService.ComputeSellerPerformanceAsync(db, seller, config);
            return Results.Ok(perf);
        })
        .WithName("AdminGetSellerPerformance");

        return routes;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
