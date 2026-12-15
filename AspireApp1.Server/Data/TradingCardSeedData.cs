using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using AspireApp1.Server.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace AspireApp1.Server.Data;

public static class TradingCardSeedData
{
    public static readonly string[] TradingCardCategories =
    {
        "Trading Cards",
        "Booster Packs",
        "Booster Boxes",
        "Card Sleeves",
        "Top Loaders",
        "Magnetic Card Holders",
        "Card Binders and Albums",
        "Card Storage Boxes",
        "Deck Boxes",
        "Card Display Stands",
        "Acrylic Display Frames",
        "Trading Card Playmats",
        "Card Collecting Accessories",
        "Custom Printed Cards"
    };

    public static async Task SeedTradingCardCatalogAsync(PokemonDbContext db)
    {
        var existingSlugs = (await db.Products
            .Select(p => p.Slug)
            .ToListAsync())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var itemsToSeed = GetTradingCardProducts();
        var missing = itemsToSeed.Where(p => !existingSlugs.Contains(p.Slug)).ToList();

        if (missing.Count > 0)
        {
            await db.Products.AddRangeAsync(missing);
            await db.SaveChangesAsync();
        }
    }

    public static List<DbProduct> GetTradingCardProducts()
    {
        var now = DateTime.UtcNow;

        return new List<DbProduct>
        {
            // 1. Trading Cards (Pokémon TCG Single)
            new DbProduct
            {
                Name = "Pokémon TCG: Scarlet & Violet 151 — Charizard ex (#199/165 Special Illustration Rare)",
                Slug = "pokemon-sv151-charizard-ex-199-sir",
                Category = "Trading Cards",
                ProductType = "Limited Edition",
                Brand = "The Pokémon Company",
                ProductCondition = "Near Mint",
                IsTradingCard = true,
                Price = 148.00m,
                OriginalPrice = 165.00m,
                Rating = 4.97,
                ReviewCount = 142,
                StockQuantity = 6,
                IsInStock = true,
                Badge = "Best Seller",
                ImageUrl = "https://images.pokemontcg.io/sv3pt5/199_hires.png",
                Description = "Authentic English Special Illustration Rare Charizard ex (#199/165) from Scarlet & Violet—151. Card features full-art canyon scenery by miki kudo, HP 330, Ability Infernal Reign, and textured etched foil finish. Shipped double-sleeved inside a rigid 35pt top loader.",
                Material = "Etched Foil Cardstock (2.5\" x 3.5\")",
                Dimensions = "63.5mm x 88.9mm (Standard TCG)",
                FeaturedPokemon = "Charizard",
                PokemonDexNumber = "#0006",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 2. Trading Cards (Non-Pokémon Fantasy TCG Single - Magic: The Gathering Foundations)
            new DbProduct
            {
                Name = "Magic: The Gathering Foundations — Sire of Seven Deaths (Mythic Rare Foil)",
                Slug = "mtg-foundations-sire-of-seven-deaths",
                Category = "Trading Cards",
                ProductType = "Limited Edition",
                Brand = "Wizards of the Coast",
                ProductCondition = "Mint",
                IsTradingCard = true,
                Price = 34.50m,
                OriginalPrice = 42.00m,
                Rating = 4.92,
                ReviewCount = 67,
                StockQuantity = 9,
                IsInStock = true,
                Badge = "Limited",
                ImageUrl = "https://cards.scryfall.io/normal/front/8/d/8d8432a7-1c8a-4cfb-947c-ecf9791063eb.jpg?1783909131",
                Description = "Authentic Magic: The Gathering Foundations Mythic Rare Eldrazi creature card. Features seven keyword abilities including First Strike, Vigilance, Menace, Trample, Reach, Lifelink, and Ward—Pay 7 life. Stored in archival polypropylene penny sleeve and semi-rigid saver.",
                Material = "Blue-Core Belgian Cardstock",
                Dimensions = "63mm x 88mm (Standard)",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 3. Trading Cards (Non-Pokémon Classic Fantasy Single)
            new DbProduct
            {
                Name = "Magic: The Gathering Foundations — Llanowar Elves (Classic Borderless Art)",
                Slug = "mtg-foundations-llanowar-elves-classic",
                Category = "Trading Cards",
                ProductType = "Original",
                Brand = "Wizards of the Coast",
                ProductCondition = "Near Mint",
                IsTradingCard = true,
                Price = 11.99m,
                Rating = 4.88,
                ReviewCount = 53,
                StockQuantity = 24,
                IsInStock = true,
                ImageUrl = "https://cards.scryfall.io/normal/front/6/a/6a0b230b-d391-4998-a3f7-7b158a0ec2cd.jpg?1783909057",
                Description = "Iconic one-mana Elf Druid staple reprinted for Foundations Standard & Commander formats. Crisp centering, clean edges, and pack-fresh surface inspected under magnification.",
                Material = "Blue-Core Belgian Cardstock",
                Dimensions = "63mm x 88mm",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 4. Trading Cards (Pokémon Classic Showcase)
            new DbProduct
            {
                Name = "Pokémon TCG: Paldean Fates — Shiny Charizard ex (#232/091 Special Illustration Rare)",
                Slug = "pokemon-paldean-fates-charizard-ex-232",
                Category = "Trading Cards",
                ProductType = "Limited Edition",
                Brand = "The Pokémon Company",
                ProductCondition = "Mint",
                IsTradingCard = true,
                Price = 139.00m,
                Rating = 4.98,
                ReviewCount = 91,
                StockQuantity = 5,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.pokemontcg.io/sv4pt5/232_hires.png",
                Description = "Tera Dark-type Shiny Charizard ex Special Illustration Rare from Scarlet & Violet: Paldean Fates featuring crystalline geometric Tera crown foil engraving by AKIRA EGAWA.",
                Material = "Textured Etched Foil Cardstock",
                Dimensions = "63.5mm x 88.9mm",
                FeaturedPokemon = "Charizard",
                PokemonDexNumber = "#0006",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 5. Booster Packs (Pokémon TCG)
            new DbProduct
            {
                Name = "Pokémon TCG: Scarlet & Violet—151 Sleeved Booster Pack (10 Cards + Basic Energy)",
                Slug = "pokemon-sv151-booster-pack",
                Category = "Booster Packs",
                ProductType = "Original",
                Brand = "The Pokémon Company",
                ProductCondition = "Factory Sealed",
                IsTradingCard = true,
                Price = 7.99m,
                Rating = 4.91,
                ReviewCount = 215,
                StockQuantity = 60,
                IsInStock = true,
                Badge = "Best Seller",
                ImageUrl = "https://images.pokemontcg.io/sv3pt5/183_hires.png",
                Description = "Factory-sealed English booster pack from Scarlet & Violet—151 containing 10 game cards and 1 Basic Energy. Hunt original Kanto Illustration Rares and Special Illustration Rares in Pokédex order.",
                Material = "Factory Sealed Foil Wrapper (11 Cards)",
                Dimensions = "120mm x 66mm Pack",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 6. Booster Packs (Non-Pokémon Fantasy TCG)
            new DbProduct
            {
                Name = "Magic: The Gathering Foundations — Collector Booster Pack (15 Cards, 12–13 Foils)",
                Slug = "mtg-foundations-collector-booster-pack",
                Category = "Booster Packs",
                ProductType = "Limited Edition",
                Brand = "Wizards of the Coast",
                ProductCondition = "Factory Sealed",
                IsTradingCard = true,
                Price = 26.95m,
                OriginalPrice = 29.99m,
                Rating = 4.86,
                ReviewCount = 84,
                StockQuantity = 36,
                IsInStock = true,
                Badge = "New",
                ImageUrl = "https://images.unsplash.com/photo-1612036782180-6f0b6cd846fe?auto=format&fit=crop&w=600&q=80",
                Description = "Factory-sealed MTG Foundations Collector Booster containing 15 cards including 5 cards Rare or higher, 12–13 Traditional Foil treatments, and potential Mana Foil or Japan Showcase pulls.",
                Material = "Tamper-Evident Foil Pack (15 Cards)",
                Dimensions = "122mm x 68mm Pack",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 7. Booster Boxes (Pokémon Japanese SV2a)
            new DbProduct
            {
                Name = "Pokémon Card Game Scarlet & Violet 151 (SV2a) Japanese Booster Box (20 Packs)",
                Slug = "pokemon-sv2a-151-japanese-booster-box",
                Category = "Booster Boxes",
                ProductType = "Limited Edition",
                Brand = "The Pokémon Company",
                ProductCondition = "Factory Sealed",
                IsTradingCard = true,
                Price = 94.00m,
                OriginalPrice = 115.00m,
                Rating = 4.95,
                ReviewCount = 128,
                StockQuantity = 14,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.pokemontcg.io/base1/4.png",
                Description = "Factory shrink-wrapped Japanese SV2a Pokémon Card 151 display box containing 20 packs (7 cards per pack). Features guaranteed Master Ball reverse holo slot per box plus SR/SAR chase potential.",
                Material = "Shrink-Wrapped Display Box (140 Cards Total)",
                Dimensions = "140mm x 140mm x 42mm",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 8. Booster Boxes (Non-Pokémon Fantasy TCG)
            new DbProduct
            {
                Name = "Magic: The Gathering Foundations — Play Booster Display Box (36 Packs)",
                Slug = "mtg-foundations-play-booster-box-36",
                Category = "Booster Boxes",
                ProductType = "Original",
                Brand = "Wizards of the Coast",
                ProductCondition = "Factory Sealed",
                IsTradingCard = true,
                Price = 144.00m,
                OriginalPrice = 162.00m,
                Rating = 4.90,
                ReviewCount = 63,
                StockQuantity = 10,
                IsInStock = true,
                ImageUrl = "https://images.unsplash.com/photo-1611996575749-79a3a250f948?auto=format&fit=crop&w=600&q=80",
                Description = "Full factory-sealed display containing 36 Magic: The Gathering Foundations Play Booster Packs (14 cards per pack, guaranteed Traditional Foil in every pack, 1–4 Rares/Mythics). Ideal for Sealed & Draft nights.",
                Material = "Factory Sealed Wizards Logo Shrink-Wrap",
                Dimensions = "210mm x 130mm x 74mm",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 9. Card Sleeves (Dragon Shield)
            new DbProduct
            {
                Name = "Dragon Shield Matte Sleeves — Obsidian Black (100 Count Standard 63x88mm)",
                Slug = "dragon-shield-matte-obsidian-black-100",
                Category = "Card Sleeves",
                ProductType = "Original",
                Brand = "Dragon Shield",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 12.99m,
                Rating = 4.96,
                ReviewCount = 310,
                StockQuantity = 110,
                IsInStock = true,
                Badge = "Best Seller",
                ImageUrl = "https://images.unsplash.com/photo-1585504198199-20277593b94f?auto=format&fit=crop&w=600&q=80",
                Description = "Tournament-grade 120µm thick PVC-free polypropylene card sleeves with lightly textured matte back for effortless mash shuffling and opaque protection. Fits standard 63x88mm cards (Pokémon, MTG, Lorcana).",
                Material = "120µm Archival-Safe PVC-Free Polypropylene",
                Dimensions = "63mm x 88mm (Standard TCG Fit)",
                AvailableSizes = "Standard (100 Sleeves)",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 10. Top Loaders (Ultra PRO)
            new DbProduct
            {
                Name = "Ultra PRO 3\" x 4\" Regular Rigid Top Loaders — 35pt Value Pack (25 Count)",
                Slug = "ultra-pro-35pt-regular-top-loaders-25",
                Category = "Top Loaders",
                ProductType = "Original",
                Brand = "Ultra PRO",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 6.95m,
                Rating = 4.89,
                ReviewCount = 245,
                StockQuantity = 140,
                IsInStock = true,
                ImageUrl = "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=600&q=80",
                Description = "Rigid, super-clear PVC protective top loaders crafted to protect standard 2-1/2\" x 3-1/2\" (63.5mm x 88.9mm) cards up to 35pt thickness during storage, display, and shipping.",
                Material = "Rigid Ultra-Clear Optical Grade PVC",
                Dimensions = "3\" x 4\" Exterior (Up to 35pt Cards)",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 11. Magnetic Card Holders (Ultra PRO ONE-TOUCH)
            new DbProduct
            {
                Name = "Ultra PRO 35PT ONE-TOUCH Magnetic Card Holder — UV-Blocking Frosted Border",
                Slug = "ultra-pro-35pt-one-touch-magnetic-holder",
                Category = "Magnetic Card Holders",
                ProductType = "Original",
                Brand = "Ultra PRO",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 4.50m,
                Rating = 4.94,
                ReviewCount = 198,
                StockQuantity = 95,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80",
                Description = "Two-piece magnetic slide-in case with gold magnet closure, diamond-cut corners to safeguard sharp card corners, non-PVC acid-free archival construction, and UV-blocking additives.",
                Material = "Non-PVC Acid-Free UV-Protected Acrylic",
                Dimensions = "Fits 63.5mm x 88.9mm Cards (35pt)",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 12. Card Binders and Albums (Vault X)
            new DbProduct
            {
                Name = "Vault X Exo-Tec® 9-Pocket Zip Binder — 360 Side-Loading Card Capacity",
                Slug = "vault-x-exo-tec-9-pocket-zip-binder",
                Category = "Card Binders and Albums",
                ProductType = "Original",
                Brand = "Vault X",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 31.99m,
                OriginalPrice = 36.99m,
                Rating = 4.95,
                ReviewCount = 274,
                StockQuantity = 38,
                IsInStock = true,
                Badge = "Best Seller",
                ImageUrl = "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80",
                Description = "Water-resistant padded Exo-Tec® outer cover with heavy-duty zipper and 20 archival side-loading 9-pocket pages holding up to 360 single- or double-sleeved trading cards without rings or PVC damage.",
                Material = "Padded Exo-Tec® Shell + Acid-Free PP Pages",
                Dimensions = "350mm x 260mm x 38mm (68x97mm Pockets)",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 13. Card Storage Boxes (BCW)
            new DbProduct
            {
                Name = "BCW 800-Count Archival Corrugated Card Storage Box (2-Pack Bulk Bundle)",
                Slug = "bcw-800-count-storage-box-2pack",
                Category = "Card Storage Boxes",
                ProductType = "Original",
                Brand = "BCW",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 11.50m,
                Rating = 4.83,
                ReviewCount = 116,
                StockQuantity = 75,
                IsInStock = true,
                ImageUrl = "https://images.unsplash.com/photo-1606167668584-78701c57f13d?auto=format&fit=crop&w=600&q=80",
                Description = "Two-piece 200 lb. test-strength brilliant white corrugated storage boxes holding roughly 700 standard 20pt cards or 1,140 gaming cards per box. Compatible with standard horizontal dividers.",
                Material = "200 lb. Test Archival Corrugated Fiberboard",
                Dimensions = "358mm x 70mm x 95mm Interior Each",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 14. Deck Boxes (Gamegenic & Ultimate Guard)
            new DbProduct
            {
                Name = "Gamegenic Sidekick 100+ XL Convertible Deck Box — Sideloading Nexofyber+",
                Slug = "gamegenic-sidekick-100-xl-convertible-deck-box",
                Category = "Deck Boxes",
                ProductType = "Original",
                Brand = "Gamegenic",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 24.99m,
                Rating = 4.93,
                ReviewCount = 132,
                StockQuantity = 44,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=600&q=80",
                Description = "XL sideloading deck box tailored for 100 thicker double-sleeved cards. Features completely removable Convertible magnetic cover that clips to the underside for minimal table footprint.",
                Material = "Nexofyber+ Exterior + Microfiber Lining",
                Dimensions = "104mm x 96mm x 78mm Exterior",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            new DbProduct
            {
                Name = "Ultimate Guard Boulder 100+ Solid Deck Case — Onyx Matte Armor",
                Slug = "ultimate-guard-boulder-100-onyx-matte",
                Category = "Deck Boxes",
                ProductType = "Original",
                Brand = "Ultimate Guard",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 13.49m,
                Rating = 4.91,
                ReviewCount = 164,
                StockQuantity = 58,
                IsInStock = true,
                ImageUrl = "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=600&q=80",
                Description = "Ultra-rigid precision-molded two-piece deck case holding 100 double-sleeved or 120+ single-sleeved standard cards. Modular fit compatible with Ultimate Guard Arkhive cases.",
                Material = "Soft-Touch Frosted Rigid Polymer",
                Dimensions = "76mm x 75mm x 98.5mm Exterior",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 15. Card Display Stands
            new DbProduct
            {
                Name = "Showcase Collector 3-Tier Angled Card & Slab Display Stand (Black Matte)",
                Slug = "collector-3-tier-card-slab-display-stand",
                Category = "Card Display Stands",
                ProductType = "Original",
                Brand = "Vault X",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 19.99m,
                Rating = 4.87,
                ReviewCount = 59,
                StockQuantity = 42,
                IsInStock = true,
                ImageUrl = "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80",
                Description = "Precision beveled 3-tier desktop display stand engineered for PSA/BGS/CGC graded slabs, 35pt magnetic ONE-TOUCH holders, and top loaders with non-slip silicone base pads.",
                Material = "Laser-Cut Matte Cast Acrylic",
                Dimensions = "230mm x 145mm x 115mm",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 16. Acrylic Display Frames
            new DbProduct
            {
                Name = "Ultra PRO UV-Protected Magnetic Acrylic Display Frame (Standard Booster Box / Showcase)",
                Slug = "ultra-pro-uv-acrylic-display-frame-magnetic",
                Category = "Acrylic Display Frames",
                ProductType = "Original",
                Brand = "Ultra PRO",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 34.99m,
                OriginalPrice = 39.99m,
                Rating = 4.92,
                ReviewCount = 47,
                StockQuantity = 22,
                IsInStock = true,
                Badge = "New",
                ImageUrl = "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=600&q=80",
                Description = "Heavyweight crystal-clear non-PVC acrylic display enclosure offering up to 66% UV protection and secured by 8 extra-strength rare-earth magnets with optional rubber feet and microfiber cloth.",
                Material = "6mm Optical Cast UV-Shielded Acrylic",
                Dimensions = "Inner: 73.5mm x 127.25mm x 211.5mm",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 17. Trading Card Playmats
            new DbProduct
            {
                Name = "Astral Battlefield Stitched-Edge Neoprene TCG Playmat (610 x 350 mm)",
                Slug = "astral-battlefield-stitched-tcg-playmat",
                Category = "Trading Card Playmats",
                ProductType = "Artisan",
                Brand = "PokémonLife",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 27.50m,
                Rating = 4.94,
                ReviewCount = 109,
                StockQuantity = 50,
                IsInStock = true,
                Badge = "Popular",
                ImageUrl = "https://images.unsplash.com/photo-1620336655055-088d06e36bf0?auto=format&fit=crop&w=600&q=80",
                Description = "Standard tournament-sized stitched-edge gaming playmat featuring low-friction silky cloth surface for effortless card pickup and textured anti-slip natural rubber underside.",
                Material = "Smooth Polyester Jersey + 3mm Natural Rubber",
                Dimensions = "610mm x 350mm x 3mm (24\" x 14\")",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 18. Card Collecting Accessories
            new DbProduct
            {
                Name = "Archival Collector Care Kit — Exact-Fit Penny Sleeves (200), Microfiber Cloth & Acrylic Dividers",
                Slug = "archival-collector-care-kit-sleeves-dividers",
                Category = "Card Collecting Accessories",
                ProductType = "Original",
                Brand = "BCW",
                ProductCondition = "New",
                IsTradingCard = true,
                Price = 16.50m,
                Rating = 4.85,
                ReviewCount = 81,
                StockQuantity = 65,
                IsInStock = true,
                ImageUrl = "https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=600&q=80",
                Description = "Complete organization & grading-prep bundle: 200 crystal-clear archival soft penny sleeves, 12 write-on tall storage dividers, anti-static card cleaning cloth, and centering alignment guide.",
                Material = "Archival PP + Lint-Free Optical Microfiber",
                Dimensions = "Kit Box: 220mm x 140mm x 45mm",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            },
            // 19. Custom Printed Cards (Official Custom Card Printing Base Product)
            new DbProduct
            {
                Name = "Custom Printed Collectible Trading Card — Studio Print Service",
                Slug = "custom-printed-trading-card-base",
                Category = "Custom Printed Cards",
                ProductType = "Artisan",
                Brand = "PokémonLife Studio",
                ProductCondition = "Custom Made",
                IsTradingCard = true,
                IsCustom = true,
                Price = 9.99m,
                Rating = 4.98,
                ReviewCount = 94,
                StockQuantity = 500,
                IsInStock = true,
                Badge = "New",
                ImageUrl = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80",
                Description = "Bring your original trading card design from Custom Card Creator to life! Printed on high-density 350gsm black-core collectible cardstock with optional Glossy UV, Textured Linen, or Holographic Foil finishes across Mini, Standard, or Jumbo sizes.",
                Material = "350gsm Black-Core Collectible Cardstock",
                Dimensions = "Standard 63x88mm / Mini 59x86mm / Jumbo 89x127mm",
                AvailableSizes = "Standard 63x88mm, Mini 59x86mm, Jumbo 89x127mm",
                ProductSource = "Official",
                ApprovalStatus = "Approved",
                CreatedAt = now,
                UpdatedAt = now
            }
        };
    }
}
