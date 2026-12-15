using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class ProductModerationLogDto
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? PreviousStatus { get; set; }
    public string NewStatus { get; set; } = string.Empty;
    public int? ActorUserId { get; set; }
    public string? ActorUsername { get; set; }
    public string ActorRole { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public string? Note { get; set; }
    public DateTime CreatedAt { get; set; }

    public static ProductModerationLogDto FromEntity(DbProductModeration m) => new()
    {
        Id = m.Id,
        ProductId = m.ProductId,
        Action = m.Action,
        PreviousStatus = m.PreviousStatus,
        NewStatus = m.NewStatus,
        ActorUserId = m.ActorUserId,
        ActorUsername = m.ActorUser?.Username,
        ActorRole = m.ActorRole,
        Reason = m.Reason,
        Note = m.Note,
        CreatedAt = m.CreatedAt
    };
}

public class SellerProductDto : ProductResponseDto
{
    public List<ProductModerationLogDto> ModerationHistory { get; set; } = new();

    public static SellerProductDto FromEntityWithHistory(DbProduct entity)
    {
        var baseDto = FromEntity(entity);
        return new SellerProductDto
        {
            Id = baseDto.Id,
            Title = baseDto.Title,
            Name = baseDto.Name,
            Slug = baseDto.Slug,
            Category = baseDto.Category,
            ProductType = baseDto.ProductType,
            Price = baseDto.Price,
            OriginalPrice = baseDto.OriginalPrice,
            Rating = baseDto.Rating,
            ReviewCount = baseDto.ReviewCount,
            InStock = baseDto.InStock,
            IsInStock = baseDto.IsInStock,
            StockCount = baseDto.StockCount,
            StockQuantity = baseDto.StockQuantity,
            Badge = baseDto.Badge,
            Image = baseDto.Image,
            ImageUrl = baseDto.ImageUrl,
            Description = baseDto.Description,
            Material = baseDto.Material,
            Dimensions = baseDto.Dimensions,
            AvailableSizes = baseDto.AvailableSizes,
            AvailableModels = baseDto.AvailableModels,
            FeaturedPokemon = baseDto.FeaturedPokemon,
            PokemonDexNumber = baseDto.PokemonDexNumber,
            IsCustom = baseDto.IsCustom,
            Specs = baseDto.Specs,
            CreatedAt = baseDto.CreatedAt,
            UpdatedAt = baseDto.UpdatedAt,
            SellerId = baseDto.SellerId,
            ProductSource = baseDto.ProductSource,
            ApprovalStatus = baseDto.ApprovalStatus,
            ApprovedAt = baseDto.ApprovedAt,
            RejectionReason = baseDto.RejectionReason,
            Seller = baseDto.Seller,
            ModerationHistory = entity.ModerationHistory
                .OrderByDescending(h => h.CreatedAt)
                .ThenByDescending(h => h.Id)
                .Select(ProductModerationLogDto.FromEntity)
                .ToList()
        };
    }
}

public class SellerCreateProductRequest
{
    [Required]
    [StringLength(200, MinimumLength = 3)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Category { get; set; } = string.Empty;

    [MaxLength(50)]
    public string ProductType { get; set; } = "Artisan";

    public decimal Price { get; set; }

    public decimal? OriginalPrice { get; set; }

    public int StockQuantity { get; set; } = 10;

    [Required]
    [MaxLength(1000)]
    public string ImageUrl { get; set; } = string.Empty;

    [Required]
    [StringLength(4000, MinimumLength = 10)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? Material { get; set; }

    [MaxLength(200)]
    public string? Dimensions { get; set; }

    [MaxLength(500)]
    public string? AvailableSizes { get; set; }

    [MaxLength(500)]
    public string? AvailableModels { get; set; }

    [MaxLength(100)]
    public string? FeaturedPokemon { get; set; }

    [MaxLength(20)]
    public string? PokemonDexNumber { get; set; }

    public bool SubmitForReview { get; set; } = true;
}

public class SellerUpdateProductRequest : SellerCreateProductRequest
{
}

public class SellerUpdateInventoryRequest
{
    public int StockQuantity { get; set; }
    public bool IsInStock { get; set; } = true;
}

public class AdminModerateProductRequest
{
    [Required]
    public string Decision { get; set; } = string.Empty; // Approve | Reject | Suspend | Reinstate

    [MaxLength(1000)]
    public string? Reason { get; set; }

    [MaxLength(1000)]
    public string? Note { get; set; }
}
