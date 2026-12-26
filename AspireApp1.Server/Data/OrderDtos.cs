using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Data;

public class CheckoutRequest
{
    [Required(ErrorMessage = "RecipientName is required.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "RecipientName must be between 2 and 100 characters.")]
    public string RecipientName { get; set; } = string.Empty;

    [Required(ErrorMessage = "PhoneNumber is required.")]
    [RegularExpression(@"^[0-9+-\s()]{8,25}$", ErrorMessage = "Invalid phone number format.")]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required(ErrorMessage = "ShippingAddress is required.")]
    [StringLength(500, MinimumLength = 5, ErrorMessage = "ShippingAddress must be between 5 and 500 characters.")]
    public string ShippingAddress { get; set; } = string.Empty;

    [MaxLength(1000, ErrorMessage = "Note must not exceed 1000 characters.")]
    public string? Note { get; set; }

    [Required(ErrorMessage = "PaymentMethod is required.")]
    public string PaymentMethod { get; set; } = "COD";

    [Required(ErrorMessage = "IdempotencyKey is required.")]
    [StringLength(100, MinimumLength = 5, ErrorMessage = "IdempotencyKey must be between 5 and 100 characters.")]
    public string IdempotencyKey { get; set; } = string.Empty;

    [MaxLength(40)]
    public string? VoucherCode { get; set; }
}

public class CancelOrderRequest
{
    [MaxLength(500, ErrorMessage = "Cancellation reason must not exceed 500 characters.")]
    public string? Reason { get; set; }
}

public class OrderItemResponseDto
{
    public int Id { get; set; }
    public int? SellerOrderId { get; set; }
    public int? ProductId { get; set; }
    public int? SellerId { get; set; }
    public string SellerNameSnapshot { get; set; } = "PokémonLife Official Store";
    public string ProductSourceSnapshot { get; set; } = "Official";
    public string? VariantSnapshot { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string? ProductImage { get; set; }
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public string? SelectedSize { get; set; }
    public decimal LineTotal { get; set; }
    public int? CustomCardId { get; set; }
    public string? CustomFinish { get; set; }
    public CustomCardDesignSnapshot? CustomDesignSnapshot { get; set; }

    public static OrderItemResponseDto FromEntity(DbOrderItem item) => new()
    {
        Id = item.Id,
        SellerOrderId = item.SellerOrderId,
        ProductId = item.ProductId,
        SellerId = item.SellerId,
        SellerNameSnapshot = item.SellerNameSnapshot,
        ProductSourceSnapshot = item.ProductSourceSnapshot,
        VariantSnapshot = item.VariantSnapshot ?? item.SelectedSize,
        ProductName = item.ProductName,
        ProductImage = item.ProductImage,
        UnitPrice = item.UnitPrice,
        Quantity = item.Quantity,
        SelectedSize = item.SelectedSize,
        LineTotal = item.LineTotal,
        CustomCardId = item.CustomCardId,
        CustomFinish = item.CustomFinish,
        CustomDesignSnapshot = CustomCardPricingService.TryDeserializeSnapshot(item.CustomDesignSnapshotJson)
    };
}

public class SellerOrderResponseDto
{
    public int Id { get; set; }
    public string SellerOrderCode { get; set; } = string.Empty;
    public int OrderId { get; set; }
    public int? SellerId { get; set; }
    public string SourceType { get; set; } = "Official";
    public string SellerNameSnapshot { get; set; } = "PokémonLife Official Store";
    public string? SellerSlugSnapshot { get; set; }
    public string OrderStatus { get; set; } = "Pending";
    public string PaymentStatus { get; set; } = "Pending";
    public decimal Subtotal { get; set; }
    public string? VoucherCode { get; set; }
    public decimal DiscountAmount { get; set; }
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

    public static SellerOrderResponseDto FromEntity(DbSellerOrder so) => new()
    {
        Id = so.Id,
        SellerOrderCode = so.SellerOrderCode,
        OrderId = so.OrderId,
        SellerId = so.SellerId,
        SourceType = so.SourceType,
        SellerNameSnapshot = so.SellerNameSnapshot,
        SellerSlugSnapshot = so.SellerSlugSnapshot,
        OrderStatus = so.OrderStatus,
        PaymentStatus = so.PaymentStatus,
        Subtotal = so.Subtotal,
        VoucherCode = so.VoucherCode,
        DiscountAmount = so.DiscountAmount,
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

public class OrderResponseDto
{
    public int Id { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public int UserId { get; set; }
    public string RecipientName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string ShippingAddress { get; set; } = string.Empty;
    public string? Note { get; set; }
    public string PaymentMethod { get; set; } = "COD";
    public string PaymentStatus { get; set; } = "Pending";
    public string OrderStatus { get; set; } = "Pending";
    public decimal Subtotal { get; set; }
    public string? VoucherCode { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal TotalAmount { get; set; }
    public string Currency { get; set; } = "USD";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime? RefundedAt { get; set; }
    public List<OrderItemResponseDto> Items { get; set; } = new();
    public List<SellerOrderResponseDto> SellerOrders { get; set; } = new();
    public PaymentTransactionDto? LatestPaymentTransaction { get; set; }

    public static OrderResponseDto FromEntity(DbOrder order)
    {
        var latestTx = order.PaymentTransactions?
            .OrderByDescending(tx => tx.CreatedAt)
            .ThenByDescending(tx => tx.Id)
            .FirstOrDefault();

        return new OrderResponseDto
        {
            Id = order.Id,
            OrderCode = order.OrderCode,
            UserId = order.UserId,
            RecipientName = order.RecipientName,
            PhoneNumber = order.PhoneNumber,
            ShippingAddress = order.ShippingAddress,
            Note = order.Note,
            PaymentMethod = order.PaymentMethod,
            PaymentStatus = order.PaymentStatus,
            OrderStatus = order.OrderStatus,
            Subtotal = order.Subtotal,
            VoucherCode = order.VoucherCode,
            DiscountAmount = order.DiscountAmount,
            ShippingFee = order.ShippingFee,
            TotalAmount = order.TotalAmount,
            Currency = order.Currency,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            CancelledAt = order.CancelledAt,
            CancellationReason = order.CancellationReason,
            PaidAt = order.PaidAt,
            RefundedAt = order.RefundedAt,
            Items = order.Items?.Select(OrderItemResponseDto.FromEntity).ToList() ?? new(),
            SellerOrders = order.SellerOrders?
                .OrderBy(so => so.SellerId.HasValue ? 1 : 0)
                .ThenBy(so => so.Id)
                .Select(SellerOrderResponseDto.FromEntity)
                .ToList() ?? new(),
            LatestPaymentTransaction = latestTx != null ? PaymentTransactionDto.FromEntity(latestTx) : null
        };
    }
}

public class MyOrdersResponseDto
{
    public List<OrderResponseDto> Orders { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
}

public class AdminUpdateOrderStatusRequest
{
    [Required(ErrorMessage = "Status is required.")]
    public string Status { get; set; } = string.Empty;

    [MaxLength(500, ErrorMessage = "Reason must not exceed 500 characters.")]
    public string? Reason { get; set; }
}

public class AdminUpdatePaymentStatusRequest
{
    [Required(ErrorMessage = "PaymentStatus is required.")]
    public string PaymentStatus { get; set; } = string.Empty;
}

public class AdminUserSummaryDto
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
}

public class AdminOrderListItemDto
{
    public int Id { get; set; }
    public string OrderCode { get; set; } = string.Empty;
    public int UserId { get; set; }
    public AdminUserSummaryDto? User { get; set; }
    public string RecipientName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string ShippingAddress { get; set; } = string.Empty;
    public string? Note { get; set; }
    public string PaymentMethod { get; set; } = "COD";
    public string PaymentStatus { get; set; } = "Pending";
    public string OrderStatus { get; set; } = "Pending";
    public decimal Subtotal { get; set; }
    public string? VoucherCode { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal ShippingFee { get; set; }
    public decimal TotalAmount { get; set; }
    public string Currency { get; set; } = "USD";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime? RefundedAt { get; set; }
    public int SellerOrderCount { get; set; }
    public int CancelledSubOrderCount { get; set; }

    public static AdminOrderListItemDto FromEntity(DbOrder order) => new()
    {
        Id = order.Id,
        OrderCode = order.OrderCode,
        UserId = order.UserId,
        User = order.User != null ? new AdminUserSummaryDto
        {
            Id = order.User.Id,
            Username = order.User.Username,
            Email = order.User.Email
        } : null,
        RecipientName = order.RecipientName,
        PhoneNumber = order.PhoneNumber,
        ShippingAddress = order.ShippingAddress,
        Note = order.Note,
        PaymentMethod = order.PaymentMethod,
        PaymentStatus = order.PaymentStatus,
        OrderStatus = order.OrderStatus,
        Subtotal = order.Subtotal,
        VoucherCode = order.VoucherCode,
        DiscountAmount = order.DiscountAmount,
        ShippingFee = order.ShippingFee,
        TotalAmount = order.TotalAmount,
        Currency = order.Currency,
        CreatedAt = order.CreatedAt,
        UpdatedAt = order.UpdatedAt,
        CancelledAt = order.CancelledAt,
        CancellationReason = order.CancellationReason,
        PaidAt = order.PaidAt,
        RefundedAt = order.RefundedAt,
        SellerOrderCount = order.SellerOrders?.Count ?? 0,
        CancelledSubOrderCount = order.SellerOrders?.Count(s => s.OrderStatus == "Cancelled") ?? 0
    };
}

public class AdminOrderDetailDto : AdminOrderListItemDto
{
    public string? IdempotencyKey { get; set; }
    public List<OrderItemResponseDto> Items { get; set; } = new();
    public List<SellerOrderResponseDto> SellerOrders { get; set; } = new();

    public static new AdminOrderDetailDto FromEntity(DbOrder order) => new()
    {
        Id = order.Id,
        OrderCode = order.OrderCode,
        UserId = order.UserId,
        User = order.User != null ? new AdminUserSummaryDto
        {
            Id = order.User.Id,
            Username = order.User.Username,
            Email = order.User.Email
        } : null,
        RecipientName = order.RecipientName,
        PhoneNumber = order.PhoneNumber,
        ShippingAddress = order.ShippingAddress,
        Note = order.Note,
        PaymentMethod = order.PaymentMethod,
        PaymentStatus = order.PaymentStatus,
        OrderStatus = order.OrderStatus,
        Subtotal = order.Subtotal,
        VoucherCode = order.VoucherCode,
        DiscountAmount = order.DiscountAmount,
        ShippingFee = order.ShippingFee,
        TotalAmount = order.TotalAmount,
        Currency = order.Currency,
        CreatedAt = order.CreatedAt,
        UpdatedAt = order.UpdatedAt,
        CancelledAt = order.CancelledAt,
        CancellationReason = order.CancellationReason,
        PaidAt = order.PaidAt,
        RefundedAt = order.RefundedAt,
        SellerOrderCount = order.SellerOrders?.Count ?? 0,
        CancelledSubOrderCount = order.SellerOrders?.Count(s => s.OrderStatus == "Cancelled") ?? 0,
        IdempotencyKey = order.IdempotencyKey,
        Items = order.Items?.Select(OrderItemResponseDto.FromEntity).ToList() ?? new(),
        SellerOrders = order.SellerOrders?
            .OrderBy(so => so.SellerId.HasValue ? 1 : 0)
            .ThenBy(so => so.Id)
            .Select(SellerOrderResponseDto.FromEntity)
            .ToList() ?? new()
    };
}

public class AdminOrderListResponseDto
{
    public List<AdminOrderListItemDto> Orders { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int TotalPages { get; set; }
}

public class AdminCurrencyRevenueDto
{
    public string Currency { get; set; } = "USD";
    public decimal GrossRevenue { get; set; }
    public decimal RefundedAmount { get; set; }
    public decimal NetRevenue { get; set; }
    public int PaidOrderCount { get; set; }
    public int RefundedOrderCount { get; set; }
}

public class DashboardTimeWindowDto
{
    public string Timezone { get; set; } = "UTC";
    public DateTime TodayStartUtc { get; set; }
    public DateTime MonthStartUtc { get; set; }
    public DateTime CalculatedAtUtc { get; set; }
}

public class AdminOrderDashboardDto
{
    public int TotalOrders { get; set; }
    public Dictionary<string, int> OrderStatusCounts { get; set; } = new();
    public Dictionary<string, int> PaymentStatusCounts { get; set; } = new();
    public Dictionary<string, AdminCurrencyRevenueDto> RevenuesByCurrency { get; set; } = new();
    public int OrdersToday { get; set; }
    public int OrdersThisMonth { get; set; }
    public DashboardTimeWindowDto TimeWindow { get; set; } = new();
}
