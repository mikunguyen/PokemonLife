using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace AspireApp1.Server.Endpoints;

public static class EcommerceEnhancementEndpoints
{
    public static IEndpointRouteBuilder MapEcommerceEnhancementApi(this IEndpointRouteBuilder routes)
    {
        // =====================================================================
        // 1. USER ADDRESS BOOK (/api/account/addresses)
        // =====================================================================
        var addrGroup = routes.MapGroup("api/account/addresses")
                              .WithTags("User Address Book")
                              .RequireAuthorization();

        addrGroup.MapGet("", async (HttpContext ctx, [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var list = await db.UserAddresses
                .AsNoTracking()
                .Where(a => a.UserId == userId.Value)
                .OrderByDescending(a => a.IsDefault)
                .ThenByDescending(a => a.UpdatedAt)
                .ToListAsync();

            return Results.Ok(list.Select(UserAddressResponseDto.FromEntity).ToList());
        })
        .WithName("GetMyAddresses");

        addrGroup.MapPost("", async (
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromBody] UserAddressUpsertRequest req) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var validationErr = ValidateAddressRequest(req);
            if (validationErr != null) return Results.BadRequest(new { message = validationErr });

            var existingCount = await db.UserAddresses.CountAsync(a => a.UserId == userId.Value);
            if (existingCount >= 10)
            {
                return Results.BadRequest(new { message = "Maximum 10 saved addresses per account." });
            }

            bool makeDefault = req.IsDefault || existingCount == 0;
            var now = DateTime.UtcNow;

            if (makeDefault)
            {
                await db.UserAddresses
                    .Where(a => a.UserId == userId.Value && a.IsDefault)
                    .ExecuteUpdateAsync(s => s.SetProperty(a => a.IsDefault, false));
            }

            var entity = new DbUserAddress
            {
                UserId = userId.Value,
                Label = req.Label.Trim(),
                RecipientName = req.RecipientName.Trim(),
                PhoneNumber = req.PhoneNumber.Trim(),
                ShippingAddress = req.ShippingAddress.Trim(),
                IsDefault = makeDefault,
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.UserAddresses.AddAsync(entity);
            await db.SaveChangesAsync();

            return Results.Created($"/api/account/addresses/{entity.Id}", UserAddressResponseDto.FromEntity(entity));
        })
        .WithName("CreateMyAddress");

        addrGroup.MapPut("{id:int}", async (
            int id,
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromBody] UserAddressUpsertRequest req) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var addr = await db.UserAddresses.FirstOrDefaultAsync(a => a.Id == id);
            if (addr == null) return Results.NotFound(new { message = $"Address #{id} not found." });
            if (addr.UserId != userId.Value) return Results.Json(new { message = "Forbidden: You do not own this address." }, statusCode: StatusCodes.Status403Forbidden);

            var validationErr = ValidateAddressRequest(req);
            if (validationErr != null) return Results.BadRequest(new { message = validationErr });

            if (req.IsDefault && !addr.IsDefault)
            {
                await db.UserAddresses
                    .Where(a => a.UserId == userId.Value && a.IsDefault)
                    .ExecuteUpdateAsync(s => s.SetProperty(a => a.IsDefault, false));
            }

            addr.Label = req.Label.Trim();
            addr.RecipientName = req.RecipientName.Trim();
            addr.PhoneNumber = req.PhoneNumber.Trim();
            addr.ShippingAddress = req.ShippingAddress.Trim();
            if (req.IsDefault) addr.IsDefault = true;
            addr.UpdatedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();
            return Results.Ok(UserAddressResponseDto.FromEntity(addr));
        })
        .WithName("UpdateMyAddress");

        addrGroup.MapPost("{id:int}/default", async (
            int id,
            HttpContext ctx,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var addr = await db.UserAddresses.FirstOrDefaultAsync(a => a.Id == id);
            if (addr == null) return Results.NotFound(new { message = $"Address #{id} not found." });
            if (addr.UserId != userId.Value) return Results.Json(new { message = "Forbidden: You do not own this address." }, statusCode: StatusCodes.Status403Forbidden);

            await db.UserAddresses
                .Where(a => a.UserId == userId.Value && a.IsDefault)
                .ExecuteUpdateAsync(s => s.SetProperty(a => a.IsDefault, false));

            addr.IsDefault = true;
            addr.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            return Results.Ok(UserAddressResponseDto.FromEntity(addr));
        })
        .WithName("SetDefaultMyAddress");

        addrGroup.MapDelete("{id:int}", async (
            int id,
            HttpContext ctx,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var addr = await db.UserAddresses.FirstOrDefaultAsync(a => a.Id == id);
            if (addr == null) return Results.NotFound(new { message = $"Address #{id} not found." });
            if (addr.UserId != userId.Value) return Results.Json(new { message = "Forbidden: You do not own this address." }, statusCode: StatusCodes.Status403Forbidden);

            bool wasDefault = addr.IsDefault;
            db.UserAddresses.Remove(addr);
            await db.SaveChangesAsync();

            if (wasDefault)
            {
                var nextDefault = await db.UserAddresses
                    .Where(a => a.UserId == userId.Value)
                    .OrderByDescending(a => a.UpdatedAt)
                    .FirstOrDefaultAsync();
                if (nextDefault != null)
                {
                    nextDefault.IsDefault = true;
                    await db.SaveChangesAsync();
                }
            }

            return Results.Ok(new { message = "Address deleted.", id });
        })
        .WithName("DeleteMyAddress");

        // =====================================================================
        // 2. PRODUCT GALLERY IMAGES (/api/products/{id}/images)
        // =====================================================================
        routes.MapPost("api/products/{id:int}/images", async (
            int id,
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromBody] ProductImageAddRequest req) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var product = await db.Products.Include(p => p.Images).FirstOrDefaultAsync(p => p.Id == id);
            if (product == null) return Results.NotFound(new { message = $"Product #{id} not found." });

            bool isAdmin = ctx.User.IsInRole("Admin");
            if (!isAdmin)
            {
                var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId.Value && s.Status == "Approved");
                if (seller == null || product.SellerId != seller.Id)
                {
                    return Results.Json(new { message = "Forbidden: Only Administrators or the owning Seller may manage product images." }, statusCode: StatusCodes.Status403Forbidden);
                }
            }

            var cleanUrl = req.ImageUrl?.Trim();
            if (string.IsNullOrWhiteSpace(cleanUrl) ||
                (!cleanUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                 !cleanUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                 !cleanUrl.StartsWith("/")))
            {
                return Results.BadRequest(new { message = "Valid ImageUrl (http/https or relative path) is required." });
            }

            if (product.Images.Count >= 8)
            {
                return Results.BadRequest(new { message = "Maximum 8 gallery images allowed per product." });
            }

            var img = new DbProductImage
            {
                ProductId = product.Id,
                ImageUrl = cleanUrl,
                AltText = string.IsNullOrWhiteSpace(req.AltText) ? product.Name : req.AltText.Trim(),
                SortOrder = req.SortOrder > 0 ? req.SortOrder : (product.Images.Count + 1),
                CreatedAt = DateTime.UtcNow
            };

            await db.ProductImages.AddAsync(img);
            await db.SaveChangesAsync();

            return Results.Created($"/api/products/{product.Id}/images/{img.Id}", new
            {
                id = img.Id,
                productId = img.ProductId,
                imageUrl = img.ImageUrl,
                altText = img.AltText,
                sortOrder = img.SortOrder
            });
        })
        .RequireAuthorization()
        .WithName("AddProductGalleryImage");

        routes.MapDelete("api/products/{id:int}/images/{imageId:int}", async (
            int id,
            int imageId,
            HttpContext ctx,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id);
            if (product == null) return Results.NotFound(new { message = $"Product #{id} not found." });

            bool isAdmin = ctx.User.IsInRole("Admin");
            if (!isAdmin)
            {
                var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId.Value && s.Status == "Approved");
                if (seller == null || product.SellerId != seller.Id)
                {
                    return Results.Json(new { message = "Forbidden: Only Administrators or the owning Seller may delete product images." }, statusCode: StatusCodes.Status403Forbidden);
                }
            }

            var img = await db.ProductImages.FirstOrDefaultAsync(i => i.Id == imageId && i.ProductId == id);
            if (img == null) return Results.NotFound(new { message = $"Image #{imageId} not found on product #{id}." });

            db.ProductImages.Remove(img);
            await db.SaveChangesAsync();
            return Results.Ok(new { message = "Gallery image removed.", id = imageId });
        })
        .RequireAuthorization()
        .WithName("DeleteProductGalleryImage");

        // =====================================================================
        // 3. PUBLIC & CHECKOUT VOUCHER ENDPOINTS (/api/vouchers)
        // =====================================================================
        var voucherGroup = routes.MapGroup("api/vouchers")
                                 .WithTags("Vouchers");

        voucherGroup.MapGet("available", async ([FromServices] PokemonDbContext db) =>
        {
            var now = DateTime.UtcNow;
            var all = await db.Vouchers
                .AsNoTracking()
                .Include(v => v.Seller)
                .Where(v => v.IsActive)
                .OrderByDescending(v => v.CreatedAt)
                .ToListAsync();

            var active = all
                .Where(v => (!v.StartsAt.HasValue || now >= v.StartsAt.Value) &&
                            (!v.ExpiresAt.HasValue || now <= v.ExpiresAt.Value) &&
                            (!v.UsageLimit.HasValue || v.UsedCount < v.UsageLimit.Value))
                .Select(VoucherResponseDto.FromEntity)
                .ToList();

            return Results.Ok(active);
        })
        .AllowAnonymous()
        .WithName("GetAvailableVouchers");

        voucherGroup.MapPost("preview", async (
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromServices] IConfiguration config,
            [FromBody] VoucherPreviewRequest req) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var cartItems = await db.CartItems
                .AsNoTracking()
                .Include(c => c.Product)
                    .ThenInclude(p => p!.Seller)
                .Include(c => c.CustomCard)
                .Where(c => c.UserId == userId.Value)
                .ToListAsync();

            if (cartItems.Count == 0)
            {
                return Results.BadRequest(new { message = "Your cart is empty." });
            }

            var standardShippingFee = config.GetValue<decimal?>("OrderSettings:StandardShippingFee") ?? 5.00m;
            var freeShippingThreshold = config.GetValue<decimal?>("OrderSettings:FreeShippingThreshold") ?? 50.00m;

            var groups = MarketplaceOrderService.GroupCartItemsBySeller(cartItems, standardShippingFee, freeShippingThreshold);
            var eval = await VoucherService.EvaluateForCartGroupsAsync(db, userId.Value, req.VoucherCode, groups, DateTime.UtcNow);

            if (!eval.IsValid || eval.Voucher == null)
            {
                return Results.BadRequest(new { message = eval.ErrorMessage ?? "Invalid voucher code." });
            }

            decimal subtotal = groups.Sum(g => g.Subtotal);
            decimal shippingFee = groups.Sum(g => g.ShippingFee);
            decimal finalTotal = Math.Max(0m, subtotal - eval.TotalDiscount) + shippingFee;

            return Results.Ok(new
            {
                valid = true,
                voucher = VoucherResponseDto.FromEntity(eval.Voucher),
                subtotal,
                shippingFee,
                discountAmount = eval.TotalDiscount,
                finalTotal,
                groupDiscounts = eval.GroupDiscountByKey
            });
        })
        .RequireAuthorization()
        .WithName("PreviewVoucher");

        // =====================================================================
        // 4. ADMIN VOUCHER MANAGEMENT (/api/admin/vouchers)
        // =====================================================================
        var adminVouchers = routes.MapGroup("api/admin/vouchers")
                                  .WithTags("Admin Vouchers")
                                  .RequireAuthorization("AdminOnly");

        adminVouchers.MapGet("", async ([FromServices] PokemonDbContext db) =>
        {
            var list = await db.Vouchers
                .AsNoTracking()
                .Include(v => v.Seller)
                .OrderByDescending(v => v.CreatedAt)
                .ToListAsync();
            return Results.Ok(list.Select(VoucherResponseDto.FromEntity).ToList());
        })
        .WithName("AdminGetVouchers");

        adminVouchers.MapPost("", async (
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromBody] VoucherUpsertRequest req) =>
        {
            var adminId = GetCurrentUserId(ctx);
            if (adminId == null) return Results.Unauthorized();

            var cleanCode = (req.Code ?? string.Empty).Trim().ToUpperInvariant();
            if (cleanCode.Length < 3 || cleanCode.Contains(' '))
            {
                return Results.BadRequest(new { message = "Voucher code must be 3–40 characters without spaces." });
            }

            if (await db.Vouchers.AnyAsync(v => v.Code == cleanCode))
            {
                return Results.Conflict(new { message = $"Voucher code '{cleanCode}' already exists." });
            }

            var scope = string.Equals(req.ScopeType, "All", StringComparison.OrdinalIgnoreCase) ? "All" : "Official";
            var discountType = string.Equals(req.DiscountType, "FixedAmount", StringComparison.OrdinalIgnoreCase) ? "FixedAmount" : "Percent";
            if (discountType == "Percent" && (req.DiscountValue <= 0 || req.DiscountValue > 90))
            {
                return Results.BadRequest(new { message = "Percentage discount must be between 1% and 90%." });
            }

            var now = DateTime.UtcNow;
            var voucher = new DbVoucher
            {
                Code = cleanCode,
                Title = req.Title.Trim(),
                Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
                ScopeType = scope,
                SellerId = null,
                DiscountType = discountType,
                DiscountValue = req.DiscountValue,
                MaxDiscountAmount = req.MaxDiscountAmount,
                MinOrderSubtotal = req.MinOrderSubtotal,
                UsageLimit = req.UsageLimit,
                UsedCount = 0,
                StartsAt = req.StartsAt,
                ExpiresAt = req.ExpiresAt,
                IsActive = req.IsActive,
                CreatedByUserId = adminId.Value,
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.Vouchers.AddAsync(voucher);
            await db.SaveChangesAsync();
            return Results.Created($"/api/admin/vouchers/{voucher.Id}", VoucherResponseDto.FromEntity(voucher));
        })
        .WithName("AdminCreateVoucher");

        adminVouchers.MapPut("{id:int}/toggle", async (int id, [FromServices] PokemonDbContext db) =>
        {
            var voucher = await db.Vouchers.Include(v => v.Seller).FirstOrDefaultAsync(v => v.Id == id);
            if (voucher == null) return Results.NotFound(new { message = $"Voucher #{id} not found." });
            voucher.IsActive = !voucher.IsActive;
            voucher.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            return Results.Ok(VoucherResponseDto.FromEntity(voucher));
        })
        .WithName("AdminToggleVoucher");

        // =====================================================================
        // 5. SELLER VOUCHER MANAGEMENT (/api/seller/vouchers)
        // =====================================================================
        var sellerVouchers = routes.MapGroup("api/seller/vouchers")
                                   .WithTags("Seller Vouchers")
                                   .RequireAuthorization();

        sellerVouchers.MapGet("", async (HttpContext ctx, [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId.Value && s.Status == "Approved");
            if (seller == null) return Results.Json(new { message = "Approved Seller account required." }, statusCode: StatusCodes.Status403Forbidden);

            var list = await db.Vouchers
                .AsNoTracking()
                .Include(v => v.Seller)
                .Where(v => v.SellerId == seller.Id)
                .OrderByDescending(v => v.CreatedAt)
                .ToListAsync();

            return Results.Ok(list.Select(VoucherResponseDto.FromEntity).ToList());
        })
        .WithName("SellerGetVouchers");

        sellerVouchers.MapPost("", async (
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromBody] VoucherUpsertRequest req) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId.Value && s.Status == "Approved");
            if (seller == null) return Results.Json(new { message = "Approved Seller account required." }, statusCode: StatusCodes.Status403Forbidden);

            var cleanCode = (req.Code ?? string.Empty).Trim().ToUpperInvariant();
            if (cleanCode.Length < 3 || cleanCode.Contains(' '))
            {
                return Results.BadRequest(new { message = "Voucher code must be 3–40 characters without spaces." });
            }

            if (await db.Vouchers.AnyAsync(v => v.Code == cleanCode))
            {
                return Results.Conflict(new { message = $"Voucher code '{cleanCode}' already exists." });
            }

            var discountType = string.Equals(req.DiscountType, "FixedAmount", StringComparison.OrdinalIgnoreCase) ? "FixedAmount" : "Percent";
            if (discountType == "Percent" && (req.DiscountValue <= 0 || req.DiscountValue > 80))
            {
                return Results.BadRequest(new { message = "Seller percentage discount must be between 1% and 80%." });
            }

            var now = DateTime.UtcNow;
            var voucher = new DbVoucher
            {
                Code = cleanCode,
                Title = req.Title.Trim(),
                Description = string.IsNullOrWhiteSpace(req.Description) ? null : req.Description.Trim(),
                ScopeType = "Marketplace",
                SellerId = seller.Id,
                DiscountType = discountType,
                DiscountValue = req.DiscountValue,
                MaxDiscountAmount = req.MaxDiscountAmount,
                MinOrderSubtotal = req.MinOrderSubtotal,
                UsageLimit = req.UsageLimit,
                UsedCount = 0,
                StartsAt = req.StartsAt,
                ExpiresAt = req.ExpiresAt,
                IsActive = req.IsActive,
                CreatedByUserId = userId.Value,
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.Vouchers.AddAsync(voucher);
            await db.SaveChangesAsync();
            voucher.Seller = seller;
            return Results.Created($"/api/seller/vouchers/{voucher.Id}", VoucherResponseDto.FromEntity(voucher));
        })
        .WithName("SellerCreateVoucher");

        sellerVouchers.MapPut("{id:int}/toggle", async (
            int id,
            HttpContext ctx,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var seller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == userId.Value && s.Status == "Approved");
            if (seller == null) return Results.Json(new { message = "Approved Seller account required." }, statusCode: StatusCodes.Status403Forbidden);

            var voucher = await db.Vouchers.Include(v => v.Seller).FirstOrDefaultAsync(v => v.Id == id);
            if (voucher == null) return Results.NotFound(new { message = $"Voucher #{id} not found." });
            if (voucher.SellerId != seller.Id)
            {
                return Results.Json(new { message = "Forbidden: You cannot modify another seller's voucher." }, statusCode: StatusCodes.Status403Forbidden);
            }

            voucher.IsActive = !voucher.IsActive;
            voucher.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
            return Results.Ok(VoucherResponseDto.FromEntity(voucher));
        })
        .WithName("SellerToggleVoucher");

        return routes;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var raw = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out int id) ? id : null;
    }

    private static string? ValidateAddressRequest(UserAddressUpsertRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Label) || req.Label.Trim().Length > 40)
            return "Label is required (max 40 characters).";
        if (string.IsNullOrWhiteSpace(req.RecipientName) || req.RecipientName.Trim().Length < 2)
            return "RecipientName is required (min 2 characters).";
        if (string.IsNullOrWhiteSpace(req.PhoneNumber) || req.PhoneNumber.Trim().Length < 8)
            return "Valid PhoneNumber is required (min 8 digits).";
        if (string.IsNullOrWhiteSpace(req.ShippingAddress) || req.ShippingAddress.Trim().Length < 5)
            return "ShippingAddress is required (min 5 characters).";
        return null;
    }
}
