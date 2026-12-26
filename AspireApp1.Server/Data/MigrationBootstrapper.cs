using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using AspireApp1.Server.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace AspireApp1.Server.Data;

/// <summary>
/// Đồng bộ lịch sử __EFMigrationsHistory an toàn cho database SQLite đã tồn tại trước khi áp dụng EF Core Migrations,
/// và seed dữ liệu tham chiếu idempotent (như SellerCategories) sau MigrateAsync().
/// </summary>
public static class MigrationBootstrapper
{
    private const string BaselineMigrationId = "20261215031346_InitialBaseline";
    private const string EfProductVersion = "10.0.15";

    public static async Task EnsureBaselineAndMigrateAsync(PokemonDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("PRAGMA foreign_keys = ON;");

        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
        {
            await conn.OpenAsync();
        }

        bool hasHistoryTable;
        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = '__EFMigrationsHistory';";
            var count = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            hasHistoryTable = count > 0;
        }

        bool hasPreExistingSchema = false;
        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('Pokemons', 'Products', 'Users');";
            var count = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            hasPreExistingSchema = count == 3;
        }

        if (!hasHistoryTable && hasPreExistingSchema)
        {
            await db.Database.ExecuteSqlRawAsync(@"
                CREATE TABLE IF NOT EXISTS ""__EFMigrationsHistory"" (
                    ""MigrationId"" TEXT NOT NULL CONSTRAINT ""PK___EFMigrationsHistory"" PRIMARY KEY,
                    ""ProductVersion"" TEXT NOT NULL
                );
            ");

            await db.Database.ExecuteSqlRawAsync(
                "INSERT OR IGNORE INTO \"__EFMigrationsHistory\" (\"MigrationId\", \"ProductVersion\") VALUES ({0}, {1});",
                BaselineMigrationId, EfProductVersion);
        }

        await db.Database.MigrateAsync();
        await SeedSellerCategoriesAsync(db);
        await SeedCommissionRulesAsync(db);
        await SeedVouchersAndGalleryAsync(db);
    }

    private static async Task SeedVouchersAndGalleryAsync(PokemonDbContext db)
    {
        var now = DateTime.UtcNow;

        // 1. Seed starter promotional vouchers idempotently
        var defaultVouchers = new List<DbVoucher>
        {
            new()
            {
                Code = "WELCOME5",
                Title = "Welcome Trainer — $5 Off Sitewide",
                Description = "Get $5.00 off orders with subtotal of $15.00 or more across Official Store and Marketplace.",
                ScopeType = "All",
                DiscountType = "FixedAmount",
                DiscountValue = 5.00m,
                MinOrderSubtotal = 15.00m,
                UsageLimit = 500,
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            },
            new()
            {
                Code = "POKEMON10",
                Title = "10% Off Orders (Max $25)",
                Description = "Save 10% (up to $25.00) on orders of $30.00+ across PokémonLife Store.",
                ScopeType = "All",
                DiscountType = "Percent",
                DiscountValue = 10.00m,
                MaxDiscountAmount = 25.00m,
                MinOrderSubtotal = 30.00m,
                UsageLimit = 500,
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            },
            new()
            {
                Code = "TCG5OFF",
                Title = "Official Store TCG Bonus — $5 Off",
                Description = "Save $5.00 on Official PokémonLife Store orders of $25.00 or more.",
                ScopeType = "Official",
                DiscountType = "FixedAmount",
                DiscountValue = 5.00m,
                MinOrderSubtotal = 25.00m,
                UsageLimit = 300,
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            }
        };

        var existingCodes = (await db.Vouchers.Select(v => v.Code).ToListAsync())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        var missingVouchers = defaultVouchers.Where(v => !existingCodes.Contains(v.Code)).ToList();
        if (missingVouchers.Count > 0)
        {
            await db.Vouchers.AddRangeAsync(missingVouchers);
            await db.SaveChangesAsync();
        }

        // 2. Seed sample secondary gallery images idempotently for featured products that lack gallery entries
        if (!await db.ProductImages.AnyAsync())
        {
            var sampleGalleryBySlug = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
            {
                ["pokemon-sv151-charizard-ex-199-sir"] = new[]
                {
                    "https://images.pokemontcg.io/sv4pt5/232_hires.png",
                    "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80"
                },
                ["flame-tail-streetwear-hoodie"] = new[]
                {
                    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=600&q=80",
                    "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80"
                },
                ["dragon-shield-matte-obsidian-black-100"] = new[]
                {
                    "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=600&q=80",
                    "https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=600&q=80"
                },
                ["vault-x-exo-tec-9-pocket-zip-binder"] = new[]
                {
                    "https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=600&q=80"
                }
            };

            var slugs = sampleGalleryBySlug.Keys.ToList();
            var targetProducts = await db.Products
                .Where(p => slugs.Contains(p.Slug))
                .ToListAsync();

            var galleryRows = new List<DbProductImage>();
            foreach (var prod in targetProducts)
            {
                if (sampleGalleryBySlug.TryGetValue(prod.Slug, out var extraUrls))
                {
                    for (int idx = 0; idx < extraUrls.Length; idx++)
                    {
                        galleryRows.Add(new DbProductImage
                        {
                            ProductId = prod.Id,
                            ImageUrl = extraUrls[idx],
                            AltText = $"{prod.Name} — View {idx + 2}",
                            SortOrder = idx + 1,
                            CreatedAt = now
                        });
                    }
                }
            }

            if (galleryRows.Count > 0)
            {
                await db.ProductImages.AddRangeAsync(galleryRows);
                await db.SaveChangesAsync();
            }
        }
    }

    private static async Task SeedSellerCategoriesAsync(PokemonDbContext db)
    {
        var defaults = new List<DbSellerCategory>
        {
            new() { Name = "Apparel", Slug = "apparel", Description = "Hoodies, tees, windbreakers, and Trainer streetwear.", DisplayOrder = 1, IsActive = true },
            new() { Name = "Phone Cases", Slug = "phone-cases", Description = "Shockproof matte, clear, and MagSafe device cases.", DisplayOrder = 2, IsActive = true },
            new() { Name = "Figures & Statues", Slug = "figures-statues", Description = "Collectible resin statues, articulated figures, and desk lamps.", DisplayOrder = 3, IsActive = true },
            new() { Name = "Keychains & Charms", Slug = "keychains-charms", Description = "Hard enamel charms, acrylic keychains, and collector pins.", DisplayOrder = 4, IsActive = true },
            new() { Name = "Accessories", Slug = "accessories", Description = "Desk mats, caps, keycaps, mugs, and daily Trainer gear.", DisplayOrder = 5, IsActive = true },
            new() { Name = "Stickers & Prints", Slug = "stickers-prints", Description = "Holographic vinyl sticker packs, art prints, and posters.", DisplayOrder = 6, IsActive = true }
        };

        var existingSlugs = await db.SellerCategories.Select(c => c.Slug).ToListAsync();
        var existingSet = new HashSet<string>(existingSlugs, StringComparer.OrdinalIgnoreCase);

        var toAdd = defaults.Where(d => !existingSet.Contains(d.Slug)).ToList();
        if (toAdd.Count > 0)
        {
            await db.SellerCategories.AddRangeAsync(toAdd);
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedCommissionRulesAsync(PokemonDbContext db)
    {
        var now = DateTime.UtcNow;
        var defaults = new List<DbCommissionRule>
        {
            new() { CategoryName = "Apparel", CategorySlug = "apparel", CommissionRatePercent = 10.00m, Description = "Apparel & Trainer streetwear marketplace commission (10%).", IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { CategoryName = "Phone Cases", CategorySlug = "phone-cases", CommissionRatePercent = 10.00m, Description = "Phone cases marketplace commission (10%).", IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { CategoryName = "Figures & Statues", CategorySlug = "figures-statues", CommissionRatePercent = 12.00m, Description = "Collectible figures & statues commission (12%).", IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { CategoryName = "Keychains & Charms", CategorySlug = "keychains-charms", CommissionRatePercent = 8.00m, Description = "Keychains, enamel pins & charms commission (8%).", IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { CategoryName = "Accessories", CategorySlug = "accessories", CommissionRatePercent = 10.00m, Description = "Accessories & daily gear commission (10%).", IsActive = true, CreatedAt = now, UpdatedAt = now },
            new() { CategoryName = "Stickers & Prints", CategorySlug = "stickers-prints", CommissionRatePercent = 8.00m, Description = "Stickers, prints & posters commission (8%).", IsActive = true, CreatedAt = now, UpdatedAt = now }
        };

        var existingSlugs = await db.CommissionRules.Select(r => r.CategorySlug).ToListAsync();
        var existingSet = new HashSet<string>(existingSlugs, StringComparer.OrdinalIgnoreCase);
        var toAdd = defaults.Where(d => !existingSet.Contains(d.CategorySlug)).ToList();

        if (toAdd.Count > 0)
        {
            await db.CommissionRules.AddRangeAsync(toAdd);
            await db.SaveChangesAsync();
        }
    }
}
