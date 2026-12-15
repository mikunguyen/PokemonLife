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
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class MarketplacePhase3Endpoints
{
    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"
    };

    public static IEndpointRouteBuilder MapMarketplacePhase3Api(this IEndpointRouteBuilder routes)
    {
        // =====================================================================
        // 1. CUSTOMER PARTIAL SUB-ORDER CANCELLATION (/api/orders/{orderId}/seller-orders/{sellerOrderId}/cancel)
        // =====================================================================
        var customerOrderGroup = routes.MapGroup("api/orders")
            .WithTags("Orders & Checkout")
            .RequireAuthorization();

        customerOrderGroup.MapPost("{orderId:int}/seller-orders/{sellerOrderId:int}/cancel", async (
            HttpContext httpContext,
            int orderId,
            int sellerOrderId,
            [FromServices] PokemonDbContext db,
            [FromBody] CancelOrderRequest? req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var cleanReason = string.IsNullOrWhiteSpace(req?.Reason)
                ? "Customer cancelled seller sub-order"
                : req.Reason.Trim();

            var now = DateTime.UtcNow;

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var order = await db.Orders
                    .Include(o => o.Items)
                    .Include(o => o.SellerOrders)
                        .ThenInclude(so => so.Items)
                    .FirstOrDefaultAsync(o => o.Id == orderId && o.UserId == userId.Value);

                if (order == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"Order #{orderId} not found." });
                }

                var subOrder = order.SellerOrders.FirstOrDefault(so => so.Id == sellerOrderId);
                if (subOrder == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"Sub-order #{sellerOrderId} was not found in order #{orderId}." });
                }

                if (!string.Equals(subOrder.OrderStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new
                    {
                        message = $"Sub-order '{subOrder.SellerOrderCode}' cannot be cancelled because its status is '{subOrder.OrderStatus}'. Only 'Pending' sub-orders can be cancelled."
                    });
                }

                subOrder.OrderStatus = "Cancelled";
                subOrder.CancelledAt = now;
                subOrder.CancelledBy = "Customer";
                subOrder.CancellationReason = cleanReason;
                subOrder.UpdatedAt = now;

                await MarketplaceOrderService.RestoreStockForOrderItemsAsync(db, subOrder.Items, now);
                MarketplaceOrderService.RecalculateParentOrderFromSellerOrders(order, now);

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                return Results.Ok(new
                {
                    message = $"Sub-order '{subOrder.SellerOrderCode}' ({subOrder.SellerNameSnapshot}) cancelled and stock restored.",
                    order = OrderResponseDto.FromEntity(order)
                });
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("CancelCustomerSellerOrder")
        .WithSummary("Khách hàng hủy một đơn hàng con (SellerOrder) đang Pending và hoàn kho riêng phần đó");

        // =====================================================================
        // 2. SELLER ORDER FULFILLMENT (/api/seller/orders)
        // =====================================================================
        var sellerOrderGroup = routes.MapGroup("api/seller/orders")
            .WithTags("Seller Orders")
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

        sellerOrderGroup.MapGet("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromQuery] string? orderStatus = "All",
            [FromQuery] string? paymentStatus = "All",
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.SellerOrders
                .AsNoTracking()
                .Include(so => so.Order)
                .Include(so => so.Items)
                .Where(so => so.SellerId == seller.Id)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(orderStatus) && !orderStatus.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = orderStatus.Trim();
                query = query.Where(so => so.OrderStatus == st);
            }

            if (!string.IsNullOrWhiteSpace(paymentStatus) && !paymentStatus.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var ps = paymentStatus.Trim();
                query = query.Where(so => so.PaymentStatus == ps);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                query = query.Where(so =>
                    so.SellerOrderCode.ToLower().Contains(term) ||
                    (so.Order != null && (
                        so.Order.OrderCode.ToLower().Contains(term) ||
                        so.Order.RecipientName.ToLower().Contains(term) ||
                        so.Order.PhoneNumber.ToLower().Contains(term))));
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(so => so.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var summary = new
            {
                total = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id),
                pending = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Pending"),
                confirmed = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Confirmed"),
                shipped = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Shipped"),
                delivered = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Delivered"),
                cancelled = await db.SellerOrders.CountAsync(so => so.SellerId == seller.Id && so.OrderStatus == "Cancelled")
            };

            return Results.Ok(new
            {
                orders = items.Select(SellerOrderForSellerDto.FromEntity).ToList(),
                summary,
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetSellerOrders")
        .WithSummary("Seller xem danh sách các SellerOrder thuộc shop của mình (cô lập hoàn toàn với Seller khác)");

        sellerOrderGroup.MapGet("{sellerOrderId:int}", async (
            HttpContext httpContext,
            int sellerOrderId,
            [FromServices] PokemonDbContext db) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var sub = await db.SellerOrders
                .AsNoTracking()
                .Include(so => so.Order)
                .Include(so => so.Items)
                .FirstOrDefaultAsync(so => so.Id == sellerOrderId && so.SellerId == seller.Id);

            if (sub == null)
            {
                return Results.NotFound(new { message = $"Seller order #{sellerOrderId} was not found in your store." });
            }

            return Results.Ok(SellerOrderForSellerDto.FromEntity(sub));
        })
        .WithName("GetSellerOrderDetail")
        .WithSummary("Seller xem chi tiết một SellerOrder của shop mình");

        sellerOrderGroup.MapPut("{sellerOrderId:int}/status", async (
            HttpContext httpContext,
            int sellerOrderId,
            [FromServices] PokemonDbContext db,
            [FromBody] UpdateSellerOrderStatusRequest req) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var (errorResult, updatedOrder, updatedSub) = await TransitionSellerOrderStatusAsync(
                db,
                orderIdFilter: null,
                sellerOrderId: sellerOrderId,
                sellerIdOwnershipFilter: seller.Id,
                actorRole: "Seller",
                req: req);

            if (errorResult != null) return errorResult;
            return Results.Ok(SellerOrderForSellerDto.FromEntity(updatedSub!));
        })
        .WithName("UpdateSellerOrderStatus")
        .WithSummary("Seller xác nhận, giao vận, hoàn thành hoặc hủy SellerOrder của shop mình (tự đồng bộ Parent Order & tồn kho)");

        // =====================================================================
        // 3. ADMIN SUB-ORDER STATUS MANAGEMENT (/api/admin/orders/{orderId}/seller-orders/{sellerOrderId}/status)
        // =====================================================================
        var adminSubGroup = routes.MapGroup("api/admin/orders")
            .WithTags("Admin Order Management")
            .RequireAuthorization("AdminOnly");

        adminSubGroup.MapPut("{orderId:int}/seller-orders/{sellerOrderId:int}/status", async (
            int orderId,
            int sellerOrderId,
            [FromServices] PokemonDbContext db,
            [FromBody] UpdateSellerOrderStatusRequest req) =>
        {
            var (errorResult, updatedOrder, _) = await TransitionSellerOrderStatusAsync(
                db,
                orderIdFilter: orderId,
                sellerOrderId: sellerOrderId,
                sellerIdOwnershipFilter: null,
                actorRole: "Admin",
                req: req);

            if (errorResult != null) return errorResult;
            return Results.Ok(AdminOrderDetailDto.FromEntity(updatedOrder!));
        })
        .WithName("AdminUpdateSellerOrderStatus")
        .WithSummary("Admin cập nhật trạng thái từng SellerOrder con (Official Store hoặc Marketplace)");

        return routes;
    }

    private static async Task<(IResult? Error, DbOrder? ParentOrder, DbSellerOrder? SubOrder)> TransitionSellerOrderStatusAsync(
        PokemonDbContext db,
        int? orderIdFilter,
        int sellerOrderId,
        int? sellerIdOwnershipFilter,
        string actorRole,
        UpdateSellerOrderStatusRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Status))
        {
            return (Results.BadRequest(new { message = "Status is required." }), null, null);
        }

        var rawTarget = req.Status.Trim();
        if (!ValidStatuses.Contains(rawTarget))
        {
            return (Results.BadRequest(new { message = $"Invalid target order status '{rawTarget}'." }), null, null);
        }

        var targetStatus = MarketplaceOrderService.NormalizeStatus(rawTarget);
        var cleanReason = string.IsNullOrWhiteSpace(req.Reason) ? null : req.Reason.Trim();

        if (targetStatus == "Cancelled" && actorRole == "Seller" && (cleanReason == null || cleanReason.Length < 5))
        {
            return (Results.BadRequest(new { message = "A cancellation reason (min 5 characters) is required when Seller cancels a sub-order." }), null, null);
        }

        var now = DateTime.UtcNow;

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        try
        {
            var subQuery = db.SellerOrders
                .Include(so => so.Items)
                .Include(so => so.Order!)
                    .ThenInclude(o => o.User)
                .Include(so => so.Order!)
                    .ThenInclude(o => o.Items)
                .Include(so => so.Order!)
                    .ThenInclude(o => o.SellerOrders)
                        .ThenInclude(s => s.Items)
                .Where(so => so.Id == sellerOrderId);

            if (orderIdFilter.HasValue)
            {
                subQuery = subQuery.Where(so => so.OrderId == orderIdFilter.Value);
            }

            if (sellerIdOwnershipFilter.HasValue)
            {
                subQuery = subQuery.Where(so => so.SellerId == sellerIdOwnershipFilter.Value);
            }

            var subOrder = await subQuery.FirstOrDefaultAsync();
            if (subOrder == null || subOrder.Order == null)
            {
                await tx.RollbackAsync();
                return (Results.NotFound(new { message = $"Seller order #{sellerOrderId} was not found." }), null, null);
            }

            if (!MarketplaceOrderService.IsValidTransition(subOrder.OrderStatus, targetStatus))
            {
                await tx.RollbackAsync();
                return (Results.BadRequest(new
                {
                    message = $"Cannot transition sub-order '{subOrder.SellerOrderCode}' from '{subOrder.OrderStatus}' to '{targetStatus}'."
                }), null, null);
            }

            subOrder.OrderStatus = targetStatus;
            subOrder.UpdatedAt = now;

            if (targetStatus == "Confirmed")
            {
                subOrder.ConfirmedAt ??= now;
            }
            else if (targetStatus == "Shipped")
            {
                subOrder.ShippedAt ??= now;
                if (!string.IsNullOrWhiteSpace(req.CarrierName))
                    subOrder.CarrierName = req.CarrierName.Trim();
                if (!string.IsNullOrWhiteSpace(req.TrackingNumber))
                    subOrder.TrackingNumber = req.TrackingNumber.Trim();
                if (!string.IsNullOrWhiteSpace(req.ShippingNote))
                    subOrder.ShippingNote = req.ShippingNote.Trim();
            }
            else if (targetStatus == "Delivered")
            {
                subOrder.DeliveredAt ??= now;
                if (!string.IsNullOrWhiteSpace(req.ShippingNote))
                    subOrder.ShippingNote = req.ShippingNote.Trim();
                await MarketplaceFinanceService.RecordDeliveredPendingSettlementAsync(db, subOrder, now);
            }
            else if (targetStatus == "Cancelled")
            {
                subOrder.CancelledAt = now;
                subOrder.CancelledBy = actorRole;
                subOrder.CancellationReason = cleanReason ?? $"{actorRole} cancelled sub-order";
                await MarketplaceOrderService.RestoreStockForOrderItemsAsync(db, subOrder.Items, now);
            }

            MarketplaceOrderService.RecalculateParentOrderFromSellerOrders(subOrder.Order, now);

            await db.SaveChangesAsync();
            await tx.CommitAsync();

            return (null, subOrder.Order, subOrder);
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
