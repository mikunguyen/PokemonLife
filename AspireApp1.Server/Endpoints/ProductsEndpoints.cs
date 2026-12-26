using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Endpoints;

public static class ProductsEndpoints
{
    public static RouteGroupBuilder MapProductsApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/products")
                          .WithTags("Products");

        // 1. GET /api/products
        group.MapGet("", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? category,
            [FromQuery] string? search,
            [FromQuery] bool? inStockOnly,
            [FromQuery] string? sortBy,
            [FromQuery] string? source,
            [FromQuery] string? brand,
            [FromQuery] string? condition,
            [FromQuery] string? section,
            [FromQuery] decimal? minPrice,
            [FromQuery] decimal? maxPrice) =>
        {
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
                    query = query.Where(p => p.ProductSource == "Official" && p.SellerId == null);
                else if (string.Equals(source.Trim(), "Marketplace", StringComparison.OrdinalIgnoreCase))
                    query = query.Where(p => p.ProductSource == "Marketplace" && p.SellerId != null);
            }

            if (string.Equals(section?.Trim(), "TradingCards", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => p.IsTradingCard);
            }
            else if (string.Equals(section?.Trim(), "Merchandise", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => !p.IsTradingCard);
            }

            if (!string.IsNullOrWhiteSpace(category) && !category.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var cat = category.Trim().ToLower();
                query = query.Where(p => p.Category.ToLower() == cat);
            }

            if (!string.IsNullOrWhiteSpace(brand) && !brand.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var b = brand.Trim().ToLower();
                query = query.Where(p => p.Brand.ToLower() == b);
            }

            if (!string.IsNullOrWhiteSpace(condition) && !condition.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var cond = condition.Trim().ToLower();
                query = query.Where(p => p.ProductCondition.ToLower() == cond);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var s = search.Trim().ToLower();
                query = query.Where(p =>
                    p.Name.ToLower().Contains(s) ||
                    p.Category.ToLower().Contains(s) ||
                    p.Brand.ToLower().Contains(s) ||
                    p.Description.ToLower().Contains(s) ||
                    (p.FeaturedPokemon != null && p.FeaturedPokemon.ToLower().Contains(s))
                );
            }

            if (inStockOnly == true)
            {
                query = query.Where(p => p.IsInStock && p.StockQuantity > 0);
            }

            var items = await query.ToListAsync();

            if (minPrice.HasValue)
            {
                items = items.Where(p => p.Price >= minPrice.Value).ToList();
            }
            if (maxPrice.HasValue)
            {
                items = items.Where(p => p.Price <= maxPrice.Value).ToList();
            }

            // Sorting (in C# decimal safely avoids SQLite TEXT decimal issues)
            IEnumerable<DbProduct> ordered = sortBy switch
            {
                "price-low" => items.OrderBy(p => p.Price),
                "price-high" => items.OrderByDescending(p => p.Price),
                "rating" => items.OrderByDescending(p => p.Rating),
                "newest" => items.OrderByDescending(p => p.CreatedAt),
                _ => items.OrderByDescending(p => p.Badge != null).ThenBy(p => p.Id)
            };

            var dtos = ordered.Select(ProductResponseDto.FromEntity).ToList();
            return Results.Ok(dtos);
        })
        .WithName("GetProducts")
        .WithSummary("Lấy danh sách sản phẩm merchandise & Trading Cards có hỗ trợ bộ lọc và sắp xếp")
        .AllowAnonymous();

        // 2. GET /api/products/categories
        group.MapGet("categories", () =>
        {
            var categories = new[]
            {
                "All",
                "Apparel",
                "Phone Cases",
                "Figures & Statues",
                "Keychains & Charms",
                "Accessories",
                "Stickers & Prints"
            }.Concat(TradingCardSeedData.TradingCardCategories).ToArray();
            return Results.Ok(categories);
        })
        .WithName("GetProductCategories")
        .WithSummary("Lấy danh mục các nhóm sản phẩm")
        .AllowAnonymous();

        // 3. GET /api/products/{id}
        group.MapGet("{id:int}", async ([FromServices] PokemonDbContext db, int id) =>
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
                return Results.NotFound(new { message = $"Product with ID #{id} not found." });
            }
            return Results.Ok(ProductResponseDto.FromEntity(product));
        })
        .WithName("GetProductById")
        .WithSummary("Lấy thông tin chi tiết một sản phẩm theo ID")
        .AllowAnonymous();

        // 4. POST /api/products (Admin Only)
        group.MapPost("", async ([FromServices] PokemonDbContext db, [FromBody] CreateProductRequest req) =>
        {
            var title = (req.Title ?? req.Name)?.Trim();
            if (string.IsNullOrWhiteSpace(title) || title.Length < 3)
            {
                return Results.BadRequest(new { message = "Product name/title is required (min 3 characters)." });
            }

            if (req.Price <= 0)
            {
                return Results.BadRequest(new { message = "Price must be a valid number greater than 0." });
            }

            var category = req.Category?.Trim();
            if (string.IsNullOrWhiteSpace(category))
            {
                return Results.BadRequest(new { message = "Category is required." });
            }

            var imageUrl = (req.ImageUrl ?? req.Image)?.Trim();
            if (string.IsNullOrWhiteSpace(imageUrl))
            {
                return Results.BadRequest(new { message = "Product Image URL is required." });
            }

            var description = req.Description?.Trim();
            if (string.IsNullOrWhiteSpace(description) || description.Length < 10)
            {
                return Results.BadRequest(new { message = "Description must be at least 10 characters long." });
            }

            var slug = GenerateSlug(title);
            var now = DateTime.UtcNow;

            var inStock = req.InStock ?? req.IsInStock ?? true;
            var stockQty = req.StockCount ?? req.StockQuantity ?? 15;

            var product = new DbProduct
            {
                Name = title,
                Slug = slug,
                Category = category,
                ProductType = req.ProductType ?? "Original",
                Price = req.Price,
                OriginalPrice = req.OriginalPrice,
                Rating = 5.0,
                ReviewCount = 0,
                StockQuantity = stockQty,
                IsInStock = inStock,
                Badge = req.Badge,
                ImageUrl = imageUrl,
                Description = description,
                Material = req.Material?.Trim(),
                Dimensions = req.Dimensions?.Trim(),
                AvailableSizes = req.AvailableSizes?.Trim(),
                AvailableModels = req.AvailableModels?.Trim(),
                FeaturedPokemon = req.FeaturedPokemon?.Trim(),
                PokemonDexNumber = req.PokemonDexNumber?.Trim(),
                IsCustom = true,
                SellerId = null,
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                ApprovedAt = now,
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.Products.AddAsync(product);
            await db.SaveChangesAsync();

            return Results.Created($"/api/products/{product.Id}", ProductResponseDto.FromEntity(product));
        })
        .WithName("CreateProduct")
        .WithSummary("Thêm sản phẩm mới vào danh mục")
        .RequireAuthorization("AdminOnly");

        // 5. PUT /api/products/{id} (Admin Only)
        group.MapPut("{id:int}", async ([FromServices] PokemonDbContext db, int id, [FromBody] UpdateProductRequest req) =>
        {
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id);
            if (product == null)
            {
                return Results.NotFound(new { message = $"Product with ID #{id} not found." });
            }

            var title = (req.Title ?? req.Name)?.Trim();
            if (!string.IsNullOrWhiteSpace(title))
            {
                if (title.Length < 3)
                {
                    return Results.BadRequest(new { message = "Product name/title must be at least 3 characters." });
                }
                product.Name = title;
                product.Slug = GenerateSlug(title);
            }

            if (req.Price > 0)
            {
                product.Price = req.Price;
            }
            if (req.OriginalPrice.HasValue)
            {
                product.OriginalPrice = req.OriginalPrice.Value > 0 ? req.OriginalPrice : null;
            }

            if (!string.IsNullOrWhiteSpace(req.Category))
            {
                product.Category = req.Category.Trim();
            }

            if (!string.IsNullOrWhiteSpace(req.ProductType))
            {
                product.ProductType = req.ProductType.Trim();
            }

            var imageUrl = (req.ImageUrl ?? req.Image)?.Trim();
            if (!string.IsNullOrWhiteSpace(imageUrl))
            {
                product.ImageUrl = imageUrl;
            }

            var description = req.Description?.Trim();
            if (!string.IsNullOrWhiteSpace(description))
            {
                if (description.Length < 10)
                {
                    return Results.BadRequest(new { message = "Description must be at least 10 characters long." });
                }
                product.Description = description;
            }

            if (req.InStock.HasValue || req.IsInStock.HasValue)
            {
                product.IsInStock = req.InStock ?? req.IsInStock!.Value;
            }

            if (req.StockCount.HasValue || req.StockQuantity.HasValue)
            {
                product.StockQuantity = req.StockCount ?? req.StockQuantity!.Value;
            }

            product.Badge = req.Badge;
            product.Material = req.Material?.Trim() ?? product.Material;
            product.Dimensions = req.Dimensions?.Trim() ?? product.Dimensions;
            product.AvailableSizes = req.AvailableSizes?.Trim() ?? product.AvailableSizes;
            product.AvailableModels = req.AvailableModels?.Trim() ?? product.AvailableModels;
            product.FeaturedPokemon = req.FeaturedPokemon?.Trim() ?? product.FeaturedPokemon;
            product.PokemonDexNumber = req.PokemonDexNumber?.Trim() ?? product.PokemonDexNumber;
            product.UpdatedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();

            return Results.Ok(ProductResponseDto.FromEntity(product));
        })
        .WithName("UpdateProduct")
        .WithSummary("Chỉnh sửa thông tin một sản phẩm theo ID")
        .RequireAuthorization("AdminOnly");

        // 6. DELETE /api/products/{id} (Admin Only)
        group.MapDelete("{id:int}", async ([FromServices] PokemonDbContext db, int id) =>
        {
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id);
            if (product == null)
            {
                return Results.NotFound(new { message = $"Product with ID #{id} not found." });
            }

            db.Products.Remove(product);
            await db.SaveChangesAsync();

            return Results.Ok(new { message = $"Product #{id} '{product.Name}' deleted successfully.", id });
        })
        .WithName("DeleteProduct")
        .WithSummary("Xóa một sản phẩm theo ID")
        .RequireAuthorization("AdminOnly");

        // 7. POST /api/products/reset (Admin Only)
        group.MapPost("reset", async ([FromServices] PokemonDbContext db) =>
        {
            await ProductDbInitializer.ResetToDefaultsAsync(db);
            return Results.Ok(new { message = "Product catalog reset to default 12 items.", count = 12 });
        })
        .WithName("ResetProductsToDefault")
        .WithSummary("Khôi phục danh mục về 12 sản phẩm gốc")
        .RequireAuthorization("AdminOnly");

        return group;
    }

    private static string GenerateSlug(string text)
    {
        var slug = text.ToLowerInvariant().Trim();
        slug = Regex.Replace(slug, @"[^a-z0-9\s-]", "");
        slug = Regex.Replace(slug, @"\s+", "-").Trim('-');
        return string.IsNullOrWhiteSpace(slug) ? $"product-{Guid.NewGuid().ToString()[..8]}" : slug;
    }
}
