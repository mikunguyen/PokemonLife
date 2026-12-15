using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class UpdateSellerOrderStatusRequest
{
    [Required(ErrorMessage = "Status is required.")]
    public string Status { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Reason { get; set; }

    [MaxLength(100)]
    public string? CarrierName { get; set; }

    [MaxLength(100)]
    public string? TrackingNumber { get; set; }

    [MaxLength(500)]
    public string? ShippingNote { get; set; }
}

public class SellerOrderForSellerDto
{
    public int Id { get; set; }
    public string SellerOrderCode { get; set; } = string.Empty;
    public int OrderId { get; set; }
    public string ParentOrderCode { get; set; } = string.Empty;
    public string ParentOrderStatus { get; set; } = string.Empty;
    public string RecipientName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string ShippingAddress { get; set; } = string.Empty;
    public string? CustomerNote { get; set; }
    public string PaymentMethod { get; set; } = "COD";
    public string OrderStatus { get; set; } = "Pending";
    public string PaymentStatus { get; set; } = "Pending";
    public decimal Subtotal { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal TotalAmount { get; set; }
    public string Currency { get; set; } = "USD";
    public string? CarrierName { get; set; }
    public string? TrackingNumber { get; set; }
    public string? ShippingNote { get; set; }
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? ShippedAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelledBy { get; set; }
    public string? CancellationReason { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime? RefundedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<OrderItemResponseDto> Items { get; set; } = new();

    public static SellerOrderForSellerDto FromEntity(DbSellerOrder so) => new()
    {
        Id = so.Id,
        SellerOrderCode = so.SellerOrderCode,
        OrderId = so.OrderId,
        ParentOrderCode = so.Order?.OrderCode ?? string.Empty,
        ParentOrderStatus = so.Order?.OrderStatus ?? so.OrderStatus,
        RecipientName = so.Order?.RecipientName ?? string.Empty,
        PhoneNumber = so.Order?.PhoneNumber ?? string.Empty,
        ShippingAddress = so.Order?.ShippingAddress ?? string.Empty,
        CustomerNote = so.Order?.Note,
        PaymentMethod = so.Order?.PaymentMethod ?? "COD",
        OrderStatus = so.OrderStatus,
        PaymentStatus = so.PaymentStatus,
        Subtotal = so.Subtotal,
        ShippingFee = so.ShippingFee,
        TotalAmount = so.TotalAmount,
        Currency = so.Currency,
        CarrierName = so.CarrierName,
        TrackingNumber = so.TrackingNumber,
        ShippingNote = so.ShippingNote,
        ConfirmedAt = so.ConfirmedAt,
        ShippedAt = so.ShippedAt,
        DeliveredAt = so.DeliveredAt,
        CancelledAt = so.CancelledAt,
        CancelledBy = so.CancelledBy,
        CancellationReason = so.CancellationReason,
        PaidAt = so.PaidAt,
        RefundedAt = so.RefundedAt,
        CreatedAt = so.CreatedAt,
        UpdatedAt = so.UpdatedAt,
        Items = so.Items?.Select(OrderItemResponseDto.FromEntity).ToList() ?? new()
    };
}
