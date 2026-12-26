using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class OrderEndpoints
{
    public static RouteGroupBuilder MapOrderApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/orders")
                          .WithTags("Orders & Checkout")
                          .RequireAuthorization();

        // 1. POST /api/orders/checkout - Tạo đơn hàng từ giỏ hàng (hỗ trợ Idempotency, Transaction & Atomic Stock)
        group.MapPost("checkout", async (
            HttpContext httpContext,
            [FromServices] IServiceScopeFactory scopeFactory,
            [FromServices] IConfiguration config,
            [FromServices] ILogger<DbOrder> logger,
            [FromBody] CheckoutRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            // 1.1 Kiểm tra phương thức thanh toán (COD hoặc Sandbox: VNPAY, MOMO, STRIPE)
            var normalizedPaymentMethod = PaymentEndpoints.NormalizePaymentMethod(req.PaymentMethod);
            if (normalizedPaymentMethod == null)
            {
                return Results.BadRequest(new { message = "Unsupported PaymentMethod. Choose COD, VNPAY, MOMO, or STRIPE." });
            }

            // 1.2 Validate thông tin người nhận
            var cleanName = req.RecipientName?.Trim();
            var cleanPhone = req.PhoneNumber?.Trim();
            var cleanAddress = req.ShippingAddress?.Trim();
            var cleanNote = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();
            var cleanKey = req.IdempotencyKey?.Trim();
            var cleanVoucherCode = string.IsNullOrWhiteSpace(req.VoucherCode) ? null : req.VoucherCode.Trim().ToUpperInvariant();
            var voucherSuffix = cleanVoucherCode != null ? $"|V:{cleanVoucherCode.ToLowerInvariant()}" : string.Empty;

            if (string.IsNullOrWhiteSpace(cleanName) || cleanName.Length < 2)
            {
                return Results.BadRequest(new { message = "RecipientName is required (min 2 characters)." });
            }

            if (string.IsNullOrWhiteSpace(cleanPhone) || cleanPhone.Length < 8)
            {
                return Results.BadRequest(new { message = "Valid PhoneNumber is required (min 8 digits)." });
            }

            if (string.IsNullOrWhiteSpace(cleanAddress) || cleanAddress.Length < 5)
            {
                return Results.BadRequest(new { message = "ShippingAddress is required (min 5 characters)." });
            }

            if (string.IsNullOrWhiteSpace(cleanKey) || cleanKey.Length < 5)
            {
                return Results.BadRequest(new { message = "Valid IdempotencyKey is required (min 5 characters)." });
            }

            // 1.3 Kiểm tra cấu hình biểu phí vận chuyển
            var standardShippingFee = config.GetValue<decimal?>("OrderSettings:StandardShippingFee");
            var freeShippingThreshold = config.GetValue<decimal?>("OrderSettings:FreeShippingThreshold");
            var currency = config["OrderSettings:Currency"];

            if (standardShippingFee == null || freeShippingThreshold == null || string.IsNullOrWhiteSpace(currency))
            {
                logger.LogError("Shipping policy configuration is missing or invalid in appsettings.");
                return Results.Problem(
                    statusCode: StatusCodes.Status500InternalServerError,
                    title: "Configuration Error",
                    detail: "Shipping policy is not properly configured on server."
                );
            }

            // 1.4 Kiểm tra Replay Idempotency trước khi mở transaction
            using (var checkScope = scopeFactory.CreateScope())
            {
                var checkDb = checkScope.ServiceProvider.GetRequiredService<PokemonDbContext>();
                var existingOrder = await checkDb.Orders
                    .AsNoTracking()
                    .Include(o => o.Items)
                    .Include(o => o.PaymentTransactions)
                    .Include(o => o.SellerOrders)
                        .ThenInclude(so => so.Items)
                    .FirstOrDefaultAsync(o => o.UserId == userId.Value && o.IdempotencyKey == cleanKey);

                if (existingOrder != null)
                {
                    // Tái tạo fingerprint từ thông tin đơn hàng đã lưu để so sánh
                    var savedItemsCanonical = string.Join(";", existingOrder.Items
                        .OrderBy(i => i.ProductId)
                        .ThenBy(i => i.CustomCardId.HasValue
                            ? $"CC-{i.CustomCardId}|{i.SelectedSize}|{i.CustomFinish}".ToUpperInvariant()
                            : (i.SelectedSize?.Trim().ToUpperInvariant() ?? ""))
                        .Select(i =>
                        {
                            var key = i.CustomCardId.HasValue
                                ? $"CC-{i.CustomCardId}|{i.SelectedSize}|{i.CustomFinish}".ToUpperInvariant()
                                : (i.SelectedSize?.Trim().ToUpperInvariant() ?? "");
                            if (key.Length > 120) key = key[..120];
                            return $"{i.ProductId}:{i.Quantity}:{key}";
                        }));

                    var replayPayload = $"{cleanName.ToLowerInvariant()}|{cleanPhone.ToLowerInvariant()}|{cleanAddress.ToLowerInvariant()}|{(cleanNote ?? "").ToLowerInvariant()}|{normalizedPaymentMethod}{voucherSuffix}|{savedItemsCanonical}";
                    var replayHash = ComputeSha256(replayPayload);

                    if (string.Equals(replayHash, existingOrder.RequestHash, StringComparison.OrdinalIgnoreCase))
                    {
                        httpContext.Response.Headers["X-Idempotency-Replay"] = "true";
                        return Results.Ok(OrderResponseDto.FromEntity(existingOrder));
                    }
                    else
                    {
                        return Results.Json(
                            new { message = "Idempotency key was previously used with different checkout parameters." },
                            statusCode: StatusCodes.Status422UnprocessableEntity
                        );
                    }
                }
            }

            // 1.5 Đọc giỏ hàng hiện tại của người dùng từ Database
            List<DbCartItem> cartItems;
            using (var cartScope = scopeFactory.CreateScope())
            {
                var cartDb = cartScope.ServiceProvider.GetRequiredService<PokemonDbContext>();
                cartItems = await cartDb.CartItems
                    .AsNoTracking()
                    .Include(c => c.Product)
                        .ThenInclude(p => p!.Seller)
                    .Include(c => c.CustomCard)
                    .Where(c => c.UserId == userId.Value)
                    .OrderBy(c => c.ProductId)
                    .ThenBy(c => c.SizeKey)
                    .ToListAsync();
            }

            if (cartItems.Count == 0)
            {
                return Results.BadRequest(new { message = "Your cart is empty. Please add products before checking out." });
            }

            // Kiểm tra tính hợp lệ và tồn kho ban đầu của từng món trong giỏ
            foreach (var item in cartItems)
            {
                if (item.Product == null)
                {
                    return Results.BadRequest(new { message = $"A product in your cart (ID #{item.ProductId}) no longer exists." });
                }

                if (item.Product.ApprovalStatus != "Approved" ||
                    (item.Product.SellerId != null && item.Product.Seller?.Status != "Approved"))
                {
                    return Results.BadRequest(new { message = $"Product '{item.Product.Name}' is no longer approved or its seller storefront is unavailable." });
                }

                if (!item.Product.IsInStock || item.Product.StockQuantity < item.Quantity)
                {
                    return Results.BadRequest(new
                    {
                        message = $"Product '{item.Product.Name}' does not have sufficient stock (available: {item.Product.StockQuantity}, requested: {item.Quantity})."
                    });
                }

                if (item.CustomCardId.HasValue)
                {
                    if (item.CustomCard == null || item.CustomCard.UserId != userId.Value)
                    {
                        return Results.BadRequest(new
                        {
                            message = $"The custom card design referenced by '{item.Product.Name}' is no longer available."
                        });
                    }

                    if (string.Equals(item.CustomCard.Status, "Disabled", StringComparison.OrdinalIgnoreCase))
                    {
                        return Results.BadRequest(new
                        {
                            message = $"Custom card design '{item.CustomCard.CardName}' has been disabled by an administrator and cannot be ordered."
                        });
                    }
                }
            }

            // 1.6 Nhóm giỏ hàng theo từng Seller (Official Store / từng Seller Marketplace) và tính phí ship riêng từng SellerOrder
            var sellerGroups = MarketplaceOrderService.GroupCartItemsBySeller(
                cartItems,
                standardShippingFee.Value,
                freeShippingThreshold.Value);

            decimal subtotal = sellerGroups.Sum(g => g.Subtotal);
            decimal shippingFee = sellerGroups.Sum(g => g.ShippingFee);

            // Tính RequestHash ban đầu cho đơn mới
            var currentItemsCanonical = string.Join(";", cartItems
                .OrderBy(i => i.ProductId)
                .ThenBy(i => i.SizeKey)
                .Select(i => $"{i.ProductId}:{i.Quantity}:{i.SizeKey}"));

            var initialPayload = $"{cleanName.ToLowerInvariant()}|{cleanPhone.ToLowerInvariant()}|{cleanAddress.ToLowerInvariant()}|{(cleanNote ?? "").ToLowerInvariant()}|{normalizedPaymentMethod}{voucherSuffix}|{currentItemsCanonical}";
            var requestHash = ComputeSha256(initialPayload);

            // 1.7 Thực thi Transaction với cơ chế Retry SQLite BUSY / LOCKED (Scope mới cho mỗi lần retry)
            const int maxRetries = 3;
            DbOrder? createdOrder = null;

            for (int attempt = 1; attempt <= maxRetries; attempt++)
            {
                using var txScope = scopeFactory.CreateScope();
                var txDb = txScope.ServiceProvider.GetRequiredService<PokemonDbContext>();
                await using var tx = await txDb.Database.BeginTransactionAsync(IsolationLevel.Serializable);

                try
                {
                    // Kiểm tra lại Idempotency bên trong Transaction
                    var concurrentOrder = await txDb.Orders
                        .AsNoTracking()
                        .Include(o => o.Items)
                        .Include(o => o.PaymentTransactions)
                        .Include(o => o.SellerOrders)
                            .ThenInclude(so => so.Items)
                        .FirstOrDefaultAsync(o => o.UserId == userId.Value && o.IdempotencyKey == cleanKey);

                    if (concurrentOrder != null)
                    {
                        await tx.RollbackAsync();
                        httpContext.Response.Headers["X-Idempotency-Replay"] = "true";
                        return Results.Ok(OrderResponseDto.FromEntity(concurrentOrder));
                    }

                    // A. Trừ tồn kho có điều kiện nguyên tử cho từng sản phẩm (kèm điều kiện ApprovalStatus = 'Approved')
                    var now = DateTime.UtcNow;
                    foreach (var item in cartItems)
                    {
                        var affected = await txDb.Database.ExecuteSqlRawAsync(
                            @"UPDATE Products 
                              SET StockQuantity = StockQuantity - {0},
                                  IsInStock = CASE WHEN (StockQuantity - {0}) > 0 THEN 1 ELSE 0 END,
                                  UpdatedAt = {1}
                              WHERE Id = {2} AND StockQuantity >= {0} AND ApprovalStatus = 'Approved';",
                            item.Quantity, now, item.ProductId
                        );

                        if (affected != 1)
                        {
                            throw new OutOfStockException($"Product '{item.Product!.Name}' is unavailable or ran out of stock during checkout. Transaction aborted.");
                        }
                    }

                    // A2. Kiểm tra & áp dụng Voucher (nếu có) nguyên tử bên trong Transaction
                    VoucherEvaluationResult? voucherEval = null;
                    if (!string.IsNullOrWhiteSpace(cleanVoucherCode))
                    {
                        voucherEval = await VoucherService.EvaluateForCartGroupsAsync(txDb, userId.Value, cleanVoucherCode, sellerGroups, now);
                        if (!voucherEval.IsValid || voucherEval.Voucher == null)
                        {
                            await tx.RollbackAsync();
                            return Results.BadRequest(new { message = voucherEval.ErrorMessage ?? "Invalid voucher code." });
                        }

                        var vAffected = await txDb.Database.ExecuteSqlRawAsync(
                            @"UPDATE Vouchers
                              SET UsedCount = UsedCount + 1, UpdatedAt = {1}
                              WHERE Id = {0} AND IsActive = 1 AND (UsageLimit IS NULL OR UsedCount < UsageLimit);",
                            voucherEval.Voucher.Id, now
                        );
                        if (vAffected != 1)
                        {
                            await tx.RollbackAsync();
                            return Results.BadRequest(new { message = $"Voucher '{cleanVoucherCode}' has reached its usage limit or became inactive." });
                        }
                    }

                    decimal totalDiscount = voucherEval?.TotalDiscount ?? 0m;
                    decimal totalAmount = Math.Max(0m, subtotal - totalDiscount) + shippingFee;

                    // B. Tạo Parent Order mới
                    var orderCode = $"PKL-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
                    var newOrder = new DbOrder
                    {
                        OrderCode = orderCode,
                        UserId = userId.Value,
                        RecipientName = cleanName,
                        PhoneNumber = cleanPhone,
                        ShippingAddress = cleanAddress,
                        Note = cleanNote,
                        PaymentMethod = normalizedPaymentMethod,
                        PaymentStatus = "Pending",
                        OrderStatus = "Pending",
                        Subtotal = subtotal,
                        VoucherCode = voucherEval?.Voucher?.Code,
                        DiscountAmount = totalDiscount,
                        ShippingFee = shippingFee,
                        TotalAmount = totalAmount,
                        Currency = currency,
                        IdempotencyKey = cleanKey,
                        RequestHash = requestHash,
                        CreatedAt = now,
                        UpdatedAt = now
                    };

                    await txDb.Orders.AddAsync(newOrder);
                    await txDb.SaveChangesAsync();

                    // C. Tách và tạo SellerOrders + OrderItems snapshot gắn với từng SellerOrder + CommissionRule snapshot
                    var commissionRateMap = await MarketplaceFinanceService.GetActiveCommissionRateMapAsync(txDb);
                    var createdSellerOrders = new List<DbSellerOrder>();
                    var allOrderItems = new List<DbOrderItem>();

                    for (int gIdx = 0; gIdx < sellerGroups.Count; gIdx++)
                    {
                        var grp = sellerGroups[gIdx];
                        var isMarketplace = grp.SellerId.HasValue;

                        var grpItems = grp.CartItems.Select(ci =>
                        {
                            var unitPrice = CustomCardPricingService.ResolveCartItemUnitPrice(ci);
                            var lineTotal = unitPrice * ci.Quantity;
                            var commRate = isMarketplace
                                ? MarketplaceFinanceService.ResolveCommissionRate(commissionRateMap, ci.Product!.Category)
                                : 0m;
                            var commAmt = isMarketplace
                                ? Math.Round(lineTotal * commRate / 100m, 2, MidpointRounding.AwayFromZero)
                                : 0m;

                            string? immutableSnapshotJson = ci.CustomDesignSnapshotJson;
                            CustomCardDesignSnapshot? parsedSnap = null;
                            if (ci.CustomCardId.HasValue)
                            {
                                parsedSnap = CustomCardPricingService.TryDeserializeSnapshot(immutableSnapshotJson);
                                if (parsedSnap == null && ci.CustomCard != null)
                                {
                                    parsedSnap = CustomCardPricingService.CreateSnapshot(
                                        ci.CustomCard,
                                        ci.SelectedSize ?? "Standard 63x88mm",
                                        ci.CustomFinish ?? "Matte 350gsm");
                                    immutableSnapshotJson = CustomCardPricingService.SerializeSnapshot(parsedSnap);
                                }
                            }

                            var variantSnapshot = ci.CustomCardId.HasValue
                                ? $"{ci.SelectedSize ?? "Standard 63x88mm"} • {ci.CustomFinish ?? "Matte 350gsm"}"
                                : ci.SelectedSize;

                            var productName = ci.CustomCardId.HasValue && parsedSnap != null
                                ? $"{ci.Product!.Name} — {parsedSnap.CardName}"
                                : ci.Product!.Name;

                            var productImage = ci.CustomCardId.HasValue && !string.IsNullOrWhiteSpace(parsedSnap?.UploadedImageUrl)
                                ? parsedSnap.UploadedImageUrl
                                : ci.Product.ImageUrl;

                            return new DbOrderItem
                            {
                                OrderId = newOrder.Id,
                                ProductId = ci.ProductId,
                                SellerId = grp.SellerId,
                                SellerNameSnapshot = grp.SellerName,
                                ProductSourceSnapshot = grp.SourceType,
                                VariantSnapshot = variantSnapshot,
                                CategorySnapshot = ci.Product.Category,
                                CommissionRateSnapshot = commRate,
                                CommissionAmount = commAmt,
                                ProductName = productName,
                                ProductImage = productImage,
                                UnitPrice = unitPrice,
                                Quantity = ci.Quantity,
                                SelectedSize = ci.SelectedSize,
                                LineTotal = lineTotal,
                                CustomCardId = ci.CustomCardId,
                                CustomFinish = ci.CustomFinish,
                                CustomDesignSnapshotJson = immutableSnapshotJson
                            };
                        }).ToList();

                        var grpKey = VoucherEvaluationResult.GetGroupKey(grp.SellerId);
                        var grpDiscount = voucherEval != null && voucherEval.GroupDiscountByKey.TryGetValue(grpKey, out var dAmt)
                            ? dAmt
                            : 0m;
                        var isSellerFundedDiscount = isMarketplace && voucherEval?.Voucher?.SellerId == grp.SellerId;
                        var sellerFundedDiscount = isSellerFundedDiscount ? grpDiscount : 0m;

                        var totalCommission = grpItems.Sum(i => i.CommissionAmount);
                        var netSellerAmount = isMarketplace
                            ? Math.Max(0m, grp.Subtotal - sellerFundedDiscount - totalCommission)
                            : Math.Max(0m, grp.Subtotal - grpDiscount);

                        var sellerOrder = new DbSellerOrder
                        {
                            SellerOrderCode = $"{orderCode}-S{gIdx + 1:D2}",
                            OrderId = newOrder.Id,
                            SellerId = grp.SellerId,
                            SourceType = grp.SourceType,
                            SellerNameSnapshot = grp.SellerName,
                            SellerSlugSnapshot = grp.SellerSlug,
                            OrderStatus = "Pending",
                            PaymentStatus = "Pending",
                            Subtotal = grp.Subtotal,
                            VoucherCode = grpDiscount > 0m ? voucherEval?.Voucher?.Code : null,
                            DiscountAmount = grpDiscount,
                            ShippingFee = grp.ShippingFee,
                            TotalAmount = Math.Max(0m, grp.Subtotal - grpDiscount) + grp.ShippingFee,
                            CommissionAmount = totalCommission,
                            NetSellerAmount = netSellerAmount,
                            ReconciliationStatus = isMarketplace ? "Unreconciled" : "Official",
                            Currency = currency,
                            CreatedAt = now,
                            UpdatedAt = now
                        };

                        await txDb.SellerOrders.AddAsync(sellerOrder);
                        await txDb.SaveChangesAsync();

                        if (grpDiscount > 0m && voucherEval?.Voucher != null)
                        {
                            await txDb.VoucherRedemptions.AddAsync(new DbVoucherRedemption
                            {
                                VoucherId = voucherEval.Voucher.Id,
                                OrderId = newOrder.Id,
                                SellerOrderId = sellerOrder.Id,
                                UserId = userId.Value,
                                DiscountAmount = grpDiscount,
                                CreatedAt = now
                            });
                        }

                        foreach (var oi in grpItems)
                        {
                            oi.SellerOrderId = sellerOrder.Id;
                        }

                        await txDb.OrderItems.AddRangeAsync(grpItems);
                        sellerOrder.Items = grpItems;
                        createdSellerOrders.Add(sellerOrder);
                        allOrderItems.AddRange(grpItems);
                    }

                    // C2. Tạo phiên thanh toán Sandbox nếu phương thức là online (VNPAY / MOMO / STRIPE)
                    DbPaymentTransaction? createdPaymentTx = null;
                    if (normalizedPaymentMethod != "COD")
                    {
                        createdPaymentTx = new DbPaymentTransaction
                        {
                            TransactionCode = PaymentEndpoints.GenerateTransactionCode(normalizedPaymentMethod, now),
                            OrderId = newOrder.Id,
                            UserId = userId.Value,
                            Provider = normalizedPaymentMethod,
                            Amount = totalAmount,
                            Currency = currency,
                            Status = "Pending",
                            CreatedAt = now,
                            UpdatedAt = now
                        };
                        await txDb.PaymentTransactions.AddAsync(createdPaymentTx);
                    }

                    // D. Xóa giỏ hàng của User sau khi tạo đơn thành công
                    var userCartItems = await txDb.CartItems.Where(c => c.UserId == userId.Value).ToListAsync();
                    txDb.CartItems.RemoveRange(userCartItems);

                    await txDb.SaveChangesAsync();
                    await tx.CommitAsync();

                    newOrder.SellerOrders = createdSellerOrders;
                    newOrder.Items = allOrderItems;
                    if (createdPaymentTx != null)
                    {
                        createdPaymentTx.Order = newOrder;
                        newOrder.PaymentTransactions = new List<DbPaymentTransaction> { createdPaymentTx };
                    }
                    createdOrder = newOrder;
                    break; // Thành công, thoát vòng lặp retry
                }
                catch (OutOfStockException ex)
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new { message = ex.Message });
                }
                catch (SqliteException ex) when (ex.SqliteErrorCode == 19) // UNIQUE constraint failed (IdempotencyKey)
                {
                    await tx.RollbackAsync();
                    logger.LogInformation("Concurrent checkout with duplicate IdempotencyKey detected. Fetching existing order.");

                    using var fetchScope = scopeFactory.CreateScope();
                    var fetchDb = fetchScope.ServiceProvider.GetRequiredService<PokemonDbContext>();
                    var committedOrder = await fetchDb.Orders
                        .AsNoTracking()
                        .Include(o => o.Items)
                        .Include(o => o.PaymentTransactions)
                        .Include(o => o.SellerOrders)
                            .ThenInclude(so => so.Items)
                        .FirstOrDefaultAsync(o => o.UserId == userId.Value && o.IdempotencyKey == cleanKey);

                    if (committedOrder != null)
                    {
                        httpContext.Response.Headers["X-Idempotency-Replay"] = "true";
                        return Results.Ok(OrderResponseDto.FromEntity(committedOrder));
                    }
                    return Results.Json(new { message = "Duplicate checkout request in progress." }, statusCode: StatusCodes.Status409Conflict);
                }
                catch (SqliteException ex) when (ex.SqliteErrorCode is 5 or 6) // SQLITE_BUSY hoặc SQLITE_LOCKED
                {
                    await tx.RollbackAsync();
                    if (attempt == maxRetries)
                    {
                        logger.LogError(ex, "SQLite contention reached max retries ({Retries}) during checkout.", maxRetries);
                        return Results.Problem(
                            statusCode: StatusCodes.Status503ServiceUnavailable,
                            title: "Database Busy",
                            detail: "The server is currently busy processing other orders. Please try again in a few moments."
                        );
                    }
                    await Task.Delay(Random.Shared.Next(50, 150) * attempt);
                }
                catch (Exception ex)
                {
                    await tx.RollbackAsync();
                    logger.LogError(ex, "Unexpected error occurred during checkout transaction.");
                    throw;
                }
            }

            if (createdOrder == null)
            {
                return Results.Problem(statusCode: StatusCodes.Status500InternalServerError, detail: "Failed to finalize order checkout.");
            }

            return Results.Created($"/api/orders/{createdOrder.Id}", OrderResponseDto.FromEntity(createdOrder));
        })
        .WithName("Checkout")
        .WithSummary("Tạo đơn hàng từ giỏ hàng hiện tại với phương thức COD");

        // 2. GET /api/orders/my - Lấy danh sách đơn hàng của người dùng hiện tại (hỗ trợ phân trang và lọc status)
        group.MapGet("my", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10,
            [FromQuery] string? status = null) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 50);

            var query = db.Orders.AsNoTracking().Where(o => o.UserId == userId.Value);

            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var cleanStatus = status.Trim().ToLower();
                query = query.Where(o => o.OrderStatus.ToLower() == cleanStatus);
            }

            var totalCount = await query.CountAsync();
            var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

            var orders = await query
                .Include(o => o.Items)
                .Include(o => o.PaymentTransactions)
                .Include(o => o.SellerOrders)
                    .ThenInclude(so => so.Items)
                .OrderByDescending(o => o.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var result = new MyOrdersResponseDto
            {
                Orders = orders.Select(OrderResponseDto.FromEntity).ToList(),
                TotalCount = totalCount,
                Page = page,
                PageSize = pageSize,
                TotalPages = totalPages
            };

            return Results.Ok(result);
        })
        .WithName("GetMyOrders")
        .WithSummary("Lấy danh sách đơn hàng của tài khoản đang đăng nhập");

        // 3. GET /api/orders/{id} - Lấy chi tiết một đơn hàng của người dùng
        group.MapGet("{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var order = await db.Orders
                .AsNoTracking()
                .Include(o => o.Items)
                .Include(o => o.PaymentTransactions)
                .Include(o => o.SellerOrders)
                    .ThenInclude(so => so.Items)
                .FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId.Value);

            if (order == null)
            {
                return Results.NotFound(new { message = $"Order #{id} not found." });
            }

            return Results.Ok(OrderResponseDto.FromEntity(order));
        })
        .WithName("GetOrderDetail")
        .WithSummary("Lấy chi tiết đơn hàng (bao gồm snapshot danh sách sản phẩm)");

        // 4. POST /api/orders/{id}/cancel - Hủy đơn hàng và hoàn trả tồn kho (chỉ áp dụng khi đơn còn Pending)
        group.MapPost("{id:int}/cancel", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] CancelOrderRequest? req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var cleanReason = string.IsNullOrWhiteSpace(req?.Reason) 
                ? "Customer requested cancellation" 
                : req.Reason.Trim();

            var now = DateTime.UtcNow;

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var order = await db.Orders
                    .Include(o => o.Items)
                    .Include(o => o.PaymentTransactions)
                    .Include(o => o.SellerOrders)
                        .ThenInclude(so => so.Items)
                    .FirstOrDefaultAsync(o => o.Id == id && o.UserId == userId.Value);

                if (order == null || order.OrderStatus == "Cancelled")
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new
                    {
                        message = "Order cannot be cancelled. It may have already been cancelled or does not belong to you."
                    });
                }

                if (order.SellerOrders.Count > 0)
                {
                    // Chặn hủy toàn bộ đơn nếu có SellerOrder đã được xác nhận hoặc đang giao
                    var lockedSub = order.SellerOrders.FirstOrDefault(so =>
                        so.OrderStatus != "Pending" && so.OrderStatus != "Cancelled");
                    if (lockedSub != null)
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new
                        {
                            message = $"Sub-order '{lockedSub.SellerOrderCode}' ({lockedSub.SellerNameSnapshot}) is already '{lockedSub.OrderStatus}'. You may still cancel individual 'Pending' sub-orders instead."
                        });
                    }

                    var pendingSubs = order.SellerOrders.Where(so => so.OrderStatus == "Pending").ToList();
                    if (pendingSubs.Count == 0)
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = "No pending seller sub-orders remain to cancel." });
                    }

                    bool wasPaidOnline = string.Equals(order.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase);

                    foreach (var sub in pendingSubs)
                    {
                        sub.OrderStatus = "Cancelled";
                        sub.CancelledAt = now;
                        sub.CancelledBy = "Customer";
                        sub.CancellationReason = cleanReason;
                        if (wasPaidOnline || string.Equals(sub.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase))
                        {
                            sub.PaymentStatus = "Refunded";
                            sub.RefundedAt = now;
                            if (sub.SellerId.HasValue)
                            {
                                sub.ReconciliationStatus = "Refunded";
                            }
                        }
                        sub.UpdatedAt = now;
                        await MarketplaceOrderService.RestoreStockForOrderItemsAsync(db, sub.Items, now);
                    }

                    foreach (var ptx in order.PaymentTransactions)
                    {
                        if (ptx.Status == "Pending")
                        {
                            ptx.Status = "Cancelled";
                            ptx.FailureReason = "Order cancelled by customer.";
                            ptx.CompletedAt = now;
                            ptx.UpdatedAt = now;
                        }
                        else if (ptx.Status == "Succeeded")
                        {
                            ptx.Status = "Refunded";
                            ptx.UpdatedAt = now;
                        }
                    }

                    order.OrderStatus = "Cancelled";
                    if (wasPaidOnline)
                    {
                        order.PaymentStatus = "Refunded";
                        order.RefundedAt = now;
                    }
                    order.CancelledAt = now;
                    order.CancellationReason = cleanReason;
                    order.UpdatedAt = now;
                    await db.SaveChangesAsync();
                    await tx.CommitAsync();

                    return Results.Ok(new
                    {
                        message = $"Order #{id} and its seller sub-orders have been cancelled. Inventory has been restored.",
                        orderId = id,
                        orderStatus = "Cancelled",
                        cancelledAt = now
                    });
                }

                // Fallback cho đơn hàng legacy trước Phase 3 (chỉ cập nhật khi Pending)
                var rowsAffected = await db.Database.ExecuteSqlRawAsync(
                    @"UPDATE Orders 
                      SET OrderStatus = 'Cancelled',
                          CancelledAt = {0},
                          CancellationReason = {1},
                          UpdatedAt = {0}
                      WHERE Id = {2} AND UserId = {3} AND OrderStatus = 'Pending';",
                    now, cleanReason, id, userId.Value
                );

                if (rowsAffected != 1)
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new
                    {
                        message = "Order cannot be cancelled. It may have already been cancelled, processed, or does not belong to you."
                    });
                }

                await MarketplaceOrderService.RestoreStockForOrderItemsAsync(db, order.Items, now);
                await tx.CommitAsync();

                return Results.Ok(new
                {
                    message = $"Order #{id} has been cancelled successfully. Inventory has been restored.",
                    orderId = id,
                    orderStatus = "Cancelled",
                    cancelledAt = now
                });
            }
            catch (Exception)
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("CancelOrder")
        .WithSummary("Hủy đơn hàng đang chờ xử lý và hoàn trả tồn kho");

        return group;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }

    private static string ComputeSha256(string raw)
    {
        using var sha = SHA256.Create();
        var bytes = sha.ComputeHash(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }
}

public class OutOfStockException : Exception
{
    public OutOfStockException(string message) : base(message) { }
}
