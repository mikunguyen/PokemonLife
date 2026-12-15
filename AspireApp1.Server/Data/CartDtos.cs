using System;
using System.Collections.Generic;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Data;

public class AddToCartRequest
{
    public int ProductId { get; set; }
    public int Quantity { get; set; } = 1;
    public string? SelectedSize { get; set; }
    public int? CustomCardId { get; set; }
    public string? CustomFinish { get; set; }
}

public class UpdateCartItemRequest
{
    public int Quantity { get; set; }
}

public class CartSellerGroupDto
{
    public int? SellerId { get; set; }
    public string SourceType { get; set; } = "Official";
    public string SellerName { get; set; } = "PokémonLife Official Store";
    public string? SellerSlug { get; set; }
    public int ItemCount { get; set; }
    public decimal Subtotal { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal FreeShippingThreshold { get; set; } = 50.00m;
    public bool IsFreeShippingUnlocked { get; set; }
    public decimal AmountNeededForFreeShipping { get; set; }
    public decimal TotalAmount { get; set; }
    public List<CartItemDetailDto> Items { get; set; } = new();
}

public class CartResponseDto
{
    public List<CartItemDetailDto> Items { get; set; } = new();
    public List<CartSellerGroupDto> SellerGroups { get; set; } = new();
    public int TotalItemCount { get; set; }
    public decimal Subtotal { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal FreeShippingThreshold { get; set; } = 50.00m;
    public bool IsFreeShippingUnlocked { get; set; }
    public decimal AmountNeededForFreeShipping { get; set; }
    public decimal TotalAmount { get; set; }
    public bool CanCheckout { get; set; }
    public string Currency { get; set; } = "USD";
}

public class CartItemDetailDto
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public int? SellerId { get; set; }
    public string ProductSource { get; set; } = "Official";
    public string SellerName { get; set; } = "PokémonLife Official Store";
    public string? SellerSlug { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public int Quantity { get; set; }
    public string? SelectedSize { get; set; }
    public string SizeKey { get; set; } = string.Empty;
    public decimal ItemTotal { get; set; }
    public int AvailableStock { get; set; }
    public bool IsStockSufficient { get; set; }
    public bool IsAvailable { get; set; }
    public int? CustomCardId { get; set; }
    public string? CustomFinish { get; set; }
    public CustomCardDesignSnapshot? CustomDesignSnapshot { get; set; }
}
