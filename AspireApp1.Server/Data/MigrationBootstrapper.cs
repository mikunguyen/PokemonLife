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
