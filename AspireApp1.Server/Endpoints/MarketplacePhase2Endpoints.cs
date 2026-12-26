using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Endpoints;

public static class MarketplacePhase2Endpoints
{
    private static readonly HashSet<string> ValidProductTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Original", "Limited Edition", "Artisan", "Collab"
    };

    public static IEndpointRouteBuilder MapMarketplacePhase2Api(this IEndpointRouteBuilder routes)
    {
        // =====================================================================
        // 1. CUSTOMER UNIFIED CATALOG & STOREFRONT PRODUCTS (/api/marketplace)
        // =====================================================================
        var marketGroup = routes.MapGroup("api/marketplace")
                                .WithTags("Marketplace Catalog");

        marketGroup.MapGet("products", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? source = "All",
            [FromQuery] string? category = null,
            [FromQuery] string? search = null,
            [FromQuery] string? sellerSlug = null,
            [FromQuery] string? section = null,
            [FromQuery] string? brand = null,
            [FromQuery] string? condition = null,
            [FromQuery] decimal? minPrice = null,
            [FromQuery] decimal? maxPrice = null,
            [FromQuery] bool? inStockOnly = null,
            [FromQuery] string? sortBy = "featured",
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 24) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.Products
                .AsNoTracking()
                .Include(p => p.Seller)
                .Include(p => p.Images)
                .Where(p => p.ApprovalStatus == "Approved" &&
                            (p.SellerId == null || (p.Seller != null && p.Seller.Status == "Approved")))
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(source) && !source.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(source.Trim(), "Official", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.ProductSource == "Official" && p.SellerId == null);
                }
                else if (string.Equals(source.Trim(), "Marketplace", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.ProductSource == "Marketplace" && p.SellerId != null);
                }
            }

            if (string.Equals(section?.Trim(), "TradingCards", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => p.IsTradingCard);
            }
            else if (string.Equals(section?.Trim(), "Merchandise", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => !p.IsTradingCard);
            }

            if (!string.IsNullOrWhiteSpace(sellerSlug))
            {
                var slugTerm = sellerSlug.Trim().ToLowerInvariant();
                query = query.Where(p => p.Seller != null && p.Seller.Slug == slugTerm);
            }

            if (!string.IsNullOrWhiteSpace(category) && !category.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var catTerm = category.Trim().ToLower();
                query = query.Where(p => p.Category.ToLower() == catTerm);
            }

            if (!string.IsNullOrWhiteSpace(brand) && !brand.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var brandTerm = brand.Trim().ToLower();
                query = query.Where(p => p.Brand.ToLower() == brandTerm);
            }

            if (!string.IsNullOrWhiteSpace(condition) && !condition.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var condTerm = condition.Trim().ToLower();
                query = query.Where(p => p.ProductCondition.ToLower() == condTerm);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim().ToLower();
                query = query.Where(p =>
                    p.Name.ToLower().Contains(s) ||
                    p.Category.ToLower().Contains(s) ||
                    p.Brand.ToLower().Contains(s) ||
                    p.Description.ToLower().Contains(s) ||
                    (p.FeaturedPokemon != null && p.FeaturedPokemon.ToLower().Contains(s)) ||
                    (p.Seller != null && p.Seller.ShopName.ToLower().Contains(s)));
            }

            if (inStockOnly == true)
            {
                query = query.Where(p => p.IsInStock && p.StockQuantity > 0);
            }

            // SQLite stores decimal Price as TEXT, so price range & sorting happen cleanly in C# decimal after filtering
            var allMatched = await query.ToListAsync();
            var availableBrands = allMatched
                .Select(p => string.IsNullOrWhiteSpace(p.Brand) ? "PokémonLife" : p.Brand)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(b => b)
                .ToList();
            var availableConditions = allMatched
                .Select(p => string.IsNullOrWhiteSpace(p.ProductCondition) ? "New" : p.ProductCondition)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(c => c)
                .ToList();

            if (minPrice.HasValue)
            {
                allMatched = allMatched.Where(p => p.Price >= minPrice.Value).ToList();
            }
            if (maxPrice.HasValue)
            {
                allMatched = allMatched.Where(p => p.Price <= maxPrice.Value).ToList();
            }

            IEnumerable<DbProduct> sorted = sortBy switch
            {
                "price-low" => allMatched.OrderBy(p => p.Price).ThenBy(p => p.Id),
                "price-high" => allMatched.OrderByDescending(p => p.Price).ThenBy(p => p.Id),
                "rating" => allMatched.OrderByDescending(p => p.Rating).ThenBy(p => p.Id),
                "newest" => allMatched.OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id),
                _ => allMatched.OrderByDescending(p => p.Badge != null).ThenBy(p => p.Id)
            };

            var totalCount = allMatched.Count;
            var paged = sorted
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(ProductResponseDto.FromEntity)
                .ToList();

            return Results.Ok(new
            {
                products = paged,
                totalCount,
                officialCount = allMatched.Count(p => p.ProductSource == "Official"),
                marketplaceCount = allMatched.Count(p => p.ProductSource == "Marketplace"),
                tradingCardCount = allMatched.Count(p => p.IsTradingCard),
                merchandiseCount = allMatched.Count(p => !p.IsTradingCard),
                availableBrands,
                availableConditions,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetMarketplaceCatalog")
        .WithSummary("Duyệt danh mục thống nhất cả Official Store và Marketplace")
        .AllowAnonymous();

        marketGroup.MapGet("products/{id:int}", async ([FromServices] PokemonDbContext db, int id) =>
        {
            var product = await db.Products
                .AsNoTracking()
                .Include(p => p.Seller)
                .Include(p => p.Images)
                .FirstOrDefaultAsync(p =>
                    p.Id == id &&
                    p.ApprovalStatus == "Approved" &&
                    (p.SellerId == null || (p.Seller != null && p.Seller.Status == "Approved")));

            if (product == null)
            {
                return Results.NotFound(new { message = $"Product #{id} was not found or is not publicly available." });
            }

            return Results.Ok(ProductResponseDto.FromEntity(product));
        })
        .WithName("GetMarketplaceProductDetail")
        .WithSummary("Xem chi tiết sản phẩm hợp lệ trên Marketplace / Official Store")
        .AllowAnonymous();

        marketGroup.MapGet("sellers/{slug}/products", async (
            [FromServices] PokemonDbContext db,
            string slug,
            [FromQuery] string? category = null,
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 24) =>
        {
            var cleanSlug = slug.Trim().ToLowerInvariant();
            var seller = await db.Sellers
                .AsNoTracking()
                .FirstOrDefaultAsync(s => s.Slug == cleanSlug && s.Status == "Approved");

            if (seller == null)
            {
                return Results.NotFound(new { message = $"Seller storefront '{slug}' was not found or is currently unavailable." });
            }

            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.Products
                .AsNoTracking()
                .Include(p => p.Seller)
                .Where(p => p.SellerId == seller.Id && p.ApprovalStatus == "Approved")
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(category) && !category.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var catTerm = category.Trim().ToLower();
                query = query.Where(p => p.Category.ToLower() == catTerm);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim().ToLower();
                query = query.Where(p =>
                    p.Name.ToLower().Contains(s) ||
                    p.Description.ToLower().Contains(s));
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(p => p.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return Results.Ok(new
            {
                products = items.Select(ProductResponseDto.FromEntity).ToList(),
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetPublicSellerProducts")
        .WithSummary("Lấy danh sách sản phẩm đã duyệt của một Seller Storefront")
        .AllowAnonymous();

        // =====================================================================
        // 2. SELLER PRODUCT & INVENTORY MANAGEMENT (/api/seller/products)
        // =====================================================================
        var sellerProdGroup = routes.MapGroup("api/seller/products")
            .WithTags("Seller Products")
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

        sellerProdGroup.MapGet("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromQuery] string? approvalStatus = "All",
            [FromQuery] string? search = null,
            [FromQuery] string? category = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.Products
                .AsNoTracking()
                .Include(p => p.Seller)
                .Include(p => p.ModerationHistory)
                    .ThenInclude(m => m.ActorUser)
                .Where(p => p.SellerId == seller.Id)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(approvalStatus) && !approvalStatus.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = approvalStatus.Trim();
                query = query.Where(p => p.ApprovalStatus == st);
            }

            if (!string.IsNullOrWhiteSpace(category) && !category.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var cat = category.Trim().ToLower();
                query = query.Where(p => p.Category.ToLower() == cat);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim().ToLower();
                query = query.Where(p => p.Name.ToLower().Contains(s) || p.Category.ToLower().Contains(s));
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(p => p.UpdatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var summary = new
            {
                total = await db.Products.CountAsync(p => p.SellerId == seller.Id),
                draft = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Draft"),
                pending = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Pending"),
                approved = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Approved"),
                rejected = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Rejected"),
                suspended = await db.Products.CountAsync(p => p.SellerId == seller.Id && p.ApprovalStatus == "Suspended")
            };

            return Results.Ok(new
            {
                products = items.Select(SellerProductDto.FromEntityWithHistory).ToList(),
                summary,
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("GetMySellerProducts")
        .WithSummary("Seller xem danh sách sản phẩm và lịch sử kiểm duyệt của chính mình");

        sellerProdGroup.MapGet("{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var product = await db.Products
                .AsNoTracking()
                .Include(p => p.Seller)
                .Include(p => p.ModerationHistory).ThenInclude(m => m.ActorUser)
                .FirstOrDefaultAsync(p => p.Id == id && p.SellerId == seller.Id);

            if (product == null)
            {
                return Results.NotFound(new { message = $"Product #{id} was not found in your store." });
            }

            return Results.Ok(SellerProductDto.FromEntityWithHistory(product));
        })
        .WithName("GetMySellerProductDetail");

        sellerProdGroup.MapPost("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] SellerCreateProductRequest req) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var userId = GetCurrentUserId(httpContext)!.Value;

            var validationErr = await ValidateSellerProductInputAsync(db, req);
            if (validationErr != null)
            {
                return Results.BadRequest(new { message = validationErr });
            }

            var now = DateTime.UtcNow;
            var initialStatus = req.SubmitForReview ? "Pending" : "Draft";
            var actionName = req.SubmitForReview ? "Submitted" : "Draft";

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var cleanName = req.Name.Trim();
                var slug = await EnsureUniqueProductSlugAsync(db, cleanName, null);

                var product = new DbProduct
                {
                    Name = cleanName,
                    Slug = slug,
                    Category = req.Category.Trim(),
                    ProductType = NormalizeProductType(req.ProductType),
                    Price = req.Price,
                    OriginalPrice = req.OriginalPrice > req.Price ? req.OriginalPrice : null,
                    Rating = 5.0,
                    ReviewCount = 0,
                    StockQuantity = req.StockQuantity,
                    IsInStock = req.StockQuantity > 0,
                    ImageUrl = req.ImageUrl.Trim(),
                    Description = req.Description.Trim(),
                    Material = string.IsNullOrWhiteSpace(req.Material) ? null : req.Material.Trim(),
                    Dimensions = string.IsNullOrWhiteSpace(req.Dimensions) ? null : req.Dimensions.Trim(),
                    AvailableSizes = string.IsNullOrWhiteSpace(req.AvailableSizes) ? null : req.AvailableSizes.Trim(),
                    AvailableModels = string.IsNullOrWhiteSpace(req.AvailableModels) ? null : req.AvailableModels.Trim(),
                    FeaturedPokemon = string.IsNullOrWhiteSpace(req.FeaturedPokemon) ? null : req.FeaturedPokemon.Trim(),
                    PokemonDexNumber = string.IsNullOrWhiteSpace(req.PokemonDexNumber) ? null : req.PokemonDexNumber.Trim(),
                    IsCustom = true,
                    SellerId = seller.Id,
                    ProductSource = "Marketplace",
                    ApprovalStatus = initialStatus,
                    ApprovedAt = null,
                    ApprovedBy = null,
                    RejectionReason = null,
                    CreatedAt = now,
                    UpdatedAt = now
                };

                await db.Products.AddAsync(product);
                await db.SaveChangesAsync();

                await db.ProductModerations.AddAsync(new DbProductModeration
                {
                    ProductId = product.Id,
                    SellerId = seller.Id,
                    Action = actionName,
                    PreviousStatus = null,
                    NewStatus = initialStatus,
                    ActorUserId = userId,
                    ActorRole = "Seller",
                    Note = req.SubmitForReview ? "Product created and submitted for Admin moderation." : "Product saved as Draft.",
                    CreatedAt = now
                });

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var hydrated = await db.Products
                    .AsNoTracking()
                    .Include(p => p.Seller)
                    .Include(p => p.ModerationHistory).ThenInclude(m => m.ActorUser)
                    .FirstAsync(p => p.Id == product.Id);

                return Results.Created($"/api/seller/products/{product.Id}", SellerProductDto.FromEntityWithHistory(hydrated));
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("SellerCreateProduct")
        .WithSummary("Seller tạo sản phẩm Marketplace mới (Draft hoặc Pending moderation)");

        sellerProdGroup.MapPut("{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] SellerUpdateProductRequest req) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var userId = GetCurrentUserId(httpContext)!.Value;

            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id);
            if (product == null || product.SellerId != seller.Id)
            {
                return Results.NotFound(new { message = $"Product #{id} was not found in your store." });
            }

            if (product.ApprovalStatus == "Suspended")
            {
                return Results.BadRequest(new { message = "Suspended products cannot be edited directly. Contact Admin for appeal or reinstatement." });
            }

            var validationErr = await ValidateSellerProductInputAsync(db, req);
            if (validationErr != null)
            {
                return Results.BadRequest(new { message = validationErr });
            }

            var now = DateTime.UtcNow;
            var prevStatus = product.ApprovalStatus;
            string nextStatus = req.SubmitForReview ? "Pending" : (prevStatus == "Draft" ? "Draft" : "Pending");
            string modAction = prevStatus == "Draft"
                ? (req.SubmitForReview ? "Submitted" : "Draft")
                : "Resubmitted";

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var cleanName = req.Name.Trim();
                if (!string.Equals(product.Name, cleanName, StringComparison.Ordinal))
                {
                    product.Name = cleanName;
                    product.Slug = await EnsureUniqueProductSlugAsync(db, cleanName, product.Id);
                }

                product.Category = req.Category.Trim();
                product.ProductType = NormalizeProductType(req.ProductType);
                product.Price = req.Price;
                product.OriginalPrice = req.OriginalPrice > req.Price ? req.OriginalPrice : null;
                product.StockQuantity = req.StockQuantity;
                product.IsInStock = req.StockQuantity > 0;
                product.ImageUrl = req.ImageUrl.Trim();
                product.Description = req.Description.Trim();
                product.Material = string.IsNullOrWhiteSpace(req.Material) ? null : req.Material.Trim();
                product.Dimensions = string.IsNullOrWhiteSpace(req.Dimensions) ? null : req.Dimensions.Trim();
                product.AvailableSizes = string.IsNullOrWhiteSpace(req.AvailableSizes) ? null : req.AvailableSizes.Trim();
                product.AvailableModels = string.IsNullOrWhiteSpace(req.AvailableModels) ? null : req.AvailableModels.Trim();
                product.FeaturedPokemon = string.IsNullOrWhiteSpace(req.FeaturedPokemon) ? null : req.FeaturedPokemon.Trim();
                product.PokemonDexNumber = string.IsNullOrWhiteSpace(req.PokemonDexNumber) ? null : req.PokemonDexNumber.Trim();
                product.ApprovalStatus = nextStatus;
                if (nextStatus == "Pending")
                {
                    product.RejectionReason = null;
                }
                product.UpdatedAt = now;

                await db.ProductModerations.AddAsync(new DbProductModeration
                {
                    ProductId = product.Id,
                    SellerId = seller.Id,
                    Action = modAction,
                    PreviousStatus = prevStatus,
                    NewStatus = nextStatus,
                    ActorUserId = userId,
                    ActorRole = "Seller",
                    Note = nextStatus == "Pending"
                        ? "Product listing details updated and queued for Admin moderation."
                        : "Draft listing updated.",
                    CreatedAt = now
                });

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var hydrated = await db.Products
                    .AsNoTracking()
                    .Include(p => p.Seller)
                    .Include(p => p.ModerationHistory).ThenInclude(m => m.ActorUser)
                    .FirstAsync(p => p.Id == product.Id);

                return Results.Ok(SellerProductDto.FromEntityWithHistory(hydrated));
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("SellerUpdateProduct")
        .WithSummary("Seller chỉnh sửa sản phẩm của mình (tự động đưa vào hàng chờ duyệt nếu thay đổi nội dung)");

        sellerProdGroup.MapPatch("{id:int}/inventory", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] SellerUpdateInventoryRequest req) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id);
            if (product == null || product.SellerId != seller.Id)
            {
                return Results.NotFound(new { message = $"Product #{id} was not found in your store." });
            }

            if (req.StockQuantity < 0 || req.StockQuantity > 100000)
            {
                return Results.BadRequest(new { message = "StockQuantity must be between 0 and 100,000." });
            }

            product.StockQuantity = req.StockQuantity;
            product.IsInStock = req.IsInStock && req.StockQuantity > 0;
            product.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync();

            return Results.Ok(ProductResponseDto.FromEntity(product));
        })
        .WithName("SellerUpdateInventory")
        .WithSummary("Seller cập nhật nhanh số lượng tồn kho");

        sellerProdGroup.MapPost("{id:int}/submit", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var userId = GetCurrentUserId(httpContext)!.Value;
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.SellerId == seller.Id);

            if (product == null)
            {
                return Results.NotFound(new { message = $"Product #{id} was not found in your store." });
            }

            if (product.ApprovalStatus is not ("Draft" or "Rejected"))
            {
                return Results.BadRequest(new { message = $"Only 'Draft' or 'Rejected' products can be submitted for review (current: '{product.ApprovalStatus}')." });
            }

            var now = DateTime.UtcNow;
            var prev = product.ApprovalStatus;
            product.ApprovalStatus = "Pending";
            product.RejectionReason = null;
            product.UpdatedAt = now;

            await db.ProductModerations.AddAsync(new DbProductModeration
            {
                ProductId = product.Id,
                SellerId = seller.Id,
                Action = prev == "Rejected" ? "Resubmitted" : "Submitted",
                PreviousStatus = prev,
                NewStatus = "Pending",
                ActorUserId = userId,
                ActorRole = "Seller",
                Note = "Submitted by Seller for moderation review.",
                CreatedAt = now
            });

            await db.SaveChangesAsync();
            return Results.Ok(new { message = $"Product '{product.Name}' submitted for review.", id = product.Id, approvalStatus = product.ApprovalStatus });
        })
        .WithName("SellerSubmitProductForReview")
        .WithSummary("Gửi sản phẩm Draft hoặc Rejected vào hàng đợi kiểm duyệt Admin");

        sellerProdGroup.MapDelete("{id:int}", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db) =>
        {
            var seller = (DbSeller)httpContext.Items["ApprovedSeller"]!;
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.SellerId == seller.Id);
            if (product == null)
            {
                return Results.NotFound(new { message = $"Product #{id} was not found in your store." });
            }

            db.Products.Remove(product);
            await db.SaveChangesAsync();

            return Results.Ok(new { message = $"Marketplace product '{product.Name}' deleted.", id });
        })
        .WithName("SellerDeleteProduct")
        .WithSummary("Seller xóa sản phẩm của chính mình");

        // =====================================================================
        // 3. ADMIN PRODUCT MODERATION (/api/admin/marketplace/products)
        // =====================================================================
        var adminProdGroup = routes.MapGroup("api/admin/marketplace/products")
            .WithTags("Admin Marketplace Product Moderation")
            .RequireAuthorization("AdminOnly");

        adminProdGroup.MapGet("pending", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? approvalStatus = "Pending",
            [FromQuery] string? search = null,
            [FromQuery] int? sellerId = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var query = db.Products
                .AsNoTracking()
                .Include(p => p.Seller)
                .Include(p => p.ModerationHistory).ThenInclude(m => m.ActorUser)
                .Where(p => p.ProductSource == "Marketplace")
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(approvalStatus) && !approvalStatus.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var st = approvalStatus.Trim();
                query = query.Where(p => p.ApprovalStatus == st);
            }

            if (sellerId.HasValue)
            {
                query = query.Where(p => p.SellerId == sellerId.Value);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLower();
                query = query.Where(p =>
                    p.Name.ToLower().Contains(term) ||
                    p.Category.ToLower().Contains(term) ||
                    (p.Seller != null && p.Seller.ShopName.ToLower().Contains(term)));
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(p => p.UpdatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var summary = new
            {
                pending = await db.Products.CountAsync(p => p.ProductSource == "Marketplace" && p.ApprovalStatus == "Pending"),
                approved = await db.Products.CountAsync(p => p.ProductSource == "Marketplace" && p.ApprovalStatus == "Approved"),
                rejected = await db.Products.CountAsync(p => p.ProductSource == "Marketplace" && p.ApprovalStatus == "Rejected"),
                suspended = await db.Products.CountAsync(p => p.ProductSource == "Marketplace" && p.ApprovalStatus == "Suspended"),
                total = await db.Products.CountAsync(p => p.ProductSource == "Marketplace")
            };

            return Results.Ok(new
            {
                products = items.Select(SellerProductDto.FromEntityWithHistory).ToList(),
                summary,
                totalCount,
                page,
                pageSize,
                totalPages = Math.Max(1, (int)Math.Ceiling((double)totalCount / pageSize))
            });
        })
        .WithName("AdminGetMarketplaceModerationQueue")
        .WithSummary("Admin xem danh sách sản phẩm Marketplace chờ duyệt / đã duyệt / bị từ chối");

        adminProdGroup.MapPost("{id:int}/moderate", async (
            HttpContext httpContext,
            int id,
            [FromServices] PokemonDbContext db,
            [FromBody] AdminModerateProductRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var decision = req.Decision?.Trim();
            if (!string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "Reject", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "Suspend", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(decision, "Reinstate", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Decision must be 'Approve', 'Reject', 'Suspend', or 'Reinstate'." });
            }

            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            try
            {
                var product = await db.Products
                    .Include(p => p.Seller)
                    .FirstOrDefaultAsync(p => p.Id == id);

                if (product == null)
                {
                    await tx.RollbackAsync();
                    return Results.NotFound(new { message = $"Product #{id} not found." });
                }

                if (product.ProductSource != "Marketplace" || product.Seller == null)
                {
                    await tx.RollbackAsync();
                    return Results.BadRequest(new { message = "Only Marketplace products belong to the Seller moderation workflow." });
                }

                if (product.Seller.UserId == adminId.Value &&
                    (string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(decision, "Reinstate", StringComparison.OrdinalIgnoreCase)))
                {
                    await tx.RollbackAsync();
                    return Results.Json(
                        new { message = "Conflict of interest: Sellers cannot approve their own products." },
                        statusCode: StatusCodes.Status403Forbidden);
                }

                var now = DateTime.UtcNow;
                var prev = product.ApprovalStatus;
                string next;
                string actionName;
                string? cleanReason = string.IsNullOrWhiteSpace(req.Reason) ? null : req.Reason.Trim();
                string? cleanNote = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim();

                if (string.Equals(decision, "Approve", StringComparison.OrdinalIgnoreCase))
                {
                    if (prev != "Pending" && prev != "Rejected")
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = $"Cannot Approve product in status '{prev}'." });
                    }
                    next = "Approved";
                    actionName = "Approved";
                    product.ApprovedAt = now;
                    product.ApprovedBy = adminId.Value;
                    product.RejectionReason = null;
                }
                else if (string.Equals(decision, "Reject", StringComparison.OrdinalIgnoreCase))
                {
                    if (prev != "Pending")
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = $"Only 'Pending' products can be rejected (current: '{prev}')." });
                    }
                    if (string.IsNullOrWhiteSpace(cleanReason) || cleanReason.Length < 5)
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = "Reason (min 5 characters) is required when rejecting a product." });
                    }
                    next = "Rejected";
                    actionName = "Rejected";
                    product.RejectionReason = cleanReason;
                }
                else if (string.Equals(decision, "Suspend", StringComparison.OrdinalIgnoreCase))
                {
                    if (prev != "Approved" && prev != "Pending")
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = $"Cannot Suspend product in status '{prev}'." });
                    }
                    if (string.IsNullOrWhiteSpace(cleanReason) || cleanReason.Length < 5)
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = "Reason (min 5 characters) is required when suspending a product." });
                    }
                    next = "Suspended";
                    actionName = "Suspended";
                    product.RejectionReason = cleanReason;
                }
                else // Reinstate
                {
                    if (prev != "Suspended")
                    {
                        await tx.RollbackAsync();
                        return Results.BadRequest(new { message = $"Only 'Suspended' products can be reinstated (current: '{prev}')." });
                    }
                    next = "Approved";
                    actionName = "Reinstated";
                    product.ApprovedAt = now;
                    product.ApprovedBy = adminId.Value;
                    product.RejectionReason = null;
                }

                product.ApprovalStatus = next;
                product.UpdatedAt = now;

                await db.ProductModerations.AddAsync(new DbProductModeration
                {
                    ProductId = product.Id,
                    SellerId = product.SellerId,
                    Action = actionName,
                    PreviousStatus = prev,
                    NewStatus = next,
                    ActorUserId = adminId.Value,
                    ActorRole = "Admin",
                    Reason = cleanReason,
                    Note = cleanNote ?? $"Product {actionName.ToLowerInvariant()} by Admin.",
                    CreatedAt = now
                });

                await db.SaveChangesAsync();
                await tx.CommitAsync();

                var hydrated = await db.Products
                    .AsNoTracking()
                    .Include(p => p.Seller)
                    .Include(p => p.ModerationHistory).ThenInclude(m => m.ActorUser)
                    .FirstAsync(p => p.Id == product.Id);

                return Results.Ok(SellerProductDto.FromEntityWithHistory(hydrated));
            }
            catch
            {
                await tx.RollbackAsync();
                throw;
            }
        })
        .WithName("AdminModerateMarketplaceProduct")
        .WithSummary("Admin phê duyệt, từ chối, tạm ngưng hoặc khôi phục sản phẩm Marketplace");

        return routes;
    }

    private static async Task<string?> ValidateSellerProductInputAsync(PokemonDbContext db, SellerCreateProductRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name) || req.Name.Trim().Length < 3)
            return "Product name is required (min 3 characters).";

        if (req.Price <= 0 || req.Price > 100000m)
            return "Price must be between 0.01 and 100,000.";

        if (req.StockQuantity < 0 || req.StockQuantity > 100000)
            return "StockQuantity must be between 0 and 100,000.";

        if (string.IsNullOrWhiteSpace(req.ImageUrl))
            return "ImageUrl is required.";

        if (string.IsNullOrWhiteSpace(req.Description) || req.Description.Trim().Length < 10)
            return "Description must be at least 10 characters.";

        var cleanCat = (req.Category ?? "").Trim();
        var catExists = await db.SellerCategories.AnyAsync(c => c.IsActive && c.Name.ToLower() == cleanCat.ToLower());
        if (!catExists)
            return $"Category '{cleanCat}' is not a valid active Marketplace category.";

        return null;
    }

    private static string NormalizeProductType(string? raw)
    {
        var clean = raw?.Trim() ?? "Artisan";
        return ValidProductTypes.FirstOrDefault(v => string.Equals(v, clean, StringComparison.OrdinalIgnoreCase)) ?? "Artisan";
    }

    private static async Task<string> EnsureUniqueProductSlugAsync(PokemonDbContext db, string name, int? excludeProductId)
    {
        var slug = name.ToLowerInvariant().Trim();
        slug = Regex.Replace(slug, @"[^a-z0-9\s-]", "");
        slug = Regex.Replace(slug, @"\s+", "-").Trim('-');
        if (string.IsNullOrWhiteSpace(slug)) slug = "item";

        var baseSlug = slug;
        int suffix = 1;
        while (await db.Products.AnyAsync(p => p.Slug == slug && (excludeProductId == null || p.Id != excludeProductId.Value)))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }
        return slug;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
