using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class CartEndpoints
{
    public static RouteGroupBuilder MapCartApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/cart")
                          .WithTags("Shopping Cart")
                          .RequireAuthorization();

        // 1. GET /api/cart - Lấy giỏ hàng của tài khoản đang đăng nhập
        group.MapGet("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] IConfiguration config) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var rawItems = await db.CartItems
                .AsNoTracking()
                .Include(c => c.Product)
                    .ThenInclude(p => p!.Seller)
                .Include(c => c.CustomCard)
                .Where(c => c.UserId == userId.Value)
                .OrderBy(c => c.Id)
                .ToListAsync();

            var freeShippingThreshold = config.GetValue<decimal?>("OrderSettings:FreeShippingThreshold") ?? 50.00m;
            var standardShippingFee = config.GetValue<decimal?>("OrderSettings:StandardShippingFee") ?? 5.00m;
            var currency = config["OrderSettings:Currency"] ?? "USD";

            var itemDtos = new List<CartItemDetailDto>();
            decimal subtotal = 0m;
            int totalCount = 0;

            foreach (var item in rawItems)
            {
                var product = item.Product;
                var isCustomCardItem = item.CustomCardId.HasValue;
                var customSnapshot = CustomCardPricingService.TryDeserializeSnapshot(item.CustomDesignSnapshotJson);
                var isCustomCardAllowed = !isCustomCardItem || (
                    item.CustomCard != null &&
                    item.CustomCard.UserId == userId.Value &&
                    !string.Equals(item.CustomCard.Status, "Disabled", StringComparison.OrdinalIgnoreCase)
                );

                var isPubliclyApproved = product != null &&
                    product.ApprovalStatus == "Approved" &&
                    (product.SellerId == null || (product.Seller != null && product.Seller.Status == "Approved"));
                var isStockSufficient = isPubliclyApproved && product!.StockQuantity >= item.Quantity;
                var isAvailable = isPubliclyApproved && isCustomCardAllowed && product!.IsInStock && product.StockQuantity > 0;
                var unitPrice = CustomCardPricingService.ResolveCartItemUnitPrice(item);
                var lineTotal = unitPrice * item.Quantity;

                if (isAvailable && isStockSufficient)
                {
                    subtotal += lineTotal;
                    totalCount += item.Quantity;
                }

                var sellerName = product?.SellerId != null && product.Seller != null
                    ? product.Seller.ShopName
                    : MarketplaceOrderService.OfficialSellerName;
                var productSource = product?.SellerId != null ? "Marketplace" : "Official";

                var displayTitle = isCustomCardItem
                    ? $"{product?.Name ?? "Custom Printed Card"} — {item.CustomCard?.CardName ?? customSnapshot?.CardName ?? $"Design #{item.CustomCardId}"}"
                    : (product?.Name ?? "Discontinued Product");
                var displayImage = isCustomCardItem
                    ? (!string.IsNullOrWhiteSpace(item.CustomCard?.UploadedImageUrl)
                        ? item.CustomCard.UploadedImageUrl!
                        : (!string.IsNullOrWhiteSpace(customSnapshot?.UploadedImageUrl) ? customSnapshot.UploadedImageUrl! : product?.ImageUrl ?? ""))
                    : (product?.ImageUrl ?? "");

                itemDtos.Add(new CartItemDetailDto
                {
                    Id = item.Id,
                    ProductId = item.ProductId,
                    SellerId = product?.SellerId,
                    ProductSource = productSource,
                    SellerName = sellerName,
                    SellerSlug = product?.SellerId != null ? product.Seller?.Slug : null,
                    Title = displayTitle,
                    Image = displayImage,
                    Category = product?.Category ?? "",
                    Price = unitPrice,
                    Quantity = item.Quantity,
                    SelectedSize = item.SelectedSize,
                    SizeKey = item.SizeKey,
                    ItemTotal = lineTotal,
                    AvailableStock = product?.StockQuantity ?? 0,
                    IsStockSufficient = isStockSufficient,
                    IsAvailable = isAvailable,
                    CustomCardId = item.CustomCardId,
                    CustomFinish = item.CustomFinish,
                    CustomDesignSnapshot = customSnapshot
                });
            }

            // Nhóm theo Seller (SellerId == null là Official Store) để tính phí ship riêng cho từng SellerOrder
            var sellerGroups = itemDtos
                .GroupBy(i => i.SellerId)
                .OrderBy(g => g.Key.HasValue ? 1 : 0)
                .ThenBy(g => g.Key ?? 0)
                .Select(g =>
                {
                    var groupItems = g.ToList();
                    var validItems = groupItems.Where(i => i.IsAvailable && i.IsStockSufficient).ToList();
                    decimal grpSub = validItems.Sum(i => i.ItemTotal);
                    bool grpFree = grpSub >= freeShippingThreshold && grpSub > 0m;
                    decimal grpShip = (grpFree || grpSub == 0m) ? 0m : standardShippingFee;
                    decimal grpNeeded = grpFree ? 0m : Math.Max(0m, freeShippingThreshold - grpSub);
                    var first = groupItems[0];

                    return new CartSellerGroupDto
                    {
                        SellerId = g.Key,
                        SourceType = first.ProductSource,
                        SellerName = first.SellerName,
                        SellerSlug = first.SellerSlug,
                        ItemCount = validItems.Sum(i => i.Quantity),
                        Subtotal = grpSub,
                        ShippingFee = grpShip,
                        FreeShippingThreshold = freeShippingThreshold,
                        IsFreeShippingUnlocked = grpFree,
                        AmountNeededForFreeShipping = grpNeeded,
                        TotalAmount = grpSub + grpShip,
                        Items = groupItems
                    };
                })
                .ToList();

            var shippingFee = sellerGroups.Sum(g => g.ShippingFee);
            var isFreeShippingUnlocked = sellerGroups.Count > 0 && subtotal > 0m && sellerGroups.All(g => g.IsFreeShippingUnlocked || g.Subtotal == 0m);
            var amountNeeded = sellerGroups.Count == 1
                ? sellerGroups[0].AmountNeededForFreeShipping
                : sellerGroups.Sum(g => g.AmountNeededForFreeShipping);
            var totalAmount = subtotal + shippingFee;
            var canCheckout = itemDtos.Count > 0 && itemDtos.All(i => i.IsAvailable && i.IsStockSufficient);

            var cartResponse = new CartResponseDto
            {
                Items = itemDtos,
                SellerGroups = sellerGroups,
                TotalItemCount = totalCount,
                Subtotal = subtotal,
                ShippingFee = shippingFee,
                FreeShippingThreshold = freeShippingThreshold,
                IsFreeShippingUnlocked = isFreeShippingUnlocked,
                AmountNeededForFreeShipping = amountNeeded,
                TotalAmount = totalAmount,
                CanCheckout = canCheckout,
                Currency = currency
            };

            return Results.Ok(cartResponse);
        })
        .WithName("GetCart")
        .WithSummary("Lấy giỏ hàng chi tiết của người dùng hiện tại");

        // 2. POST /api/cart/items - Thêm sản phẩm vào giỏ hàng
        group.MapPost("items", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] AddToCartRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            if (req.Quantity <= 0)
            {
                return Results.BadRequest(new { message = "Quantity must be greater than 0." });
            }

            if (req.Quantity > 99)
            {
                return Results.BadRequest(new { message = "Maximum allowed quantity per item is 99." });
            }

            var product = await db.Products
                .Include(p => p.Seller)
                .FirstOrDefaultAsync(p => p.Id == req.ProductId);
            if (product == null || product.ApprovalStatus != "Approved" ||
                (product.SellerId != null && product.Seller?.Status != "Approved"))
            {
                return Results.NotFound(new { message = $"Product with ID #{req.ProductId} is not available for purchase." });
            }

            if (!product.IsInStock || product.StockQuantity <= 0)
            {
                return Results.BadRequest(new { message = $"Product '{product.Name}' is currently out of stock." });
            }

            // Xử lý Custom Printed Card (yêu cầu quyền sở hữu thiết kế + tính giá từ backend)
            string sizeKey;
            string? cleanSelectedSize;
            int? customCardId = null;
            string? customFinish = null;
            string? customSnapshotJson = null;

            bool isCustomPrintProduct = req.CustomCardId.HasValue ||
                product.IsCustom ||
                string.Equals(product.Category, "Custom Printed Cards", StringComparison.OrdinalIgnoreCase);

            if (isCustomPrintProduct)
            {
                if (!req.CustomCardId.HasValue)
                {
                    return Results.BadRequest(new { message = "Please select or save a Custom Card design before ordering a custom printed card." });
                }

                var customCard = await db.CustomCards
                    .FirstOrDefaultAsync(c => c.Id == req.CustomCardId.Value);

                if (customCard == null)
                {
                    return Results.NotFound(new { message = $"Custom card design #{req.CustomCardId.Value} was not found." });
                }

                if (customCard.UserId != userId.Value)
                {
                    return Results.Json(new { message = "You do not have permission to order another user's custom card design." }, statusCode: StatusCodes.Status403Forbidden);
                }

                if (string.Equals(customCard.Status, "Disabled", StringComparison.OrdinalIgnoreCase))
                {
                    return Results.BadRequest(new { message = "This custom card design was disabled by an administrator and cannot be ordered." });
                }

                var pricingCheck = CustomCardPricingService.ValidateAndCalculatePrice(product.Price, req.SelectedSize, req.CustomFinish);
                if (!pricingCheck.IsValid)
                {
                    return Results.BadRequest(new { message = pricingCheck.ErrorMessage });
                }

                customCardId = customCard.Id;
                cleanSelectedSize = pricingCheck.NormalizedSize;
                customFinish = pricingCheck.NormalizedFinish;
                sizeKey = $"CC-{customCard.Id}|{cleanSelectedSize}|{customFinish}".ToUpperInvariant();
                if (sizeKey.Length > 120) sizeKey = sizeKey[..120];
                customSnapshotJson = CustomCardPricingService.SerializeSnapshot(
                    CustomCardPricingService.CreateSnapshot(customCard, cleanSelectedSize!, customFinish!));
            }
            else
            {
                sizeKey = string.IsNullOrWhiteSpace(req.SelectedSize)
                    ? string.Empty
                    : req.SelectedSize.Trim().ToUpperInvariant();
                cleanSelectedSize = string.IsNullOrWhiteSpace(req.SelectedSize)
                    ? null
                    : req.SelectedSize.Trim();
            }

            // Kiểm tra xem sản phẩm cùng SizeKey đã có trong giỏ chưa
            var existingItem = await db.CartItems
                .FirstOrDefaultAsync(c => c.UserId == userId.Value && c.ProductId == req.ProductId && c.SizeKey == sizeKey);

            if (existingItem != null)
            {
                var targetQty = existingItem.Quantity + req.Quantity;
                if (targetQty > product.StockQuantity)
                {
                    return Results.BadRequest(new
                    {
                        message = $"Cannot add {req.Quantity} more. Available stock is {product.StockQuantity} (you already have {existingItem.Quantity} in cart)."
                    });
                }

                existingItem.Quantity = targetQty;
                if (customSnapshotJson != null)
                {
                    existingItem.CustomDesignSnapshotJson = customSnapshotJson;
                }
                existingItem.UpdatedAt = DateTime.UtcNow;
            }
            else
            {
                if (req.Quantity > product.StockQuantity)
                {
                    return Results.BadRequest(new
                    {
                        message = $"Requested quantity ({req.Quantity}) exceeds available stock ({product.StockQuantity})."
                    });
                }

                var newItem = new DbCartItem
                {
                    UserId = userId.Value,
                    ProductId = req.ProductId,
                    Quantity = req.Quantity,
                    SelectedSize = cleanSelectedSize,
                    SizeKey = sizeKey,
                    CustomCardId = customCardId,
                    CustomFinish = customFinish,
                    CustomDesignSnapshotJson = customSnapshotJson,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };

                await db.CartItems.AddAsync(newItem);
            }

            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                message = $"Added '{product.Name}' to cart successfully.",
                productId = product.Id,
                productName = product.Name
            });
        })
        .WithName("AddToCart")
        .WithSummary("Thêm sản phẩm vào giỏ hàng");

        // 3. PUT /api/cart/items/{id} - Cập nhật số lượng của một dòng trong giỏ
        group.MapPut("items/{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] UpdateCartItemRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            if (req.Quantity <= 0)
            {
                return Results.BadRequest(new { message = "Quantity must be greater than 0." });
            }

            if (req.Quantity > 99)
            {
                return Results.BadRequest(new { message = "Maximum allowed quantity per item is 99." });
            }

            var item = await db.CartItems
                .Include(c => c.Product)
                    .ThenInclude(p => p!.Seller)
                .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId.Value);

            if (item == null)
            {
                return Results.NotFound(new { message = $"Cart item #{id} not found in your cart." });
            }

            if (item.Product == null || item.Product.ApprovalStatus != "Approved" ||
                (item.Product.SellerId != null && item.Product.Seller?.Status != "Approved"))
            {
                return Results.BadRequest(new { message = "This product is no longer available for purchase." });
            }

            if (req.Quantity > item.Product.StockQuantity)
            {
                return Results.BadRequest(new
                {
                    message = $"Requested quantity ({req.Quantity}) exceeds available stock ({item.Product.StockQuantity})."
                });
            }

            item.Quantity = req.Quantity;
            item.UpdatedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                message = "Cart item quantity updated.",
                id = item.Id,
                quantity = item.Quantity
            });
        })
        .WithName("UpdateCartItem")
        .WithSummary("Cập nhật số lượng sản phẩm trong giỏ hàng");

        // 4. DELETE /api/cart/items/{id} - Xóa một món khỏi giỏ hàng
        group.MapDelete("items/{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var item = await db.CartItems
                .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId.Value);

            if (item == null)
            {
                return Results.NotFound(new { message = $"Cart item #{id} not found in your cart." });
            }

            db.CartItems.Remove(item);
            await db.SaveChangesAsync();

            return Results.Ok(new { message = $"Cart item #{id} removed successfully.", id });
        })
        .WithName("RemoveCartItem")
        .WithSummary("Xóa một sản phẩm khỏi giỏ hàng");

        // 5. DELETE /api/cart - Xóa sạch toàn bộ giỏ hàng của người dùng
        group.MapDelete("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var items = await db.CartItems
                .Where(c => c.UserId == userId.Value)
                .ToListAsync();

            if (items.Count > 0)
            {
                db.CartItems.RemoveRange(items);
                await db.SaveChangesAsync();
            }

            return Results.Ok(new { message = "Cart cleared successfully.", count = items.Count });
        })
        .WithName("ClearCart")
        .WithSummary("Xóa toàn bộ giỏ hàng của người dùng");

        return group;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
