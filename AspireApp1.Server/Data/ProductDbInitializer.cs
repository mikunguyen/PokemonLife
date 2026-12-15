using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public static class ProductDbInitializer
{
    public static async Task InitializeAsync(PokemonDbContext db)
    {
        // 1. Ensure the Products table exists in SQLite safely without altering any existing tables
        const string createTableSql = @"
            CREATE TABLE IF NOT EXISTS Products (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Name TEXT NOT NULL,
                Slug TEXT NOT NULL,
                Category TEXT NOT NULL,
                ProductType TEXT NOT NULL DEFAULT 'Original',
                Price TEXT NOT NULL,
                OriginalPrice TEXT,
                Rating REAL NOT NULL DEFAULT 5.0,
                ReviewCount INTEGER NOT NULL DEFAULT 0,
                StockQuantity INTEGER NOT NULL DEFAULT 15,
                IsInStock INTEGER NOT NULL DEFAULT 1,
                Badge TEXT,
                ImageUrl TEXT NOT NULL,
                Description TEXT NOT NULL,
                Material TEXT,
                Dimensions TEXT,
                AvailableSizes TEXT,
                AvailableModels TEXT,
                FeaturedPokemon TEXT,
                PokemonDexNumber TEXT,
                IsCustom INTEGER NOT NULL DEFAULT 0,
                CreatedAt TEXT NOT NULL,
                UpdatedAt TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_Products_Category ON Products (Category);
            CREATE INDEX IF NOT EXISTS IX_Products_Slug ON Products (Slug);
            CREATE INDEX IF NOT EXISTS IX_Products_IsCustom ON Products (IsCustom);
        ";

        await db.Database.ExecuteSqlRawAsync(createTableSql);

        // 2. Seed initial 12 sample products if table is currently empty
        if (!await db.Products.AnyAsync())
        {
            var initialProducts = GetInitialSampleProducts();
            await db.Products.AddRangeAsync(initialProducts);
            await db.SaveChangesAsync();
        }
    }

    public static async Task ResetToDefaultsAsync(PokemonDbContext db)
    {
        // Only remove Official Store products and re-seed the 12 core Official items; never delete Marketplace Seller products
        await db.Database.ExecuteSqlRawAsync("DELETE FROM Products WHERE ProductSource = 'Official' AND SellerId IS NULL;");
        var initialProducts = GetInitialSampleProducts();
        await db.Products.AddRangeAsync(initialProducts);
        await db.SaveChangesAsync();
    }

    public static List<DbProduct> GetInitialSampleProducts()
    {
        var now = DateTime.UtcNow;
        return new List<DbProduct>
        {
            new DbProduct
            {
                Name = "Flame Tail Oversized Heavyweight Streetwear Hoodie",
                Slug = "flame-tail-streetwear-hoodie",
                Category = "Apparel",
                ProductType = "Original",
                Price = 68.00m,
                OriginalPrice = 85.00m,
                Rating = 4.92,
                ReviewCount = 148,
                StockQuantity = 24,
                IsInStock = true,
                Badge = "Best Seller",
                ImageUrl = "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=80",
                Description = "Custom heavyweight 420gsm French terry cotton fleece featuring tonal embroidered draconic wings and reflective neon fire tail crest on the back. Double-layered crossover hood with metal-tipped drawstrings.",
                Material = "100% Ring-spun Combed Cotton (420 GSM)",
                Dimensions = "Relaxed Boxy Fit",
                AvailableSizes = "S, M, L, XL, 2XL",
                FeaturedPokemon = "Charizard",
                PokemonDexNumber = "#0006",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Spark Wave Shockproof Matte Phone Case",
                Slug = "spark-wave-shockproof-phone-case",
                Category = "Phone Cases",
                ProductType = "Original",
                Price = 28.50m,
                OriginalPrice = 34.00m,
                Rating = 4.86,
                ReviewCount = 96,
                StockQuantity = 50,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=600&q=80",
                Description = "Dual-layer military-grade drop defense (12ft impact certified). Features tactile electric volt accents, raised 1.5mm camera bezel, and an oleophobic anti-fingerprint frosted matte finish with MagSafe compatibility.",
                Material = "Bayer TPU + Polycarbonate + Neodymium Magnet Array",
                Dimensions = "Dual-layer Slim Armor",
                AvailableModels = "iPhone 16 Pro Max, iPhone 16 Pro, iPhone 15 Pro, Galaxy S24 Ultra, Pixel 9 Pro",
                FeaturedPokemon = "Pikachu",
                PokemonDexNumber = "#0025",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Aura Knight Artisan Hard Enamel Keychain & Clip",
                Slug = "aura-knight-enamel-keychain",
                Category = "Keychains & Charms",
                ProductType = "Artisan",
                Price = 16.00m,
                Rating = 4.98,
                ReviewCount = 215,
                StockQuantity = 85,
                IsInStock = true,
                Badge = "Best Seller",
                ImageUrl = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80",
                Description = "Hand-polished jewelry-grade hard enamel with metallic blue chrome plating and laser-engraved steel clip. Features luminous glow-in-the-dark aura eyes and dual-sided high-relief details.",
                Material = "Die-Cast Zinc Alloy + Cloisonné Enamel + Steel Carabiner",
                Dimensions = "52mm x 44mm x 3.5mm",
                FeaturedPokemon = "Lucario",
                PokemonDexNumber = "#0448",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Phantom Shadow Vintage Corduroy Unstructured Cap",
                Slug = "phantom-shadow-corduroy-cap",
                Category = "Accessories",
                ProductType = "Original",
                Price = 34.00m,
                Rating = 4.78,
                ReviewCount = 64,
                StockQuantity = 18,
                IsInStock = true,
                Badge = "New",
                ImageUrl = "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=600&q=80",
                Description = "Vintage 8-wale deep midnight-purple cotton corduroy with subtle shadowy grin tonal micro-embroidery on the front and antique brass slide buckle closure.",
                Material = "100% Cotton 8-Wale Corduroy + Brass Hardware",
                Dimensions = "Adjustable 54-61cm Circumference",
                FeaturedPokemon = "Gengar",
                PokemonDexNumber = "#0094",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Emerald Zenith Rayquaza Dragonscale Windbreaker",
                Slug = "rayquaza-dragonscale-windbreaker",
                Category = "Apparel",
                ProductType = "Limited Edition",
                Price = 110.00m,
                OriginalPrice = 135.00m,
                Rating = 4.95,
                ReviewCount = 42,
                StockQuantity = 12,
                IsInStock = true,
                Badge = "Limited",
                ImageUrl = "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=600&q=80",
                Description = "High-performance DWR water-repellent shell with custom emerald dragonscale jacquard weave and reflective golden orbital runes along the sleeves. Packable into its own interior pocket.",
                Material = "100% Recycled Ripstop Nylon with DWR Coating",
                Dimensions = "Standard Technical Fit",
                AvailableSizes = "S, M, L, XL",
                FeaturedPokemon = "Rayquaza",
                PokemonDexNumber = "#0384",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Slumber Snorlax Giant Ultra-Plush Desk Mat",
                Slug = "slumber-snorlax-desk-mat",
                Category = "Accessories",
                ProductType = "Original",
                Price = 36.00m,
                Rating = 4.91,
                ReviewCount = 89,
                StockQuantity = 35,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.unsplash.com/photo-1616401784845-180882ba9ba8?auto=format&fit=crop&w=600&q=80",
                Description = "Extra large 900mm x 400mm x 4mm desk pad. High-density micro-woven cloth surface optimized for gaming mice with anti-fray stitched perimeter and non-slip natural rubber base.",
                Material = "Micro-Woven Textile Surface + Textured Rubber Base",
                Dimensions = "900 x 400 x 4 mm",
                FeaturedPokemon = "Snorlax",
                PokemonDexNumber = "#0143",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Primal Kyogre Ocean Deep Resin Artisan Keycap",
                Slug = "primal-kyogre-artisan-keycap",
                Category = "Accessories",
                ProductType = "Artisan",
                Price = 45.00m,
                Rating = 4.99,
                ReviewCount = 38,
                StockQuantity = 8,
                IsInStock = true,
                Badge = "Limited",
                ImageUrl = "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80",
                Description = "Hand-poured crystal epoxy resin with miniature sculpted Primal Kyogre navigating glowing blue sea floor corals. Multi-layer luminescence glowing under blacklight.",
                Material = "UV-Resistant Resin + Hand-painted Miniature",
                Dimensions = "Cherry MX Profile (1u Esc Row)",
                FeaturedPokemon = "Kyogre",
                PokemonDexNumber = "#0382",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Lunar Eclipse Umbreon Minimalist Ceramic Mug",
                Slug = "umbreon-lunar-eclipse-ceramic-mug",
                Category = "Accessories",
                ProductType = "Original",
                Price = 22.00m,
                Rating = 4.82,
                ReviewCount = 71,
                StockQuantity = 40,
                IsInStock = true,
                ImageUrl = "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
                Description = "Hand-thrown stoneware matte black ceramic mug with 24k real gold luster concentric rings that subtly glow under direct light. Ergonomic thumb-rest handle.",
                Material = "High-fired Stoneware + 24K Gold Luster",
                Dimensions = "400ml / 13.5 oz capacity",
                FeaturedPokemon = "Umbreon",
                PokemonDexNumber = "#0197",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Dragonite Airborne Heavyweight 280GSM Graphic Tee",
                Slug = "dragonite-airborne-graphic-tee",
                Category = "Apparel",
                ProductType = "Original",
                Price = 38.00m,
                Rating = 4.88,
                ReviewCount = 112,
                StockQuantity = 30,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80",
                Description = "Traditional 7-color silkscreen print on 280gsm pre-shrunk organic ring-spun cotton. Relaxed streetwear drape with reinforced seamless collar.",
                Material = "100% Organic Ring-spun Cotton (280 GSM)",
                Dimensions = "Relaxed Boxy Cut",
                AvailableSizes = "S, M, L, XL, 2XL",
                FeaturedPokemon = "Dragonite",
                PokemonDexNumber = "#0149",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Primal Groudon Continental Magma Desk Lamp",
                Slug = "primal-groudon-continental-lamp",
                Category = "Figures & Statues",
                ProductType = "Artisan",
                Price = 125.00m,
                OriginalPrice = 150.00m,
                Rating = 4.96,
                ReviewCount = 29,
                StockQuantity = 6,
                IsInStock = true,
                Badge = "Limited",
                ImageUrl = "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80",
                Description = "Sculpted volcanic obsidian textured base with pulsating red-orange LED core mimicking tectonic magma fissures. Touch-capacitive 3-stage dimmer with USB-C power.",
                Material = "Cold-Cast Polystone + Translucent Acrylic Resin + LEDs",
                Dimensions = "180mm x 140mm x 220mm",
                FeaturedPokemon = "Groudon",
                PokemonDexNumber = "#0383",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Battle Ready Weatherproof Holographic Vinyl Pack",
                Slug = "holographic-battle-ready-sticker-pack",
                Category = "Stickers & Prints",
                ProductType = "Original",
                Price = 14.00m,
                Rating = 4.94,
                ReviewCount = 180,
                StockQuantity = 120,
                IsInStock = true,
                Badge = "Best Seller",
                ImageUrl = "https://images.unsplash.com/photo-1572375992501-4b0892d50c69?auto=format&fit=crop&w=600&q=80",
                Description = "Pack of 10 premium die-cut holographic vinyl stickers featuring Gen 1-3 iconic aces in dynamic manga ink lines. 100% waterproof, UV-proof, and dishwasher safe.",
                Material = "Gloss Holographic Vinyl with 5-year outdoor UV laminate",
                Dimensions = "Approx. 75mm x 75mm per sticker",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Hoenn Starters Metallic Collector Lapel Pin Set",
                Slug = "hoenn-starters-metallic-pin-set",
                Category = "Keychains & Charms",
                ProductType = "Limited Edition",
                Price = 32.00m,
                OriginalPrice = 40.00m,
                Rating = 4.97,
                ReviewCount = 75,
                StockQuantity = 25,
                IsInStock = true,
                Badge = "New",
                ImageUrl = "https://images.unsplash.com/photo-1535295972055-1c762f4483e5?auto=format&fit=crop&w=600&q=80",
                Description = "Commemorative 3-piece set featuring Treecko, Torchic, and Mudkip with custom woodgrain display box and numbered velvet collector card.",
                Material = "Zinc Alloy + Hard Cloisonné Enamel + Double Rubber Clutches",
                Dimensions = "38mm height each",
                FeaturedPokemon = "Treecko, Torchic, Mudkip",
                IsCustom = false,
                CreatedAt = now,
                UpdatedAt = now
            }
        };
    }
}
