using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace AspireApp1.Server.Services;

public sealed class VoucherEvaluationResult
{
    public bool IsValid { get; init; }
    public string? ErrorMessage { get; init; }
    public DbVoucher? Voucher { get; init; }
    public decimal TotalDiscount { get; init; }
    public Dictionary<string, decimal> GroupDiscountByKey { get; init; } = new();

    public static string GetGroupKey(int? sellerId) => sellerId.HasValue ? $"S:{sellerId.Value}" : "OFFICIAL";
}

public static class VoucherService
{
    public static async Task<VoucherEvaluationResult> EvaluateForCartGroupsAsync(
        PokemonDbContext db,
        int userId,
        string? rawCode,
        IReadOnlyList<ComputedSellerGroup> groups,
        DateTime nowUtc)
    {
        var code = rawCode?.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code))
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = "Voucher code is required." };
        }

        var voucher = await db.Vouchers
            .Include(v => v.Seller)
            .FirstOrDefaultAsync(v => v.Code == code);

        if (voucher == null)
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = $"Voucher code '{code}' was not found." };
        }

        if (!voucher.IsActive)
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = $"Voucher '{code}' is currently inactive." };
        }

        if (voucher.StartsAt.HasValue && nowUtc < voucher.StartsAt.Value)
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = $"Voucher '{code}' is not active until {voucher.StartsAt.Value:yyyy-MM-dd}." };
        }

        if (voucher.ExpiresAt.HasValue && nowUtc > voucher.ExpiresAt.Value)
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = $"Voucher '{code}' has expired." };
        }

        if (voucher.UsageLimit.HasValue && voucher.UsedCount >= voucher.UsageLimit.Value)
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = $"Voucher '{code}' has reached its redemption limit." };
        }

        // One-time redemption per customer account
        var alreadyRedeemed = await db.VoucherRedemptions
            .AnyAsync(r => r.VoucherId == voucher.Id && r.UserId == userId);
        if (alreadyRedeemed)
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = $"You have already used voucher '{code}'." };
        }

        // Filter eligible SellerGroups based on Voucher Scope
        var eligibleGroups = voucher.ScopeType switch
        {
            "Official" => groups.Where(g => g.SellerId == null).ToList(),
            "Marketplace" when voucher.SellerId.HasValue => groups.Where(g => g.SellerId == voucher.SellerId.Value).ToList(),
            "All" => groups.ToList(),
            _ => new List<ComputedSellerGroup>()
        };

        if (eligibleGroups.Count == 0)
        {
            var targetDesc = voucher.ScopeType == "Official"
                ? "Official PokémonLife Store items"
                : voucher.Seller != null ? $"items from {voucher.Seller.ShopName}" : "matching items";
            return new VoucherEvaluationResult
            {
                IsValid = false,
                ErrorMessage = $"Voucher '{code}' applies only to {targetDesc}, which are not in your cart."
            };
        }

        decimal eligibleSubtotal = eligibleGroups.Sum(g => g.Subtotal);
        if (eligibleSubtotal < voucher.MinOrderSubtotal)
        {
            return new VoucherEvaluationResult
            {
                IsValid = false,
                ErrorMessage = $"Minimum eligible subtotal of ${voucher.MinOrderSubtotal:0.00} is required for '{code}' (current: ${eligibleSubtotal:0.00})."
            };
        }

        decimal rawDiscount = string.Equals(voucher.DiscountType, "Percent", StringComparison.OrdinalIgnoreCase)
            ? decimal.Round(eligibleSubtotal * voucher.DiscountValue / 100m, 2, MidpointRounding.AwayFromZero)
            : voucher.DiscountValue;

        if (voucher.MaxDiscountAmount.HasValue && rawDiscount > voucher.MaxDiscountAmount.Value)
        {
            rawDiscount = voucher.MaxDiscountAmount.Value;
        }

        decimal totalDiscount = Math.Min(eligibleSubtotal, Math.Max(0m, rawDiscount));
        if (totalDiscount <= 0m)
        {
            return new VoucherEvaluationResult { IsValid = false, ErrorMessage = "Voucher produces $0.00 discount on this cart." };
        }

        // Allocate discount cleanly across eligible seller groups
        var map = new Dictionary<string, decimal>();
        decimal remaining = totalDiscount;
        for (int i = 0; i < eligibleGroups.Count; i++)
        {
            var grp = eligibleGroups[i];
            decimal alloc = (i == eligibleGroups.Count - 1)
                ? remaining
                : decimal.Round(totalDiscount * (grp.Subtotal / eligibleSubtotal), 2, MidpointRounding.AwayFromZero);
            alloc = Math.Min(grp.Subtotal, Math.Max(0m, Math.Min(remaining, alloc)));
            map[VoucherEvaluationResult.GetGroupKey(grp.SellerId)] = alloc;
            remaining -= alloc;
        }

        return new VoucherEvaluationResult
        {
            IsValid = true,
            Voucher = voucher,
            TotalDiscount = totalDiscount - remaining,
            GroupDiscountByKey = map
        };
    }
}
