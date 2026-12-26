using System;
using System.ComponentModel.DataAnnotations;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class PaymentMethodInfoDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool IsOnline { get; set; }
    public bool IsSandbox { get; set; }
    public string Badge { get; set; } = string.Empty;
}

public class CreatePaymentSessionRequest
{
    [MaxLength(20)]
    public string? Provider { get; set; }
}

public class SandboxCompletePaymentRequest
{
    [Required]
    [MaxLength(64)]
    public string TransactionCode { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    public string Outcome { get; set; } = "Succeeded"; // Succeeded | Failed | Cancelled

    [MaxLength(40)]
    public string? BankCode { get; set; }

    [MaxLength(10)]
    public string? CardLast4 { get; set; }

    [MaxLength(300)]
    public string? FailureReason { get; set; }
}

public class SandboxWebhookRequest
{
    [Required]
    [MaxLength(64)]
    public string TransactionCode { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    public string Outcome { get; set; } = "Succeeded"; // Succeeded | Failed | Cancelled

    [Required]
    public decimal Amount { get; set; }

    [MaxLength(120)]
    public string? ProviderReference { get; set; }

    [MaxLength(300)]
    public string? FailureReason { get; set; }
}

public class PaymentTransactionDto
{
    public int Id { get; set; }
    public string TransactionCode { get; set; } = string.Empty;
    public int OrderId { get; set; }
    public string? OrderCode { get; set; }
    public string Provider { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "USD";
    public string Status { get; set; } = "Pending";
    public string? ProviderReference { get; set; }
    public string? BankCode { get; set; }
    public string? CardLast4 { get; set; }
    public string? FailureReason { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }

    public static PaymentTransactionDto FromEntity(DbPaymentTransaction tx) => new()
    {
        Id = tx.Id,
        TransactionCode = tx.TransactionCode,
        OrderId = tx.OrderId,
        OrderCode = tx.Order?.OrderCode,
        Provider = tx.Provider,
        Amount = tx.Amount,
        Currency = tx.Currency,
        Status = tx.Status,
        ProviderReference = tx.ProviderReference,
        BankCode = tx.BankCode,
        CardLast4 = tx.CardLast4,
        FailureReason = tx.FailureReason,
        CreatedAt = tx.CreatedAt,
        CompletedAt = tx.CompletedAt
    };
}
