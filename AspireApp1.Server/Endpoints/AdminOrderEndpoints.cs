using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class AdminOrderEndpoints
{
    public static RouteGroupBuilder MapAdminOrderApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/admin/orders")
                          .WithTags("Admin Order Management")
                          .RequireAuthorization("AdminOnly");

        // 1. GET /api/admin/orders - Danh sách đơn hàng cho Admin với tìm kiếm, lọc, phân trang
        group.MapGet("", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            [FromQuery] string? orderCode = null,
            [FromQuery] string? recipientName = null,
            [FromQuery] string? phoneNumber = null,
            [FromQuery] string? orderStatus = null,
            [FromQuery] string? paymentStatus = null,
            [FromQuery] string? paymentMethod = null,
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null,
            [FromQuery] string? sortBy = "newest") =>
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 20;
            if (pageSize > 100) pageSize = 100;

            var query = db.Orders
                .Include(o => o.User)
                .Include(o => o.SellerOrders)
                .AsNoTracking();

            // Tìm kiếm theo OrderCode
            if (!string.IsNullOrWhiteSpace(orderCode))
            {
                var codeTerm = orderCode.Trim();
                query = query.Where(o => EF.Functions.Like(o.OrderCode, $"%{codeTerm}%"));
            }

            // Tìm kiếm theo RecipientName
            if (!string.IsNullOrWhiteSpace(recipientName))
            {
                var nameTerm = recipientName.Trim();
                query = query.Where(o => EF.Functions.Like(o.RecipientName, $"%{nameTerm}%"));
            }

            // Tìm kiếm theo PhoneNumber
            if (!string.IsNullOrWhiteSpace(phoneNumber))
            {
                var phoneTerm = phoneNumber.Trim();
                query = query.Where(o => EF.Functions.Like(o.PhoneNumber, $"%{phoneTerm}%"));
            }

            // Lọc theo OrderStatus
            if (!string.IsNullOrWhiteSpace(orderStatus))
            {
                var statusTerm = orderStatus.Trim();
                query = query.Where(o => o.OrderStatus == statusTerm);
            }

            // Lọc theo PaymentStatus
            if (!string.IsNullOrWhiteSpace(paymentStatus))
            {
                var payTerm = paymentStatus.Trim();
                query = query.Where(o => o.PaymentStatus == payTerm);
            }

            // Lọc theo PaymentMethod
            if (!string.IsNullOrWhiteSpace(paymentMethod))
            {
                var methodTerm = paymentMethod.Trim();
                query = query.Where(o => o.PaymentMethod == methodTerm);
            }

            // Lọc theo khoảng ngày tạo đơn
            if (fromDate.HasValue)
            {
                query = query.Where(o => o.CreatedAt >= fromDate.Value);
            }
            if (toDate.HasValue)
            {
                // Nếu toDate chỉ có phần ngày (00:00:00), mở rộng đến cuối ngày 23:59:59.999
                var endDay = toDate.Value.TimeOfDay == TimeSpan.Zero 
                    ? toDate.Value.Date.AddDays(1).AddTicks(-1) 
                    : toDate.Value;
                query = query.Where(o => o.CreatedAt <= endDay);
            }

            // Sắp xếp
            if (string.Equals(sortBy, "oldest", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(sortBy, "createdAt_asc", StringComparison.OrdinalIgnoreCase))
            {
                query = query.OrderBy(o => o.CreatedAt);
            }
            else
            {
                query = query.OrderByDescending(o => o.CreatedAt);
            }

            var totalCount = await query.CountAsync();
            var orders = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return Results.Ok(new AdminOrderListResponseDto
            {
                Orders = orders.Select(AdminOrderListItemDto.FromEntity).ToList(),
                TotalCount = totalCount,
                Page = page,
                PageSize = pageSize,
                TotalPages = (int)Math.Ceiling((double)totalCount / pageSize)
            });
        })
        .WithName("AdminGetOrders")
        .WithSummary("Lấy danh sách đơn hàng cho Admin với tìm kiếm, lọc và phân trang");

        // 2. GET /api/admin/orders/dashboard - Thống kê đơn hàng và doanh thu
        group.MapGet("dashboard", async ([FromServices] PokemonDbContext db) =>
        {
            var nowUtc = DateTime.UtcNow;
            var todayStartUtc = nowUtc.Date;
            var monthStartUtc = new DateTime(nowUtc.Year, nowUtc.Month, 1, 0, 0, 0, DateTimeKind.Utc);

            var orders = await db.Orders
                .AsNoTracking()
                .Select(o => new
                {
                    o.Id,
                    o.OrderStatus,
                    o.PaymentStatus,
                    o.TotalAmount,
                    o.Currency,
                    o.CreatedAt
                })
                .ToListAsync();

            var totalOrders = orders.Count;

            // Thống kê theo trạng thái đơn hàng
            var orderStatusCounts = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
            {
                ["Pending"] = orders.Count(o => string.Equals(o.OrderStatus, "Pending", StringComparison.OrdinalIgnoreCase)),
                ["Confirmed"] = orders.Count(o => string.Equals(o.OrderStatus, "Confirmed", StringComparison.OrdinalIgnoreCase)),
                ["Shipped"] = orders.Count(o => string.Equals(o.OrderStatus, "Shipped", StringComparison.OrdinalIgnoreCase)),
                ["Delivered"] = orders.Count(o => string.Equals(o.OrderStatus, "Delivered", StringComparison.OrdinalIgnoreCase)),
                ["Cancelled"] = orders.Count(o => string.Equals(o.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
            };

            // Thống kê theo trạng thái thanh toán
            var paymentStatusCounts = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase)
            {
                ["Pending"] = orders.Count(o => string.Equals(o.PaymentStatus, "Pending", StringComparison.OrdinalIgnoreCase)),
                ["Paid"] = orders.Count(o => string.Equals(o.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase)),
                ["Refunded"] = orders.Count(o => string.Equals(o.PaymentStatus, "Refunded", StringComparison.OrdinalIgnoreCase))
            };

            // Đơn hàng trong ngày và trong tháng
            var ordersToday = orders.Count(o => o.CreatedAt >= todayStartUtc);
            var ordersThisMonth = orders.Count(o => o.CreatedAt >= monthStartUtc);

            // Doanh thu theo từng Currency
            // QUY TẮC:
            // - Chỉ tính đơn có PaymentStatus = Paid hoặc Refunded
            // - Không tính đơn Cancelled
            // - Không tính đơn Pending Payment
            // - Trừ khoản Refunded khỏi NetRevenue
            // - Không cộng tiền các Currency khác nhau vào 1 tổng chung
            var revenuesByCurrency = new Dictionary<string, AdminCurrencyRevenueDto>(StringComparer.OrdinalIgnoreCase);

            var currencyGroups = orders
                .Where(o => !string.Equals(o.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
                .GroupBy(o => o.Currency);

            foreach (var grp in currencyGroups)
            {
                var cur = grp.Key;
                decimal gross = 0m;
                decimal refunded = 0m;
                int paidCount = 0;
                int refundedCount = 0;

                foreach (var ord in grp)
                {
                    if (string.Equals(ord.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase))
                    {
                        gross += ord.TotalAmount;
                        paidCount++;
                    }
                    else if (string.Equals(ord.PaymentStatus, "Refunded", StringComparison.OrdinalIgnoreCase))
                    {
                        refunded += ord.TotalAmount;
                        refundedCount++;
                    }
                }

                revenuesByCurrency[cur] = new AdminCurrencyRevenueDto
                {
                    Currency = cur,
                    GrossRevenue = gross,
                    RefundedAmount = refunded,
                    NetRevenue = gross - refunded,
                    PaidOrderCount = paidCount,
                    RefundedOrderCount = refundedCount
                };
            }

            return Results.Ok(new AdminOrderDashboardDto
            {
                TotalOrders = totalOrders,
                OrderStatusCounts = orderStatusCounts,
                PaymentStatusCounts = paymentStatusCounts,
                RevenuesByCurrency = revenuesByCurrency,
                OrdersToday = ordersToday,
                OrdersThisMonth = ordersThisMonth,
                TimeWindow = new DashboardTimeWindowDto
                {
                    Timezone = "UTC",
                    TodayStartUtc = todayStartUtc,
                    MonthStartUtc = monthStartUtc,
                    CalculatedAtUtc = nowUtc
                }
            });
        })
        .WithName("AdminGetOrderDashboard")
        .WithSummary("Lấy báo cáo thống kê đơn hàng và doanh thu theo tiền tệ");

        // 3. GET /api/admin/orders/{id} - Chi tiết đơn hàng cho Admin
        group.MapGet("{id:int}", async ([FromServices] PokemonDbContext db, int id) =>
        {
            var order = await db.Orders
                .Include(o => o.User)
                .Include(o => o.Items)
                .Include(o => o.SellerOrders)
                    .ThenInclude(so => so.Items)
                .AsNoTracking()
                .FirstOrDefaultAsync(o => o.Id == id);

            if (order == null)
            {
                return Results.NotFound(new { error = $"Order #{id} not found." });
            }

            return Results.Ok(AdminOrderDetailDto.FromEntity(order));
        })
        .WithName("AdminGetOrderDetail")
        .WithSummary("Xem chi tiết đơn hàng (bao gồm OrderItems snapshot và thông tin tài khoản)");

        // 4. PUT /api/admin/orders/{id}/status - Cập nhật trạng thái đơn hàng (State Machine + Conditional Update)
        group.MapPut("{id:int}/status", async (
            int id,
            [FromServices] IServiceScopeFactory scopeFactory,
            [FromServices] ILogger<DbOrder> logger,
            [FromBody] AdminUpdateOrderStatusRequest req) =>
        {
            if (string.IsNullOrWhiteSpace(req.Status))
            {
                return Results.BadRequest(new { error = "Status is required." });
            }

            var targetStatus = req.Status.Trim();
            var validStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"
            };

            if (!validStatuses.Contains(targetStatus))
            {
                return Results.BadRequest(new { error = $"Invalid target order status '{targetStatus}'." });
            }

            const int maxRetries = 5;
            for (int attempt = 1; attempt <= maxRetries; attempt++)
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<PokemonDbContext>();
                await db.Database.ExecuteSqlRawAsync("PRAGMA busy_timeout = 5000;");

                var order = await db.Orders
                    .Include(o => o.Items)
                    .Include(o => o.SellerOrders)
                        .ThenInclude(so => so.Items)
                    .Include(o => o.User)
                    .FirstOrDefaultAsync(o => o.Id == id);

                if (order == null)
                {
                    return Results.NotFound(new { error = $"Order #{id} not found." });
                }

                var currentStatus = order.OrderStatus;

                // STATE MACHINE VALIDATION:
                // Pending -> Confirmed
                // Pending -> Cancelled
                // Confirmed -> Shipped
                // Confirmed -> Cancelled
                // Shipped -> Delivered
                // Tất cả các chuyển đổi khác đều không hợp lệ.
                bool isValidTransition = false;
                if (string.Equals(currentStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                {
                    isValidTransition = string.Equals(targetStatus, "Confirmed", StringComparison.OrdinalIgnoreCase)
                                     || string.Equals(targetStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
                }
                else if (string.Equals(currentStatus, "Confirmed", StringComparison.OrdinalIgnoreCase))
                {
                    isValidTransition = string.Equals(targetStatus, "Shipped", StringComparison.OrdinalIgnoreCase)
                                     || string.Equals(targetStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
                }
                else if (string.Equals(currentStatus, "Shipped", StringComparison.OrdinalIgnoreCase))
                {
                    isValidTransition = string.Equals(targetStatus, "Delivered", StringComparison.OrdinalIgnoreCase);
                }

                if (!isValidTransition)
                {
                    return Results.BadRequest(new
                    {
                        error = $"Cannot transition order status from '{currentStatus}' to '{targetStatus}'."
                    });
                }

                var now = DateTime.UtcNow;
                var nowIso = now.ToString("o");

                // TRƯỜNG HỢP 1: ADMIN HỦY ĐƠN (Pending hoặc Confirmed) -> Hoàn kho trong Transaction
                if (string.Equals(targetStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
                {
                    if (order.SellerOrders.Any(s => s.OrderStatus is "Shipped" or "Delivered"))
                    {
                        return Results.BadRequest(new
                        {
                            error = "Cannot cancel the entire parent order because at least one SellerOrder is already Shipped or Delivered. Cancel individual Pending/Confirmed sub-orders instead."
                        });
                    }

                    var reason = string.IsNullOrWhiteSpace(req.Reason) ? "Admin cancelled order" : req.Reason.Trim();

                    try
                    {
                        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

                        // Conditional UPDATE: Chỉ cập nhật nếu OrderStatus vẫn còn là Pending hoặc Confirmed
                        var rows = await db.Database.ExecuteSqlRawAsync(@"
                            UPDATE Orders
                            SET OrderStatus = 'Cancelled',
                                CancelledAt = {0},
                                CancellationReason = {1},
                                UpdatedAt = {2}
                            WHERE Id = {3} AND (OrderStatus = 'Pending' OR OrderStatus = 'Confirmed');",
                            nowIso, reason, nowIso, id);

                        if (rows == 0)
                        {
                            await tx.RollbackAsync();
                            return Results.Conflict(new
                            {
                                error = "Order status has changed or is no longer Pending/Confirmed. Cancellation aborted."
                            });
                        }

                        // Hoàn kho chỉ cho các SellerOrder chưa bị hủy (tránh hoàn kho trùng lặp nếu từng hủy một phần)
                        if (order.SellerOrders.Count > 0)
                        {
                            foreach (var so in order.SellerOrders.Where(s => s.OrderStatus == "Pending" || s.OrderStatus == "Confirmed"))
                            {
                                await MarketplaceOrderService.RestoreStockForOrderItemsAsync(db, so.Items, now);
                                so.OrderStatus = "Cancelled";
                                so.CancelledAt = now;
                                so.CancelledBy = "Admin";
                                so.CancellationReason = reason;
                                so.UpdatedAt = now;
                            }
                            await db.SaveChangesAsync();
                        }
                        else
                        {
                            await MarketplaceOrderService.RestoreStockForOrderItemsAsync(db, order.Items, now);
                        }

                        await tx.CommitAsync();

                        // Nạp lại đơn hàng đã cập nhật
                        order.OrderStatus = "Cancelled";
                        order.CancelledAt = now;
                        order.CancellationReason = reason;
                        order.UpdatedAt = now;

                        return Results.Ok(AdminOrderDetailDto.FromEntity(order));
                    }
                    catch (Exception ex) when (IsSqliteLockError(ex))
                    {
                        if (attempt == maxRetries) throw;
                        await Task.Delay(50 * attempt);
                        continue;
                    }
                }

                // TRƯỜNG HỢP 2: CẬP NHẬT TRẠNG THÁI TIẾN LÊN (Pending->Confirmed, Confirmed->Shipped, Shipped->Delivered)
                try
                {
                    // Conditional UPDATE với currentStatus
                    var rows = await db.Database.ExecuteSqlRawAsync(@"
                        UPDATE Orders
                        SET OrderStatus = {0},
                            UpdatedAt = {1}
                        WHERE Id = {2} AND OrderStatus = {3};",
                        targetStatus, nowIso, id, currentStatus);

                    if (rows == 0)
                    {
                        return Results.Conflict(new
                        {
                            error = $"Order status could not be updated to '{targetStatus}' because it was modified concurrently."
                        });
                    }

                    var normalizedTarget = MarketplaceOrderService.NormalizeStatus(targetStatus);
                    if (order.SellerOrders.Count > 0)
                    {
                        foreach (var so in order.SellerOrders.Where(s => s.OrderStatus != "Cancelled"))
                        {
                            if (MarketplaceOrderService.IsValidTransition(so.OrderStatus, normalizedTarget))
                            {
                                so.OrderStatus = normalizedTarget;
                                so.UpdatedAt = now;
                                if (normalizedTarget == "Confirmed") so.ConfirmedAt ??= now;
                                if (normalizedTarget == "Shipped") so.ShippedAt ??= now;
                                if (normalizedTarget == "Delivered")
                                {
                                    so.DeliveredAt ??= now;
                                    await MarketplaceFinanceService.RecordDeliveredPendingSettlementAsync(db, so, now);
                                }
                            }
                        }
                        MarketplaceOrderService.RecalculateParentOrderFromSellerOrders(order, now);
                        await db.SaveChangesAsync();
                    }
                    else
                    {
                        order.OrderStatus = normalizedTarget;
                        order.UpdatedAt = now;
                    }

                    return Results.Ok(AdminOrderDetailDto.FromEntity(order));
                }
                catch (Exception ex) when (IsSqliteLockError(ex))
                {
                    if (attempt == maxRetries) throw;
                    await Task.Delay(50 * attempt);
                    continue;
                }
            }

            return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
        })
        .WithName("AdminUpdateOrderStatus")
        .WithSummary("Cập nhật trạng thái đơn hàng (Pending->Confirmed, Confirmed->Shipped, Shipped->Delivered, hoặc Cancel và hoàn kho)");

        // 5. PUT /api/admin/orders/{id}/payment-status - Quản lý trạng thái thanh toán COD (Pending->Paid, Paid->Refunded)
        group.MapPut("{id:int}/payment-status", async (
            int id,
            [FromServices] IServiceScopeFactory scopeFactory,
            [FromServices] ILogger<DbOrder> logger,
            [FromBody] AdminUpdatePaymentStatusRequest req) =>
        {
            if (string.IsNullOrWhiteSpace(req.PaymentStatus))
            {
                return Results.BadRequest(new { error = "PaymentStatus is required." });
            }

            var targetPayStatus = req.PaymentStatus.Trim();
            if (!string.Equals(targetPayStatus, "Paid", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(targetPayStatus, "Refunded", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new
                {
                    error = "Invalid target payment status. Only 'Paid' or 'Refunded' transitions are allowed."
                });
            }

            const int maxRetries = 5;
            for (int attempt = 1; attempt <= maxRetries; attempt++)
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<PokemonDbContext>();
                await db.Database.ExecuteSqlRawAsync("PRAGMA busy_timeout = 5000;");

                var order = await db.Orders
                    .Include(o => o.Items)
                    .Include(o => o.SellerOrders)
                        .ThenInclude(so => so.Items)
                    .Include(o => o.User)
                    .FirstOrDefaultAsync(o => o.Id == id);

                if (order == null)
                {
                    return Results.NotFound(new { error = $"Order #{id} not found." });
                }

                var currentPayStatus = order.PaymentStatus;
                var currentOrderStatus = order.OrderStatus;

                // QUY TẮC THANH TOÁN:
                // 1. Không cho phép đánh dấu 'Paid' nếu đơn hàng đã bị Cancelled
                if (string.Equals(targetPayStatus, "Paid", StringComparison.OrdinalIgnoreCase))
                {
                    if (string.Equals(currentOrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
                    {
                        return Results.BadRequest(new
                        {
                            error = "Cannot mark payment as Paid for a Cancelled order."
                        });
                    }

                    if (!string.Equals(currentPayStatus, "Pending", StringComparison.OrdinalIgnoreCase))
                    {
                        return Results.Conflict(new
                        {
                            error = $"Cannot transition payment status from '{currentPayStatus}' to 'Paid'. Only Pending payments can become Paid."
                        });
                    }
                }
                // 2. Chỉ cho phép Refunded nếu trạng thái hiện tại là Paid
                else if (string.Equals(targetPayStatus, "Refunded", StringComparison.OrdinalIgnoreCase))
                {
                    if (!string.Equals(currentPayStatus, "Paid", StringComparison.OrdinalIgnoreCase))
                    {
                        return Results.BadRequest(new
                        {
                            error = $"Cannot refund order. Only 'Paid' orders can be refunded. Current payment status is '{currentPayStatus}'."
                        });
                    }
                }

                var now = DateTime.UtcNow;
                var nowIso = now.ToString("o");

                try
                {
                    if (string.Equals(targetPayStatus, "Paid", StringComparison.OrdinalIgnoreCase))
                    {
                        // Conditional update: Đảm bảo PaymentStatus vẫn là Pending và OrderStatus không phải Cancelled
                        var rows = await db.Database.ExecuteSqlRawAsync(@"
                            UPDATE Orders
                            SET PaymentStatus = 'Paid',
                                PaidAt = {0},
                                UpdatedAt = {1}
                            WHERE Id = {2} AND PaymentStatus = 'Pending' AND OrderStatus != 'Cancelled';",
                            nowIso, nowIso, id);

                        if (rows == 0)
                        {
                            return Results.Conflict(new
                            {
                                error = "Payment status could not be updated to 'Paid'. It may have been updated concurrently or the order was cancelled."
                            });
                        }

                        if (order.SellerOrders.Count > 0)
                        {
                            foreach (var so in order.SellerOrders.Where(s => s.PaymentStatus == "Pending" && s.OrderStatus != "Cancelled"))
                            {
                                so.PaymentStatus = "Paid";
                                so.PaidAt = now;
                                so.UpdatedAt = now;
                                await MarketplaceFinanceService.OnSellerOrderPaidAsync(so, now);
                            }
                            await db.SaveChangesAsync();
                        }

                        order.PaymentStatus = "Paid";
                        order.PaidAt = now;
                        order.UpdatedAt = now;
                    }
                    else // Refunded
                    {
                        // Conditional update: Đảm bảo PaymentStatus vẫn là Paid
                        var rows = await db.Database.ExecuteSqlRawAsync(@"
                            UPDATE Orders
                            SET PaymentStatus = 'Refunded',
                                RefundedAt = {0},
                                UpdatedAt = {1}
                            WHERE Id = {2} AND PaymentStatus = 'Paid';",
                            nowIso, nowIso, id);

                        if (rows == 0)
                        {
                            return Results.Conflict(new
                            {
                                error = "Payment status could not be updated to 'Refunded'. It may have been updated concurrently."
                            });
                        }

                        if (order.SellerOrders.Count > 0)
                        {
                            foreach (var so in order.SellerOrders.Where(s => s.PaymentStatus == "Paid"))
                            {
                                so.PaymentStatus = "Refunded";
                                so.RefundedAt = now;
                                so.UpdatedAt = now;
                                await MarketplaceFinanceService.OnSellerOrderRefundedAsync(db, so, null, now);
                            }
                            await db.SaveChangesAsync();
                        }

                        order.PaymentStatus = "Refunded";
                        order.RefundedAt = now;
                        order.UpdatedAt = now;
                    }

                    return Results.Ok(AdminOrderDetailDto.FromEntity(order));
                }
                catch (Exception ex) when (IsSqliteLockError(ex))
                {
                    if (attempt == maxRetries) throw;
                    await Task.Delay(50 * attempt);
                    continue;
                }
            }

            return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
        })
        .WithName("AdminUpdatePaymentStatus")
        .WithSummary("Cập nhật trạng thái thanh toán (Pending->Paid, Paid->Refunded)");

        return group;
    }

    private static bool IsSqliteLockError(Exception ex)
    {
        if (ex is SqliteException sqlEx && (sqlEx.SqliteErrorCode == 5 || sqlEx.SqliteErrorCode == 6))
            return true;
        if (ex.InnerException is SqliteException inner && (inner.SqliteErrorCode == 5 || inner.SqliteErrorCode == 6))
            return true;
        return false;
    }
}
