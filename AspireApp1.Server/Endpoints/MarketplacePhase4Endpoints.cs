using System;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class MarketplacePhase4Endpoints
{
    public static IEndpointRouteBuilder MapMarketplacePhase4Api(this IEndpointRouteBuilder routes)
    {
        // =====================================================================
        // 1. SELLER DASHBOARD, LEDGER, COMMISSION RATES & PAYOUTS (/api/seller)
        // =====================================================================
        var sellerFinGroup = routes.MapGroup("api/seller")
            .WithTags("Seller Finance & Dashboard")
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
                    return Results.Json(new { message = "Approved Seller account required." }, statusCode: StatusCodes.Status403Forbidden);
                }
                if (!string.Equals(seller.Status, "Approved", StringComparison.OrdinalIgnoreCase))
                {
                    return Results.Json(new { message = $"Your Seller storefront is '{seller.Status}'." }, statusCode: StatusCodes.Status403Forbidden);
                }

                httpContext.Items["ApprovedSeller"] = seller;
                return await next(ctx);
            });

        sellerFinGroup.MapGet("dashboard", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;

            var balances = await MarketplaceFinanceService.ComputeSellerBalancesAsync(db, seller.Id);

            var productsSummary = new
            {
                total = await db.Products.CountAsync(p => p.SellerId == seller.Id),
                approved = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Approved"),
                pending = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Pending"),
                rejected = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Rejected")
            };

            var ordersSummary = new
            {
                total = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id),
                pending = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Pending"),
                confirmed = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Confirmed"),
                shipped = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Shipped"),
                delivered = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Delivered"),
                cancelled = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Cancelled"),
                awaitingReconciliation = await db.SellerOrders.CountAsync(so =>
                    so.SellerId == seller.Id &&
                    so.OrderStatus == "Delivered" &&
                    so.ReconciliationStatus != "Reconciled" &&
                    so.ReconciliationStatus != "Refunded")
            };

            var recentLedger = await db.SellerLedger
                .AsNoTracking()
                .Where(e => e.SellerId == seller.Id)
                .OrderByDescending(e => e.CreatedAt)
                .ThenByDescending(e => e.Id)
                .Take(5)
                .ToListAsync();

            return Results.Ok(new
            {
                seller = new { seller.Id, seller.ShopName, seller.Slug, seller.Status, seller.PrimaryCategory },
                productsSummary,
                ordersSummary,
                balances,
                recentLedger = recentLedger.Select(SellerLedgerEntryDto.FromEntity).ToList()
            });
        })
        .WithName("GetSellerDashboard")
        .WithSummary("Seller xem tổng quan sản phẩm, đơn hàng và số dư tài chính");

        sellerFinGroup.MapGet("commission-rules", async ([FromServices] PokemonDbContext db) =>
        {
            var rules = await db.CommissionRules
                .AsNoTracking()
                .Where(r => r.IsActive)
                .OrderBy(r => r.CategoryName)
                .ToListAsync();

            return Results.Ok(rules.Select(CommissionRuleDto.FromEntity).ToList());
        })
        .WithName("GetSellerCommissionRules")
        .WithSummary("Seller xem bảng tỷ lệ hoa hồng đang áp dụng theo danh mục");

        sellerFinGroup.MapGet("ledger", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromQuery] string? bucket = "All",
            [FromQuery] string? entryType = "All",
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 25) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.SellerLedger
                .AsNoTracking()
                .Where(e => e.SellerId == seller.Id)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(bucket) && !bucket.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var b = bucket.Trim();
                query = query.Where(e => e.BalanceBucket == b);
            }

            if (!string.IsNullOrWhiteSpace(entryType) && !entryType.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var et = entryType.Trim();
                query = query.Where(e => e.EntryType == et);
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(e => e.CreatedAt)
                .ThenByDescending(e => e.Id)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var balances = await MarketplaceFinanceService.ComputeSellerBalancesAsync(db, seller.Id);

            return Results.Ok(new
            {
                entries = items.Select(SellerLedgerEntryDto.FromEntity).ToList(),
                balances,
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetSellerLedger")
        .WithSummary("Seller xem sổ cái thu nhập, hoa hồng, hoàn tiền và số dư đối soát (chỉ đọc)");

        sellerFinGroup.MapGet("payouts", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromQuery] string? status = "All",
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.SellerPayouts
                .AsNoTracking()
                .Include(p => p.Seller)
                .Where(p => p.SellerId == seller.Id)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = status.Trim();
                query = query.Where(p => p.Status == st);
            }

            var totalCount = await query.CountAsync();
            var payouts = await query
                .OrderByDescending(p => p.RequestedAt)
                .ThenByDescending(p => p.Id)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var balances = await MarketplaceFinanceService.ComputeSellerBalancesAsync(db, seller.Id);

            return Results.Ok(new
            {
                payouts = payouts.Select(SellerPayoutDto.FromEntity).ToList(),
                balances,
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetSellerPayouts")
        .WithSummary("Seller xem lịch sử yêu cầu rút tiền và số dư khả dụng");

        sellerFinGroup.MapPost("payouts", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] SellerCreatePayoutRequest req) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var userId = GetCurrentUserId(httpContext)!.Value;

            if (req.Amount < 1.00m)
            {
                return Results.BadRequest(new { message = "Minimum payout request amount is $1.00." });
            }

            var bankName = req.BankName?.Trim() ?? string.Empty;
            var accNum = req.AccountNumber?.Trim() ?? string.Empty;
            var accHolder = req.AccountHolderName?.Trim() ?? string.Empty;

            if (bankName.Length < 2 || accNum.Length < 4 || accHolder.Length < 2)
            {
                return Results.BadRequest(new { message = "Valid BankName, AccountNumber (min 4 chars), and AccountHolderName are required." });
            }

            var maskedAccount = accNum.Length <= 4
                ? accNum
                : new string('*', accNum.Length - 4) + accNum[^4..];

            var now = DateTime.UtcNow;

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var balances = await MarketplaceFinanceService.ComputeSellerBalancesAsync(db, seller.Id);
                if (req.Amount > balances.AvailableBalance)
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new
                    {
                        message = $"Insufficient withdrawable balance. Available (reconciled): ${balances.AvailableBalance:0.00}; Pending (awaiting COD collection/reconciliation): ${balances.PendingBalance:0.00}."
                    });
                }

                var payoutCode = $"PAY-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
                var payout = new DbSellerPayout
                {
                    PayoutCode = payoutCode,
                    SellerId = seller.Id,
                    Amount = req.Amount,
                    Currency = "USD",
                    Status = "Pending",
                    PayoutMethod = string.IsNullOrWhiteSpace(req.PayoutMethod) ? "BankTransfer" : req.PayoutMethod.Trim(),
                    BankName = bankName,
                    AccountNumberMasked = maskedAccount,
                    AccountHolderName = accHolder,
                    SellerNote = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim(),
                    RequestedAt = now,
                    UpdatedAt = now
                };

                await db.SellerPayouts.AddAsync(payout);
                await db.SaveChangesAsync();

                await db.SellerLedger.AddAsync(new DbSellerLedgerEntry
                {
                    LedgerCode = $"LDG-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                    SellerId = seller.Id,
                    PayoutId = payout.Id,
                    EntryType = "PayoutHold",
                    BalanceBucket = "Available",
                    GrossAmount = 0m,
                    CommissionAmount = 0m,
                    Amount = -req.Amount,
                    Currency = "USD",
                    Description = $"Payout request {payoutCode} held from Available balance ({bankName} {maskedAccount}).",
                    ReferenceCode = payoutCode,
                    IdempotencyKey = $"payout-hold-{payout.Id}",
                    CreatedByUserId = userId,
                    CreatedByRole = "Seller",
                    CreatedAt = now
                });

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                payout.Seller = seller;
                var updatedBalances = await MarketplaceFinanceService.ComputeSellerBalancesAsync(db, seller.Id);

                return Results.Created($"/api/seller/payouts/{payout.Id}", new
                {
                    payout = SellerPayoutDto.FromEntity(payout),
                    balances = updatedBalances
                });
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("CreateSellerPayout")
        .WithSummary("Seller gửi yêu cầu rút tiền từ số dư Available đã đối soát");

        // =====================================================================
        // 2. ADMIN COMMISSION RULES, COD RECONCILIATION, PAYOUTS & LEDGER (/api/admin/marketplace)
        // =====================================================================
        var adminFinGroup = routes.MapGroup("api/admin/marketplace")
            .WithTags("Admin Marketplace Finance")
            .RequireAuthorization("AdminOnly");

        adminFinGroup.MapGet("commission-rules", async ([FromServices] PokemonDbContext db) =>
        {
            var rules = await db.CommissionRules
                .AsNoTracking()
                .OrderBy(r => r.CategoryName)
                .ToListAsync();

            return Results.Ok(rules.Select(CommissionRuleDto.FromEntity).ToList());
        })
        .WithName("AdminGetCommissionRules")
        .WithSummary("Admin xem toàn bộ quy tắc hoa hồng theo danh mục");

        adminFinGroup.MapPut("commission-rules/{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminUpdateCommissionRuleRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (req.CommissionRatePercent < 0m || req.CommissionRatePercent > 50m)
            {
                return Results.BadRequest(new { message = "CommissionRatePercent must be between 0% and 50%." });
            }

            var rule = await db.CommissionRules.FirstOrDefaultAsync(r => r.Id == id);
            if (rule == null)
            {
                return Results.NotFound(new { message = $"Commission rule #{id} not found." });
            }

            rule.CommissionRatePercent = Math.Round(req.CommissionRatePercent, 2, MidpointRounding.AwayFromZero);
            if (req.Description != null)
            {
                rule.Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim();
            }
            rule.IsActive = req.IsActive;
            rule.UpdatedByUserId = adminId;
            rule.UpdatedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();
            return Results.Ok(CommissionRuleDto.FromEntity(rule));
        })
        .WithName("AdminUpdateCommissionRule")
        .WithSummary("Admin chỉnh sửa tỷ lệ hoa hồng của một danh mục Marketplace");

        adminFinGroup.MapGet("reconciliation", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? status = "All",
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 25) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var baseQuery = db.SellerOrders
                .AsNoTracking()
                .Include(so => so.Order)
                .Where(so => so.SellerId != null && so.OrderStatus != "Cancelled");

            var allSubs = await baseQuery.ToListAsync();

            var filtered = allSubs.AsEnumerable();
            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = status.Trim();
                if (string.Equals(st, "Eligible", StringComparison.OrdinalIgnoreCase))
                {
                    filtered = filtered.Where(so =>
                        so.OrderStatus == "Delivered" &&
                        so.PaymentStatus == "Paid" &&
                        so.ReconciliationStatus is "Unreconciled" or "PendingReconciliation");
                }
                else
                {
                    filtered = filtered.Where(so => string.Equals(so.ReconciliationStatus, st, StringComparison.OrdinalIgnoreCase));
                }
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLowerInvariant();
                filtered = filtered.Where(so =>
                    so.SellerOrderCode.ToLowerInvariant().Contains(term) ||
                    so.SellerNameSnapshot.ToLowerInvariant().Contains(term) ||
                    (so.Order != null && so.Order.OrderCode.ToLowerInvariant().Contains(term)));
            }

            var filteredList = filtered
                .OrderByDescending(so => so.UpdatedAt)
                .ToList();

            var paged = filteredList
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(ReconciliationSellerOrderDto.FromEntity)
                .ToList();

            var eligibleList = allSubs.Where(so =>
                so.OrderStatus == "Delivered" &&
                so.PaymentStatus == "Paid" &&
                so.ReconciliationStatus is "Unreconciled" or "PendingReconciliation").ToList();

            return Results.Ok(new
            {
                orders = paged,
                summary = new
                {
                    totalMarketplaceOrders = allSubs.Count,
                    eligibleCount = eligibleList.Count,
                    eligibleNetAmount = eligibleList.Sum(s => s.NetSellerAmount),
                    awaitingDeliveryOrCodCount = allSubs.Count(so =>
                        so.ReconciliationStatus is "Unreconciled" or "PendingReconciliation" &&
                        !(so.OrderStatus == "Delivered" && so.PaymentStatus == "Paid")),
                    reconciledCount = allSubs.Count(so => so.ReconciliationStatus == "Reconciled"),
                    reconciledNetAmount = allSubs.Where(so => so.ReconciliationStatus == "Reconciled").Sum(s => s.NetSellerAmount),
                    refundedCount = allSubs.Count(so => so.ReconciliationStatus == "Refunded")
                },
                totalCount = filteredList.Count,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)filteredList.Count / pageSize))
            });
        })
        .WithName("AdminGetCodReconciliationQueue")
        .WithSummary("Admin xem danh sách đơn Marketplace chờ đối soát COD và đã đối soát");

        adminFinGroup.MapPost("reconciliation/{sellerOrderId:int}", async (
            HttpContext httpContext,
            int sellerOrderId,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminReconcileOrderRequest? req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var now = DateTime.UtcNow;

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var so = await db.SellerOrders
                    .Include(s => s.Order)
                    .Include(s => s.Items)
                    .FirstOrDefaultAsync(s => s.Id == sellerOrderId);

                if (so == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"SellerOrder #{sellerOrderId} not found." });
                }

                var (success, error) = await MarketplaceFinanceService.ReconcileCodAndUnlockFundsAsync(
                    db, so, adminId.Value, req?.Note, now);

                if (!success)
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new { message = error });
                }

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                return Results.Ok(new
                {
                    message = $"SellerOrder '{so.SellerOrderCode}' reconciled. ${so.NetSellerAmount:0.00} unlocked to Available balance.",
                    sellerOrder = ReconciliationSellerOrderDto.FromEntity(so)
                });
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("AdminReconcileSellerOrder")
        .WithSummary("Admin đối soát thu tiền COD thành công và mở khóa tiền về số dư rút được của Seller");

        adminFinGroup.MapGet("payouts", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? status = "All",
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var all = await db.SellerPayouts
                .AsNoTracking()
                .Include(p => p.Seller)
                .OrderByDescending(p => p.RequestedAt)
                .ToListAsync();

            var filtered = all.AsEnumerable();
            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = status.Trim();
                filtered = filtered.Where(p => string.Equals(p.Status, st, StringComparison.OrdinalIgnoreCase));
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLowerInvariant();
                filtered = filtered.Where(p =>
                    p.PayoutCode.ToLowerInvariant().Contains(term) ||
                    p.BankName.ToLowerInvariant().Contains(term) ||
                    p.AccountHolderName.ToLowerInvariant().Contains(term) ||
                    (p.Seller != null && p.Seller.ShopName.ToLowerInvariant().Contains(term)));
            }

            var filteredList = filtered.ToList();
            var paged = filteredList
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(SellerPayoutDto.FromEntity)
                .ToList();

            return Results.Ok(new
            {
                payouts = paged,
                summary = new
                {
                    total = all.Count,
                    pending = all.Count(p => p.Status == "Pending"),
                    approved = all.Count(p => p.Status == "Approved"),
                    paid = all.Count(p => p.Status == "Paid"),
                    rejected = all.Count(p => p.Status == "Rejected"),
                    pendingAmount = all.Where(p => p.Status is "Pending" or "Approved").Sum(p => p.Amount),
                    paidAmount = all.Where(p => p.Status == "Paid").Sum(p => p.Amount)
                },
                totalCount = filteredList.Count,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)filteredList.Count / pageSize))
            });
        })
        .WithName("AdminGetSellerPayouts")
        .WithSummary("Admin xem danh sách yêu cầu rút tiền của tất cả Seller");

        adminFinGroup.MapPost("payouts/{id:int}/review", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminReviewPayoutRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var decision = req.Decision?.Trim();
            if (!string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "MarkPaid", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "Reject", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Decision must be 'Approve', 'MarkPaid', or 'Reject'." });
            }

            var now = DateTime.UtcNow;

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var payout = await db.SellerPayouts
                    .Include(p => p.Seller)
                    .FirstOrDefaultAsync(p => p.Id == id);

                if (payout == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"Payout #{id} not found." });
                }

                if (string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase))
                {
                    if (payout.Status != "Pending")
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = $"Only 'Pending' payouts can be Approved (current: '{payout.Status}')." });
                    }
                    payout.Status = "Approved";
                    payout.ReviewedByUserId = adminId.Value;
                    payout.ReviewedAt = now;
                    payout.AdminNote = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
                    payout.UpdatedAt = now;
                }
                else if (string.Equals(decision, "MarkPaid", StringComparison.OrdinalIgnoreCase))
                {
                    if (payout.Status is not ("Pending" or "Approved"))
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = $"Cannot mark payout as Paid from status '{payout.Status}'." });
                    }
                    payout.Status = "Paid";
                    payout.ReviewedByUserId ??= adminId.Value;
                    payout.ReviewedAt ??= now;
                    payout.PaidAt = now;
                    payout.TransactionReference = string.IsNullOrWhiteSpace(req.TransactionReference)
                        ? $"TXN-{now:yyyyMMdd}-{payout.Id}"
                        : req.TransactionReference.Trim();
                    if (!string.IsNullOrWhiteSpace(req.Note))
                    {
                        payout.AdminNote = req.Note.Trim();
                    }
                    payout.UpdatedAt = now;
                }
                else // Reject
                {
                    if (payout.Status is not ("Pending" or "Approved"))
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = $"Cannot reject payout in status '{payout.Status}'." });
                    }

                    var reason = string.IsNullOrWhiteSpace(req.RejectionReason) ? null : req.RejectionReason.Trim();
                    if (reason == null || reason.Length < 5)
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = "RejectionReason (min 5 characters) is required when rejecting a payout." });
                    }

                    payout.Status = "Rejected";
                    payout.RejectionReason = reason;
                    payout.ReviewedByUserId = adminId.Value;
                    payout.ReviewedAt = now;
                    payout.AdminNote = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
                    payout.UpdatedAt = now;

                    var releaseKey = $"payout-release-{payout.Id}";
                    if (!await db.SellerLedger.AnyAsync(e => e.IdempotencyKey == releaseKey))
                    {
                        await db.SellerLedger.AddAsync(new DbSellerLedgerEntry
                        {
                            LedgerCode = $"LDG-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                            SellerId = payout.SellerId,
                            PayoutId = payout.Id,
                            EntryType = "PayoutRelease",
                            BalanceBucket = "Available",
                            GrossAmount = 0m,
                            CommissionAmount = 0m,
                            Amount = payout.Amount,
                            Currency = payout.Currency,
                            Description = $"Payout {payout.PayoutCode} rejected ({reason}) — funds released back to Available balance.",
                            ReferenceCode = payout.PayoutCode,
                            IdempotencyKey = releaseKey,
                            CreatedByUserId = adminId.Value,
                            CreatedByRole = "Admin",
                            CreatedAt = now
                        });
                    }
                }

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                return Results.Ok(SellerPayoutDto.FromEntity(payout));
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("AdminReviewSellerPayout")
        .WithSummary("Admin duyệt, xác nhận chuyển khoản hoặc từ chối yêu cầu rút tiền của Seller");

        adminFinGroup.MapGet("sellers/{sellerId:int}/ledger", async (
            int sellerId,
            [FromServices] PokemonDbContext db,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 30) =>
        {
            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.Id == sellerId);
            if (seller == null)
            {
                return Results.NotFound(new { message = $"Seller #{sellerId} not found." });
            }

            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.SellerLedger.AsNoTracking().Where(e => e.SellerId == sellerId);
            var totalCount = await query.CountAsync();
            var entries = await query
                .OrderByDescending(e => e.CreatedAt)
                .ThenByDescending(e => e.Id)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var balances = await MarketplaceFinanceService.ComputeSellerBalancesAsync(db, sellerId);

            return Results.Ok(new
            {
                seller = new { seller.Id, seller.ShopName, seller.Slug, seller.Status },
                balances,
                entries = entries.Select(SellerLedgerEntryDto.FromEntity).ToList(),
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("AdminGetSellerLedger")
        .WithSummary("Admin tra cứu sổ cái và số dư của một Seller");

        adminFinGroup.MapPost("sellers/{sellerId:int}/ledger/adjustment", async (
            HttpContext httpContext,
            int sellerId,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminLedgerAdjustmentRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var bucket = req.BalanceBucket?.Trim();
            if (!string.Equals(bucket, "Available", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(bucket, "Pending", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "BalanceBucket must be 'Available' or 'Pending'." });
            }

            if (req.Amount == 0m)
            {
                return Results.BadRequest(new { message = "Adjustment Amount cannot be zero." });
            }

            var desc = req.Description?.Trim() ?? string.Empty;
            if (desc.Length < 5)
            {
                return Results.BadRequest(new { message = "Description (min 5 characters) is required." });
            }

            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.Id == sellerId);
            if (seller == null)
            {
                return Results.NotFound(new { message = $"Seller #{sellerId} not found." });
            }

            var now = DateTime.UtcNow;
            var entry = new DbSellerLedgerEntry
            {
                LedgerCode = $"LDG-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                SellerId = sellerId,
                EntryType = "AdminAdjustment",
                BalanceBucket = string.Equals(bucket, "Available", StringComparison.OrdinalIgnoreCase) ? "Available" : "Pending",
                GrossAmount = 0m,
                CommissionAmount = 0m,
                Amount = Math.Round(req.Amount, 2, MidpointRounding.AwayFromZero),
                Currency = "USD",
                Description = desc,
                ReferenceCode = string.IsNullOrWhiteSpace(req.ReferenceCode) ? null : req.ReferenceCode.Trim(),
                CreatedByUserId = adminId.Value,
                CreatedByRole = "Admin",
                CreatedAt = now
            };

            await db.SellerLedger.AddAsync(entry);
            await db.SaveChangesAsync();

            var balances = await MarketplaceFinanceService.ComputeSellerBalancesAsync(db, sellerId);
            return Results.Created($"/api/admin/marketplace/sellers/{sellerId}/ledger", new
            {
                entry = SellerLedgerEntryDto.FromEntity(entry),
                balances
            });
        })
        .WithName("AdminCreateSellerLedgerAdjustment")
        .WithSummary("Admin ghi nhận bút toán điều chỉnh hoàn tiền hoặc hoa hồng cho Seller");

        return routes;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
