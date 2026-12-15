using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Services;

public sealed class SellerBalanceSummary
{
    public decimal PendingBalance { get; init; }
    public decimal AvailableBalance { get; init; }
    public decimal PendingPayoutAmount { get; init; }
    public decimal TotalPaidOut { get; init; }
    public decimal TotalGrossSales { get; init; }
    public decimal TotalCommission { get; init; }
    public decimal TotalRefunds { get; init; }
    public decimal TotalAdjustments { get; init; }
    public string Currency { get; init; } = "USD";
}

public static class MarketplaceFinanceService
{
    public const decimal DefaultCommissionRatePercent = 10.00m;

    public static async Task<Dictionary<string, decimal>> GetActiveCommissionRateMapAsync(PokemonDbContext db)
    {
        var rules = await db.CommissionRules
            .AsNoTracking()
            .Where(r => r.IsActive)
            .ToListAsync();

        var map = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
        foreach (var r in rules)
        {
            map[r.CategoryName.Trim()] = r.CommissionRatePercent;
        }
        return map;
    }

    public static decimal ResolveCommissionRate(IReadOnlyDictionary<string, decimal> rateMap, string? category)
    {
        if (!string.IsNullOrWhiteSpace(category) && rateMap.TryGetValue(category.Trim(), out var rate))
        {
            return rate;
        }
        return DefaultCommissionRatePercent;
    }

    public static async Task EnsureCommissionCalculatedForSellerOrderAsync(PokemonDbContext db, DbSellerOrder so)
    {
        if (so.SellerId == null)
        {
            so.CommissionAmount = 0m;
            so.NetSellerAmount = so.Subtotal;
            if (string.IsNullOrWhiteSpace(so.ReconciliationStatus) || so.ReconciliationStatus == "Unreconciled")
            {
                so.ReconciliationStatus = "Official";
            }
            return;
        }

        if (so.NetSellerAmount > 0m || so.Subtotal == 0m)
        {
            return;
        }

        var rateMap = await GetActiveCommissionRateMapAsync(db);
        decimal totalComm = 0m;

        foreach (var item in so.Items)
        {
            if (string.IsNullOrWhiteSpace(item.CategorySnapshot) && item.ProductId.HasValue)
            {
                item.CategorySnapshot = await db.Products
                    .Where(p => p.Id == item.ProductId.Value)
                    .Select(p => p.Category)
                    .FirstOrDefaultAsync();
            }

            if (item.CommissionRateSnapshot <= 0m)
            {
                item.CommissionRateSnapshot = ResolveCommissionRate(rateMap, item.CategorySnapshot);
            }

            if (item.CommissionAmount <= 0m && item.LineTotal > 0m)
            {
                item.CommissionAmount = Math.Round(
                    item.LineTotal * item.CommissionRateSnapshot / 100m,
                    2,
                    MidpointRounding.AwayFromZero);
            }

            totalComm += item.CommissionAmount;
        }

        so.CommissionAmount = totalComm;
        so.NetSellerAmount = Math.Max(0m, so.Subtotal - totalComm);
    }

    public static async Task RecordDeliveredPendingSettlementAsync(
        PokemonDbContext db,
        DbSellerOrder so,
        DateTime now)
    {
        if (so.SellerId == null || !string.Equals(so.OrderStatus, "Delivered", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        await EnsureCommissionCalculatedForSellerOrderAsync(db, so);
        if (so.NetSellerAmount <= 0m)
        {
            return;
        }

        var idempKey = $"pending-so-{so.Id}";
        if (await db.SellerLedger.AnyAsync(e => e.IdempotencyKey == idempKey))
        {
            return;
        }

        await db.SellerLedger.AddAsync(new DbSellerLedgerEntry
        {
            LedgerCode = $"LDG-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
            SellerId = so.SellerId.Value,
            SellerOrderId = so.Id,
            EntryType = "PendingCredit",
            BalanceBucket = "Pending",
            GrossAmount = so.Subtotal,
            CommissionAmount = so.CommissionAmount,
            Amount = so.NetSellerAmount,
            Currency = so.Currency,
            Description = $"Order {so.SellerOrderCode} delivered — awaiting COD collection & reconciliation (commission {so.CommissionAmount:0.00} {so.Currency}).",
            ReferenceCode = so.SellerOrderCode,
            IdempotencyKey = idempKey,
            CreatedByRole = "System",
            CreatedAt = now
        });

        if (string.Equals(so.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase) &&
            string.Equals(so.ReconciliationStatus, "Unreconciled", StringComparison.OrdinalIgnoreCase))
        {
            so.ReconciliationStatus = "PendingReconciliation";
        }
    }

    public static Task OnSellerOrderPaidAsync(DbSellerOrder so, DateTime now)
    {
        if (so.SellerId == null || string.Equals(so.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return Task.CompletedTask;
        }

        if (string.Equals(so.ReconciliationStatus, "Unreconciled", StringComparison.OrdinalIgnoreCase))
        {
            so.ReconciliationStatus = "PendingReconciliation";
            so.UpdatedAt = now;
        }

        return Task.CompletedTask;
    }

    public static async Task<(bool Success, string? Error)> ReconcileCodAndUnlockFundsAsync(
        PokemonDbContext db,
        DbSellerOrder so,
        int adminUserId,
        string? note,
        DateTime now)
    {
        if (so.SellerId == null)
        {
            return (false, "Official Store orders do not settle into third-party Seller ledger.");
        }

        if (!string.Equals(so.OrderStatus, "Delivered", StringComparison.OrdinalIgnoreCase))
        {
            return (false, $"Sub-order '{so.SellerOrderCode}' must be 'Delivered' before COD reconciliation (current: '{so.OrderStatus}').");
        }

        if (!string.Equals(so.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase))
        {
            return (false, $"COD payment must be collected ('Paid') before funds can become withdrawable (current PaymentStatus: '{so.PaymentStatus}').");
        }

        if (string.Equals(so.ReconciliationStatus, "Reconciled", StringComparison.OrdinalIgnoreCase))
        {
            return (false, $"Sub-order '{so.SellerOrderCode}' has already been reconciled.");
        }

        if (string.Equals(so.ReconciliationStatus, "Refunded", StringComparison.OrdinalIgnoreCase))
        {
            return (false, $"Sub-order '{so.SellerOrderCode}' was refunded and cannot be reconciled.");
        }

        await RecordDeliveredPendingSettlementAsync(db, so, now);
        await db.SaveChangesAsync();

        var relKey = $"reconcile-rel-{so.Id}";
        var avlKey = $"reconcile-avl-{so.Id}";

        if (!await db.SellerLedger.AnyAsync(e => e.IdempotencyKey == avlKey))
        {
            if (so.NetSellerAmount > 0m)
            {
                await db.SellerLedger.AddAsync(new DbSellerLedgerEntry
                {
                    LedgerCode = $"LDG-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                    SellerId = so.SellerId.Value,
                    SellerOrderId = so.Id,
                    EntryType = "ReconciliationReleasePending",
                    BalanceBucket = "Pending",
                    GrossAmount = 0m,
                    CommissionAmount = 0m,
                    Amount = -so.NetSellerAmount,
                    Currency = so.Currency,
                    Description = $"Released pending settlement for {so.SellerOrderCode} upon COD reconciliation.",
                    ReferenceCode = so.SellerOrderCode,
                    IdempotencyKey = relKey,
                    CreatedByUserId = adminUserId,
                    CreatedByRole = "Admin",
                    CreatedAt = now
                });

                await db.SellerLedger.AddAsync(new DbSellerLedgerEntry
                {
                    LedgerCode = $"LDG-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                    SellerId = so.SellerId.Value,
                    SellerOrderId = so.Id,
                    EntryType = "ReconciliationAvailableCredit",
                    BalanceBucket = "Available",
                    GrossAmount = so.Subtotal,
                    CommissionAmount = so.CommissionAmount,
                    Amount = so.NetSellerAmount,
                    Currency = so.Currency,
                    Description = $"COD payment reconciled for {so.SellerOrderCode} — funds now withdrawable.",
                    ReferenceCode = so.SellerOrderCode,
                    IdempotencyKey = avlKey,
                    CreatedByUserId = adminUserId,
                    CreatedByRole = "Admin",
                    CreatedAt = now
                });
            }
        }

        so.ReconciliationStatus = "Reconciled";
        so.ReconciledAt = now;
        so.ReconciledByUserId = adminUserId;
        so.ReconciliationNote = string.IsNullOrWhiteSpace(note) ? "COD payment verified and reconciled." : note.Trim();
        so.UpdatedAt = now;

        return (true, null);
    }

    public static async Task OnSellerOrderRefundedAsync(
        PokemonDbContext db,
        DbSellerOrder so,
        int? adminUserId,
        DateTime now)
    {
        if (so.SellerId == null || string.Equals(so.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var refundKey = $"refund-so-{so.Id}";
        if (await db.SellerLedger.AnyAsync(e => e.IdempotencyKey == refundKey))
        {
            return;
        }

        await EnsureCommissionCalculatedForSellerOrderAsync(db, so);
        bool wasReconciled = string.Equals(so.ReconciliationStatus, "Reconciled", StringComparison.OrdinalIgnoreCase);
        bool hadPendingCredit = await db.SellerLedger.AnyAsync(e => e.IdempotencyKey == $"pending-so-{so.Id}");

        if (so.NetSellerAmount > 0m && (wasReconciled || hadPendingCredit))
        {
            await db.SellerLedger.AddAsync(new DbSellerLedgerEntry
            {
                LedgerCode = $"LDG-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                SellerId = so.SellerId.Value,
                SellerOrderId = so.Id,
                EntryType = wasReconciled ? "RefundClawbackAvailable" : "RefundReversalPending",
                BalanceBucket = wasReconciled ? "Available" : "Pending",
                GrossAmount = -so.Subtotal,
                CommissionAmount = -so.CommissionAmount,
                Amount = -so.NetSellerAmount,
                Currency = so.Currency,
                Description = $"Order {so.SellerOrderCode} marked Refunded — reversed net seller earnings ({so.NetSellerAmount:0.00} {so.Currency}) and commission ({so.CommissionAmount:0.00}).",
                ReferenceCode = so.SellerOrderCode,
                IdempotencyKey = refundKey,
                CreatedByUserId = adminUserId,
                CreatedByRole = adminUserId.HasValue ? "Admin" : "System",
                CreatedAt = now
            });
        }

        so.ReconciliationStatus = "Refunded";
        so.UpdatedAt = now;
    }

    public static async Task<SellerBalanceSummary> ComputeSellerBalancesAsync(PokemonDbContext db, int sellerId)
    {
        var entries = await db.SellerLedger
            .AsNoTracking()
            .Where(e => e.SellerId == sellerId)
            .ToListAsync();

        var payouts = await db.SellerPayouts
            .AsNoTracking()
            .Where(p => p.SellerId == sellerId)
            .ToListAsync();

        decimal pendingBalance = entries
            .Where(e => string.Equals(e.BalanceBucket, "Pending", StringComparison.OrdinalIgnoreCase))
            .Sum(e => e.Amount);

        decimal availableBalance = entries
            .Where(e => string.Equals(e.BalanceBucket, "Available", StringComparison.OrdinalIgnoreCase))
            .Sum(e => e.Amount);

        decimal pendingPayoutAmount = payouts
            .Where(p => p.Status is "Pending" or "Approved")
            .Sum(p => p.Amount);

        decimal totalPaidOut = payouts
            .Where(p => p.Status == "Paid")
            .Sum(p => p.Amount);

        decimal totalGross = entries
            .Where(e => e.EntryType == "PendingCredit")
            .Sum(e => e.GrossAmount);

        decimal totalCommission = entries
            .Where(e => e.EntryType == "PendingCredit")
            .Sum(e => e.CommissionAmount)
            + entries
            .Where(e => e.EntryType is "RefundReversalPending" or "RefundClawbackAvailable")
            .Sum(e => e.CommissionAmount);

        decimal totalRefunds = entries
            .Where(e => e.EntryType is "RefundReversalPending" or "RefundClawbackAvailable")
            .Sum(e => Math.Abs(e.Amount));

        decimal totalAdjustments = entries
            .Where(e => e.EntryType == "AdminAdjustment")
            .Sum(e => e.Amount);

        return new SellerBalanceSummary
        {
            PendingBalance = pendingBalance,
            AvailableBalance = availableBalance,
            PendingPayoutAmount = pendingPayoutAmount,
            TotalPaidOut = totalPaidOut,
            TotalGrossSales = totalGross,
            TotalCommission = totalCommission,
            TotalRefunds = totalRefunds,
            TotalAdjustments = totalAdjustments,
            Currency = "USD"
        };
    }
}
