using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Services;

public sealed class ComputedSellerGroup
{
    public int? SellerId { get; init; }
    public string SourceType { get; init; } = "Official";
    public string SellerName { get; init; } = MarketplaceOrderService.OfficialSellerName;
    public string? SellerSlug { get; init; }
    public decimal Subtotal { get; init; }
    public decimal ShippingFee { get; init; }
    public decimal FreeShippingThreshold { get; init; }
    public bool IsFreeShippingUnlocked { get; init; }
    public decimal AmountNeededForFreeShipping { get; init; }
    public decimal TotalAmount { get; init; }
    public List<DbCartItem> CartItems { get; init; } = new();
}

public static class MarketplaceOrderService
{
    public const string OfficialSellerName = "PokémonLife Official Store";

    public static List<ComputedSellerGroup> GroupCartItemsBySeller(
        IEnumerable<DbCartItem> cartItems,
        decimal standardShippingFee,
        decimal freeShippingThreshold)
    {
        var grouped = cartItems
            .Where(ci => ci.Product != null)
            .GroupBy(ci => ci.Product!.SellerId)
            .OrderBy(g => g.Key.HasValue ? 1 : 0)
            .ThenBy(g => g.Key ?? 0);

        var result = new List<ComputedSellerGroup>();
        foreach (var grp in grouped)
        {
            var list = grp.OrderBy(i => i.ProductId).ThenBy(i => i.SizeKey).ToList();
            var firstProd = list[0].Product!;
            var sellerId = grp.Key;
            var sourceType = sellerId.HasValue ? "Marketplace" : "Official";
            var sellerName = sellerId.HasValue && firstProd.Seller != null
                ? firstProd.Seller.ShopName
                : OfficialSellerName;
            var sellerSlug = sellerId.HasValue ? firstProd.Seller?.Slug : null;

            decimal subtotal = list.Sum(i => CustomCardPricingService.ResolveCartItemUnitPrice(i) * i.Quantity);
            bool freeUnlocked = subtotal >= freeShippingThreshold && subtotal > 0m;
            decimal shippingFee = (freeUnlocked || subtotal == 0m) ? 0m : standardShippingFee;
            decimal needed = freeUnlocked ? 0m : Math.Max(0m, freeShippingThreshold - subtotal);

            result.Add(new ComputedSellerGroup
            {
                SellerId = sellerId,
                SourceType = sourceType,
                SellerName = sellerName,
                SellerSlug = sellerSlug,
                Subtotal = subtotal,
                ShippingFee = shippingFee,
                FreeShippingThreshold = freeShippingThreshold,
                IsFreeShippingUnlocked = freeUnlocked,
                AmountNeededForFreeShipping = needed,
                TotalAmount = subtotal + shippingFee,
                CartItems = list
            });
        }

        return result;
    }

    public static bool IsValidTransition(string currentStatus, string targetStatus)
    {
        if (string.Equals(currentStatus, "Pending", StringComparison.OrdinalIgnoreCase))
        {
            return string.Equals(targetStatus, "Confirmed", StringComparison.OrdinalIgnoreCase)
                || string.Equals(targetStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
        }

        if (string.Equals(currentStatus, "Confirmed", StringComparison.OrdinalIgnoreCase))
        {
            return string.Equals(targetStatus, "Shipped", StringComparison.OrdinalIgnoreCase)
                || string.Equals(targetStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
        }

        if (string.Equals(currentStatus, "Shipped", StringComparison.OrdinalIgnoreCase))
        {
            return string.Equals(targetStatus, "Delivered", StringComparison.OrdinalIgnoreCase);
        }

        return false;
    }

    public static string NormalizeStatus(string status)
    {
        if (string.Equals(status, "Confirmed", StringComparison.OrdinalIgnoreCase)) return "Confirmed";
        if (string.Equals(status, "Shipped", StringComparison.OrdinalIgnoreCase)) return "Shipped";
        if (string.Equals(status, "Delivered", StringComparison.OrdinalIgnoreCase)) return "Delivered";
        if (string.Equals(status, "Cancelled", StringComparison.OrdinalIgnoreCase)) return "Cancelled";
        return "Pending";
    }

    public static async Task RestoreStockForOrderItemsAsync(
        PokemonDbContext db,
        IEnumerable<DbOrderItem> items,
        DateTime now)
    {
        foreach (var item in items)
        {
            if (item.ProductId.HasValue)
            {
                await db.Database.ExecuteSqlRawAsync(
                    @"UPDATE Products
                      SET StockQuantity = StockQuantity + {0},
                          IsInStock = CASE WHEN (StockQuantity + {0}) > 0 THEN 1 ELSE 0 END,
                          UpdatedAt = {1}
                      WHERE Id = {2};",
                    item.Quantity, now, item.ProductId.Value);
            }
        }
    }

    /// <summary>
    /// Đồng bộ lại trạng thái và tổng tiền của Parent Order dựa trên các SellerOrders con.
    /// - Nếu toàn bộ SellerOrders bị Cancelled -> Parent = Cancelled và giữ nguyên snapshot tổng tiền ban đầu.
    /// - Nếu còn SellerOrders hoạt động -> tính tổng Subtotal/ShippingFee/TotalAmount theo các SellerOrder chưa hủy,
    ///   và suy ra OrderStatus theo tiến độ thấp nhất trong nhóm đang hoạt động (Pending -> Confirmed -> Shipped -> Delivered).
    /// </summary>
    public static void RecalculateParentOrderFromSellerOrders(DbOrder parentOrder, DateTime now)
    {
        var allSubs = parentOrder.SellerOrders;
        if (allSubs == null || allSubs.Count == 0)
        {
            return;
        }

        var activeSubs = allSubs
            .Where(so => !string.Equals(so.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
            .ToList();

        if (activeSubs.Count == 0)
        {
            parentOrder.OrderStatus = "Cancelled";
            parentOrder.CancelledAt ??= allSubs.Max(s => s.CancelledAt) ?? now;
            if (string.IsNullOrWhiteSpace(parentOrder.CancellationReason))
            {
                parentOrder.CancellationReason = allSubs
                    .Select(s => s.CancellationReason)
                    .FirstOrDefault(r => !string.IsNullOrWhiteSpace(r))
                    ?? "All seller sub-orders were cancelled.";
            }
            parentOrder.UpdatedAt = now;
            return;
        }

        // Cập nhật số tiền phải thanh toán (chỉ tính phần sub-orders còn hiệu lực)
        parentOrder.Subtotal = activeSubs.Sum(s => s.Subtotal);
        parentOrder.ShippingFee = activeSubs.Sum(s => s.ShippingFee);
        parentOrder.TotalAmount = parentOrder.Subtotal + parentOrder.ShippingFee;

        // Suy ra OrderStatus theo tiến độ thấp nhất của các sub-order đang chạy
        static int StatusRank(string st) => st switch
        {
            "Pending" => 0,
            "Confirmed" => 1,
            "Shipped" => 2,
            "Delivered" => 3,
            _ => 0
        };

        var minRank = activeSubs.Min(s => StatusRank(s.OrderStatus));
        parentOrder.OrderStatus = minRank switch
        {
            3 => "Delivered",
            2 => "Shipped",
            1 => "Confirmed",
            _ => "Pending"
        };

        parentOrder.UpdatedAt = now;
    }
}
