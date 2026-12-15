using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Services;

public sealed class QualityControlThresholds
{
    public bool AutoSuspendOnLowOrders { get; init; } = false;
    public int MinimumOrdersBeforeWatchlist { get; init; } = 5;
    public double WatchlistScoreThreshold { get; init; } = 70.0;
    public double AtRiskScoreThreshold { get; init; } = 50.0;
    public int OnTimeShippingTargetHours { get; init; } = 48;
    public double WeightRating { get; init; } = 35.0;
    public double WeightOnTimeShipping { get; init; } = 30.0;
    public double WeightLowCancellation { get; init; } = 20.0;
    public double WeightLowComplaint { get; init; } = 15.0;
}

public sealed class SellerPerformanceMetricsDto
{
    public int SellerId { get; init; }
    public string ShopName { get; init; } = string.Empty;
    public string SellerStatus { get; init; } = "Approved";
    public double AverageRating { get; init; }
    public int TotalReviews { get; init; }
    public double PerformanceScore { get; init; }
    public string HealthStanding { get; init; } = "Healthy"; // Healthy | InsufficientData | Watchlist | AtRisk | Suspended
    public int TotalOrders { get; init; }
    public int DeliveredOrders { get; init; }
    public int ShippedOrders { get; init; }
    public int OnTimeShippedOrders { get; init; }
    public double OnTimeShippingRate { get; init; }
    public int SellerCancelledOrders { get; init; }
    public double SellerCancellationRate { get; init; }
    public int TotalReports { get; init; }
    public int ConfirmedComplaints { get; init; }
    public double ComplaintRate { get; init; }
    public int ActiveViolations { get; init; }
    public QualityControlThresholds Thresholds { get; init; } = new();
}

public static class QualityControlService
{
    public static QualityControlThresholds LoadThresholds(IConfiguration config)
    {
        var section = config.GetSection("MarketplaceSettings:QualityControl");
        return new QualityControlThresholds
        {
            AutoSuspendOnLowOrders = section.GetValue<bool?>("AutoSuspendOnLowOrders") ?? false,
            MinimumOrdersBeforeWatchlist = section.GetValue<int?>("MinimumOrdersBeforeWatchlist") ?? 5,
            WatchlistScoreThreshold = section.GetValue<double?>("WatchlistScoreThreshold") ?? 70.0,
            AtRiskScoreThreshold = section.GetValue<double?>("AtRiskScoreThreshold") ?? 50.0,
            OnTimeShippingTargetHours = section.GetValue<int?>("OnTimeShippingTargetHours") ?? 48,
            WeightRating = section.GetValue<double?>("WeightRating") ?? 35.0,
            WeightOnTimeShipping = section.GetValue<double?>("WeightOnTimeShipping") ?? 30.0,
            WeightLowCancellation = section.GetValue<double?>("WeightLowCancellation") ?? 20.0,
            WeightLowComplaint = section.GetValue<double?>("WeightLowComplaint") ?? 15.0
        };
    }

    public static async Task RecalculateProductRatingAsync(PokemonDbContext db, int productId)
    {
        var ratings = await db.SellerReviews
            .Where(r => r.ProductId == productId && r.IsVisible)
            .Select(r => r.Rating)
            .ToListAsync();

        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == productId);
        if (product == null) return;

        if (ratings.Count > 0)
        {
            product.ReviewCount = ratings.Count;
            product.Rating = Math.Round(ratings.Average(), 2);
            product.UpdatedAt = DateTime.UtcNow;
        }
    }

    public static async Task<SellerPerformanceMetricsDto> ComputeSellerPerformanceAsync(
        PokemonDbContext db,
        DbSeller seller,
        IConfiguration config)
    {
        var cfg = LoadThresholds(config);

        var subOrders = await db.SellerOrders
            .AsNoTracking()
            .Where(so => so.SellerId == seller.Id)
            .Select(so => new
            {
                so.OrderStatus,
                so.CancelledBy,
                so.ConfirmedAt,
                so.ShippedAt,
                so.CreatedAt
            })
            .ToListAsync();

        int totalOrders = subOrders.Count;
        int deliveredOrders = subOrders.Count(s => s.OrderStatus == "Delivered");
        var shipped = subOrders.Where(s => s.ShippedAt.HasValue).ToList();
        int shippedOrders = shipped.Count;
        int onTimeShipped = shipped.Count(s =>
        {
            var baseline = s.ConfirmedAt ?? s.CreatedAt;
            return (s.ShippedAt!.Value - baseline).TotalHours <= cfg.OnTimeShippingTargetHours;
        });

        double onTimeRate = shippedOrders == 0
            ? 100.0
            : Math.Round(onTimeShipped * 100.0 / shippedOrders, 1);

        int sellerCancelled = subOrders.Count(s =>
            s.OrderStatus == "Cancelled" &&
            string.Equals(s.CancelledBy, "Seller", StringComparison.OrdinalIgnoreCase));

        double cancelRate = totalOrders == 0
            ? 0.0
            : Math.Round(sellerCancelled * 100.0 / totalOrders, 1);

        var reviews = await db.SellerReviews
            .AsNoTracking()
            .Where(r => r.SellerId == seller.Id && r.IsVisible)
            .Select(r => r.Rating)
            .ToListAsync();

        int totalReviews = reviews.Count;
        double avgRating = totalReviews == 0 ? 5.0 : Math.Round(reviews.Average(), 2);

        var reports = await db.ProductReports
            .AsNoTracking()
            .Where(r => r.SellerId == seller.Id)
            .Select(r => r.Status)
            .ToListAsync();

        int totalReports = reports.Count;
        int confirmedComplaints = reports.Count(st => st == "ResolvedActionTaken");
        double complaintRate = totalOrders == 0
            ? 0.0
            : Math.Min(100.0, Math.Round(confirmedComplaints * 100.0 / totalOrders, 1));

        int activeViolations = await db.SellerViolations
            .AsNoTracking()
            .CountAsync(v =>
                v.SellerId == seller.Id &&
                v.ActionTaken != "Dismissed" &&
                v.AppealStatus != "Approved");

        double ratingComp = (avgRating / 5.0) * cfg.WeightRating;
        double onTimeComp = (onTimeRate / 100.0) * cfg.WeightOnTimeShipping;
        double cancelComp = Math.Max(0.0, 1.0 - (cancelRate / 25.0)) * cfg.WeightLowCancellation;
        double complaintComp = Math.Max(0.0, 1.0 - (complaintRate / 20.0)) * cfg.WeightLowComplaint;

        double perfScore = Math.Clamp(Math.Round(ratingComp + onTimeComp + cancelComp + complaintComp, 1), 0.0, 100.0);

        string standing;
        if (!string.Equals(seller.Status, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            standing = seller.Status;
        }
        else if (totalOrders < cfg.MinimumOrdersBeforeWatchlist)
        {
            // Never auto-suspend or mark AtRisk solely due to a small sample of orders
            standing = "InsufficientData";
        }
        else if (perfScore < cfg.AtRiskScoreThreshold)
        {
            standing = "AtRisk";
        }
        else if (perfScore < cfg.WatchlistScoreThreshold)
        {
            standing = "Watchlist";
        }
        else
        {
            standing = "Healthy";
        }

        return new SellerPerformanceMetricsDto
        {
            SellerId = seller.Id,
            ShopName = seller.ShopName,
            SellerStatus = seller.Status,
            AverageRating = avgRating,
            TotalReviews = totalReviews,
            PerformanceScore = perfScore,
            HealthStanding = standing,
            TotalOrders = totalOrders,
            DeliveredOrders = deliveredOrders,
            ShippedOrders = shippedOrders,
            OnTimeShippedOrders = onTimeShipped,
            OnTimeShippingRate = onTimeRate,
            SellerCancelledOrders = sellerCancelled,
            SellerCancellationRate = cancelRate,
            TotalReports = totalReports,
            ConfirmedComplaints = confirmedComplaints,
            ComplaintRate = complaintRate,
            ActiveViolations = activeViolations,
            Thresholds = cfg
        };
    }
}
