using System;
using System.Collections.Generic;
using System.Linq;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class ProductSpecsDto
{
    public string? Material { get; set; }
    public string? Dimensions { get; set; }
    public string? Weight { get; set; }
    public string? Origin { get; set; }
    public List<string>? Sizes { get; set; }
}

public class ProductSellerSummaryDto
{
    public int Id { get; set; }
    public string ShopName { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public bool VerificationBadge { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class ProductResponseDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ProductType { get; set; } = "Original";
    public decimal Price { get; set; }
    public decimal? OriginalPrice { get; set; }
    public double Rating { get; set; }
    public int ReviewCount { get; set; }
    public bool InStock { get; set; }
    public bool IsInStock { get; set; }
    public int StockCount { get; set; }
    public int StockQuantity { get; set; }
    public string? Badge { get; set; }
    public string Image { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? Material { get; set; }
    public string? Dimensions { get; set; }
    public string? AvailableSizes { get; set; }
    public string? AvailableModels { get; set; }
    public string? FeaturedPokemon { get; set; }
    public string? PokemonDexNumber { get; set; }
    public string Brand { get; set; } = "PokémonLife";
    public string ProductCondition { get; set; } = "New";
    public bool IsTradingCard { get; set; }
    public bool IsCustom { get; set; }
    public ProductSpecsDto? Specs { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // Hybrid Marketplace Ownership & Moderation Metadata
    public int? SellerId { get; set; }
    public string ProductSource { get; set; } = "Official";
    public string ApprovalStatus { get; set; } = "Approved";
    public DateTime? ApprovedAt { get; set; }
    public string? RejectionReason { get; set; }
    public List<string>? Gallery { get; set; }
    public ProductSellerSummaryDto? Seller { get; set; }

    public static ProductResponseDto FromEntity(DbProduct entity)
    {
        var sizesList = new List<string>();
        var rawSizes = !string.IsNullOrWhiteSpace(entity.AvailableSizes) 
            ? entity.AvailableSizes 
            : entity.AvailableModels;

        if (!string.IsNullOrWhiteSpace(rawSizes))
        {
            sizesList = rawSizes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();
        }

        var galleryUrls = new List<string>();
        if (!string.IsNullOrWhiteSpace(entity.ImageUrl))
        {
            galleryUrls.Add(entity.ImageUrl);
        }
        if (entity.Images != null && entity.Images.Count > 0)
        {
            foreach (var img in entity.Images.OrderBy(i => i.SortOrder).ThenBy(i => i.Id))
            {
                if (!string.IsNullOrWhiteSpace(img.ImageUrl) &&
                    !galleryUrls.Contains(img.ImageUrl, StringComparer.OrdinalIgnoreCase))
                {
                    galleryUrls.Add(img.ImageUrl);
                }
            }
        }

        return new ProductResponseDto
        {
            Id = entity.Id,
            Title = entity.Name,
            Name = entity.Name,
            Slug = entity.Slug,
            Category = entity.Category,
            ProductType = entity.ProductType,
            Price = entity.Price,
            OriginalPrice = entity.OriginalPrice,
            Rating = entity.Rating,
            ReviewCount = entity.ReviewCount,
            InStock = entity.IsInStock,
            IsInStock = entity.IsInStock,
            StockCount = entity.StockQuantity,
            StockQuantity = entity.StockQuantity,
            Badge = entity.Badge,
            Image = entity.ImageUrl,
            ImageUrl = entity.ImageUrl,
            Gallery = galleryUrls.Count > 0 ? galleryUrls : null,
            Description = entity.Description,
            Material = entity.Material,
            Dimensions = entity.Dimensions,
            AvailableSizes = entity.AvailableSizes,
            AvailableModels = entity.AvailableModels,
            FeaturedPokemon = entity.FeaturedPokemon,
            PokemonDexNumber = entity.PokemonDexNumber,
            Brand = string.IsNullOrWhiteSpace(entity.Brand) ? "PokémonLife" : entity.Brand,
            ProductCondition = string.IsNullOrWhiteSpace(entity.ProductCondition) ? "New" : entity.ProductCondition,
            IsTradingCard = entity.IsTradingCard,
            IsCustom = entity.IsCustom,
            CreatedAt = entity.CreatedAt,
            UpdatedAt = entity.UpdatedAt,
            SellerId = entity.SellerId,
            ProductSource = entity.ProductSource,
            ApprovalStatus = entity.ApprovalStatus,
            ApprovedAt = entity.ApprovedAt,
            RejectionReason = entity.RejectionReason,
            Seller = entity.Seller != null ? new ProductSellerSummaryDto
            {
                Id = entity.Seller.Id,
                ShopName = entity.Seller.ShopName,
                Slug = entity.Seller.Slug,
                VerificationBadge = entity.Seller.VerificationBadge,
                Status = entity.Seller.Status
            } : null,
            Specs = new ProductSpecsDto
            {
                Material = entity.Material,
                Dimensions = entity.Dimensions,
                Sizes = sizesList.Count > 0 ? sizesList : null
            }
        };
    }
}

public class CreateProductRequest
{
    public string? Title { get; set; }
    public string? Name { get; set; }
    public string? Category { get; set; }
    public string? ProductType { get; set; }
    public decimal Price { get; set; }
    public decimal? OriginalPrice { get; set; }
    public bool? InStock { get; set; }
    public bool? IsInStock { get; set; }
    public int? StockCount { get; set; }
    public int? StockQuantity { get; set; }
    public string? Badge { get; set; }
    public string? Image { get; set; }
    public string? ImageUrl { get; set; }
    public string? Description { get; set; }
    public string? Material { get; set; }
    public string? Dimensions { get; set; }
    public string? AvailableSizes { get; set; }
    public string? AvailableModels { get; set; }
    public string? FeaturedPokemon { get; set; }
    public string? PokemonDexNumber { get; set; }
}

public class UpdateProductRequest : CreateProductRequest
{
}
