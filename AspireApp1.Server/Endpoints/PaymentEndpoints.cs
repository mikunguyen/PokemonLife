using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace AspireApp1.Server.Endpoints;

public static class PaymentEndpoints
{
    public static readonly string[] SupportedProviders = ["VNPAY", "MOMO", "STRIPE"];
    public static readonly string[] SupportedCheckoutMethods = ["COD", "VNPAY", "MOMO", "STRIPE"];

    public static string? NormalizePaymentMethod(string? raw)
    {
        var clean = raw?.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(clean)) return "COD";
        return SupportedCheckoutMethods.Contains(clean) ? clean : null;
    }

    public static string GenerateTransactionCode(string provider, DateTime nowUtc)
    {
        var prefix = provider switch
        {
            "VNPAY" => "VNP",
            "MOMO" => "MOMO",
            "STRIPE" => "STR",
            _ => "PAY"
        };
        return $"PAY-{prefix}-{nowUtc:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
    }

    public static IEndpointRouteBuilder MapPaymentApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/payments")
                          .WithTags("Payment Gateway Sandbox");

        // 1. GET /api/payments/methods
        group.MapGet("methods", () =>
        {
            var methods = new List<PaymentMethodInfoDto>
            {
                new()
                {
                    Code = "COD",
                    Name = "Cash on Delivery (COD)",
                    Description = "Pay with cash upon physical delivery.",
                    IsOnline = false,
                    IsSandbox = false,
                    Badge = "Standard"
                },
                new()
                {
                    Code = "VNPAY",
                    Name = "VNPay QR / ATM Sandbox",
                    Description = "Simulated VNPay gateway supporting QR & domestic bank cards (NCB test card).",
                    IsOnline = true,
                    IsSandbox = true,
                    Badge = "Sandbox"
                },
                new()
                {
                    Code = "MOMO",
                    Name = "MoMo E-Wallet Sandbox",
                    Description = "Simulated MoMo QR / E-Wallet instant confirmation.",
                    IsOnline = true,
                    IsSandbox = true,
                    Badge = "Sandbox"
                },
                new()
                {
                    Code = "STRIPE",
                    Name = "Stripe Card Sandbox",
                    Description = "Simulated international Visa/Mastercard checkout (test card 4242).",
                    IsOnline = true,
                    IsSandbox = true,
                    Badge = "Sandbox"
                }
            };
            return Results.Ok(methods);
        })
        .AllowAnonymous()
        .WithName("GetPaymentMethods");

        // 2. POST /api/payments/orders/{orderId}/session - Create or reuse pending online payment session
        group.MapPost("orders/{orderId:int}/session", async (
            int orderId,
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromBody] CreatePaymentSessionRequest? req) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var order = await db.Orders
                .Include(o => o.PaymentTransactions)
                .FirstOrDefaultAsync(o => o.Id == orderId);

            if (order == null)
            {
                return Results.NotFound(new { message = $"Order #{orderId} not found." });
            }

            if (order.UserId != userId.Value && !ctx.User.IsInRole("Admin"))
            {
                return Results.Json(new { message = "Forbidden: You do not own this order." }, statusCode: StatusCodes.Status403Forbidden);
            }

            if (string.Equals(order.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Cancelled orders cannot be paid." });
            }

            if (string.Equals(order.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(order.PaymentStatus, "Refunded", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = $"Order #{order.OrderCode} already has PaymentStatus '{order.PaymentStatus}'." });
            }

            var requestedProvider = string.IsNullOrWhiteSpace(req?.Provider)
                ? (SupportedProviders.Contains(order.PaymentMethod) ? order.PaymentMethod : "VNPAY")
                : req.Provider.Trim().ToUpperInvariant();

            if (!SupportedProviders.Contains(requestedProvider))
            {
                return Results.BadRequest(new { message = "Provider must be VNPAY, MOMO, or STRIPE." });
            }

            var existingPending = order.PaymentTransactions
                .OrderByDescending(t => t.CreatedAt)
                .FirstOrDefault(t => t.Status == "Pending" && t.Provider == requestedProvider);

            if (existingPending != null)
            {
                existingPending.Order = order;
                return Results.Ok(PaymentTransactionDto.FromEntity(existingPending));
            }

            var now = DateTime.UtcNow;
            if (!string.Equals(order.PaymentMethod, requestedProvider, StringComparison.OrdinalIgnoreCase))
            {
                order.PaymentMethod = requestedProvider;
                order.UpdatedAt = now;
            }

            var tx = new DbPaymentTransaction
            {
                TransactionCode = GenerateTransactionCode(requestedProvider, now),
                OrderId = order.Id,
                UserId = order.UserId,
                Provider = requestedProvider,
                Amount = order.TotalAmount,
                Currency = order.Currency,
                Status = "Pending",
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.PaymentTransactions.AddAsync(tx);
            await db.SaveChangesAsync();
            tx.Order = order;

            return Results.Created($"/api/payments/sessions/{tx.TransactionCode}", PaymentTransactionDto.FromEntity(tx));
        })
        .RequireAuthorization()
        .WithName("CreateOrGetOrderPaymentSession");

        // 3. GET /api/payments/sessions/{transactionCode}
        group.MapGet("sessions/{transactionCode}", async (
            string transactionCode,
            HttpContext ctx,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var cleanCode = transactionCode.Trim().ToUpperInvariant();
            var tx = await db.PaymentTransactions
                .AsNoTracking()
                .Include(t => t.Order)
                .FirstOrDefaultAsync(t => t.TransactionCode == cleanCode);

            if (tx == null)
            {
                return Results.NotFound(new { message = $"Payment session '{cleanCode}' not found." });
            }

            if (tx.UserId != userId.Value && !ctx.User.IsInRole("Admin"))
            {
                return Results.Json(new { message = "Forbidden: You do not own this payment session." }, statusCode: StatusCodes.Status403Forbidden);
            }

            return Results.Ok(PaymentTransactionDto.FromEntity(tx));
        })
        .RequireAuthorization()
        .WithName("GetPaymentSession");

        // 4. POST /api/payments/sandbox/complete - Authenticated customer simulates gateway approval/failure
        group.MapPost("sandbox/complete", async (
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromBody] SandboxCompletePaymentRequest req) =>
        {
            var userId = GetCurrentUserId(ctx);
            if (userId == null) return Results.Unauthorized();

            var cleanCode = req.TransactionCode?.Trim().ToUpperInvariant();
            var outcome = req.Outcome?.Trim();
            if (string.IsNullOrWhiteSpace(cleanCode) ||
                outcome is not ("Succeeded" or "Failed" or "Cancelled"))
            {
                return Results.BadRequest(new { message = "Valid TransactionCode and Outcome ('Succeeded', 'Failed', or 'Cancelled') are required." });
            }

            return await FinalizeTransactionOutcomeAsync(
                db,
                cleanCode,
                outcome,
                actorUserId: userId.Value,
                isAdmin: ctx.User.IsInRole("Admin"),
                requireOwnership: true,
                bankCode: req.BankCode,
                cardLast4: req.CardLast4,
                failureReason: req.FailureReason,
                providerRefOverride: null);
        })
        .RequireAuthorization()
        .WithName("CompleteSandboxPayment");

        // 5. POST /api/payments/sandbox/webhook - HMAC-SHA256 verified gateway callback simulation
        group.MapPost("sandbox/webhook", async (
            HttpContext ctx,
            [FromServices] PokemonDbContext db,
            [FromServices] IConfiguration config,
            [FromBody] SandboxWebhookRequest req) =>
        {
            var secret = config["Payments:SandboxWebhookSecret"];
            if (string.IsNullOrWhiteSpace(secret))
            {
                return Results.Problem(statusCode: 500, detail: "Sandbox webhook secret is not configured.");
            }

            if (!ctx.Request.Headers.TryGetValue("X-Sandbox-Signature", out var sigHeader) ||
                string.IsNullOrWhiteSpace(sigHeader))
            {
                return Results.Json(new { message = "Missing X-Sandbox-Signature header." }, statusCode: StatusCodes.Status401Unauthorized);
            }

            var cleanCode = req.TransactionCode?.Trim().ToUpperInvariant() ?? string.Empty;
            var outcome = req.Outcome?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(cleanCode) ||
                outcome is not ("Succeeded" or "Failed" or "Cancelled"))
            {
                return Results.BadRequest(new { message = "Invalid webhook payload." });
            }

            var canonicalPayload = $"{cleanCode}|{outcome}|{req.Amount:0.00}";
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
            var expectedBytes = hmac.ComputeHash(Encoding.UTF8.GetBytes(canonicalPayload));
            var expectedHex = Convert.ToHexString(expectedBytes).ToLowerInvariant();
            var receivedHex = sigHeader.ToString().Trim().ToLowerInvariant();

            if (receivedHex.Length != expectedHex.Length ||
                !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expectedHex), Encoding.UTF8.GetBytes(receivedHex)))
            {
                return Results.Json(new { message = "Invalid webhook signature." }, statusCode: StatusCodes.Status401Unauthorized);
            }

            return await FinalizeTransactionOutcomeAsync(
                db,
                cleanCode,
                outcome,
                actorUserId: null,
                isAdmin: true,
                requireOwnership: false,
                bankCode: null,
                cardLast4: null,
                failureReason: req.FailureReason,
                providerRefOverride: req.ProviderReference,
                expectedAmount: req.Amount);
        })
        .AllowAnonymous()
        .WithName("SandboxPaymentWebhook");

        return routes;
    }

    private static async Task<IResult> FinalizeTransactionOutcomeAsync(
        PokemonDbContext db,
        string transactionCode,
        string outcome,
        int? actorUserId,
        bool isAdmin,
        bool requireOwnership,
        string? bankCode,
        string? cardLast4,
        string? failureReason,
        string? providerRefOverride,
        decimal? expectedAmount = null)
    {
        await using var dbTx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        try
        {
            var tx = await db.PaymentTransactions
                .Include(t => t.Order)
                    .ThenInclude(o => o!.SellerOrders)
                .FirstOrDefaultAsync(t => t.TransactionCode == transactionCode);

            if (tx == null || tx.Order == null)
            {
                await dbTx.RollbackAsync();
                return Results.NotFound(new { message = $"Payment session '{transactionCode}' not found." });
            }

            if (requireOwnership && (!actorUserId.HasValue || (tx.UserId != actorUserId.Value && !isAdmin)))
            {
                await dbTx.RollbackAsync();
                return Results.Json(new { message = "Forbidden: You do not own this payment transaction." }, statusCode: StatusCodes.Status403Forbidden);
            }

            if (expectedAmount.HasValue && Math.Abs(expectedAmount.Value - tx.Amount) > 0.01m)
            {
                await dbTx.RollbackAsync();
                return Results.BadRequest(new { message = "Webhook amount does not match transaction amount." });
            }

            if (string.Equals(tx.Order.OrderStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
            {
                await dbTx.RollbackAsync();
                return Results.BadRequest(new { message = "Order was cancelled before payment could be finalized." });
            }

            if (string.Equals(tx.Status, "Succeeded", StringComparison.OrdinalIgnoreCase))
            {
                await dbTx.RollbackAsync();
                return Results.Ok(new
                {
                    message = "Payment already completed.",
                    transaction = PaymentTransactionDto.FromEntity(tx),
                    orderPaymentStatus = tx.Order.PaymentStatus
                });
            }

            if (!string.Equals(tx.Status, "Pending", StringComparison.OrdinalIgnoreCase))
            {
                await dbTx.RollbackAsync();
                return Results.BadRequest(new { message = $"Payment session is already '{tx.Status}'. Start a new payment session to retry." });
            }

            var now = DateTime.UtcNow;
            tx.BankCode = string.IsNullOrWhiteSpace(bankCode) ? tx.BankCode : bankCode.Trim().ToUpperInvariant();
            tx.CardLast4 = string.IsNullOrWhiteSpace(cardLast4) ? tx.CardLast4 : cardLast4.Trim();
            tx.UpdatedAt = now;

            if (outcome == "Succeeded")
            {
                if (string.Equals(tx.Order.PaymentStatus, "Paid", StringComparison.OrdinalIgnoreCase))
                {
                    await dbTx.RollbackAsync();
                    return Results.BadRequest(new { message = "Order has already been paid by another transaction." });
                }

                tx.Status = "Succeeded";
                tx.CompletedAt = now;
                tx.FailureReason = null;
                tx.ProviderReference = !string.IsNullOrWhiteSpace(providerRefOverride)
                    ? providerRefOverride.Trim()
                    : tx.Provider switch
                    {
                        "VNPAY" => $"VNP-{now:HHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                        "MOMO" => $"MOMO-{now:HHmmss}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                        "STRIPE" => $"pi_sandbox_{Guid.NewGuid().ToString("N")[..12]}",
                        _ => $"SBX-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}"
                    };

                tx.Order.PaymentMethod = tx.Provider;
                tx.Order.PaymentStatus = "Paid";
                tx.Order.PaidAt = now;
                tx.Order.UpdatedAt = now;

                foreach (var so in tx.Order.SellerOrders.Where(s => s.OrderStatus != "Cancelled"))
                {
                    so.PaymentStatus = "Paid";
                    so.PaidAt = now;
                    so.UpdatedAt = now;
                }
            }
            else
            {
                tx.Status = outcome; // Failed | Cancelled
                tx.CompletedAt = now;
                tx.FailureReason = string.IsNullOrWhiteSpace(failureReason)
                    ? (outcome == "Cancelled" ? "Customer cancelled payment in sandbox gateway." : "Simulated payment authorization declined.")
                    : failureReason.Trim();
            }

            await db.SaveChangesAsync();
            await dbTx.CommitAsync();

            return Results.Ok(new
            {
                message = outcome == "Succeeded"
                    ? $"Sandbox payment via {tx.Provider} succeeded for order #{tx.Order.OrderCode}."
                    : $"Sandbox payment {outcome.ToLowerInvariant()}: {tx.FailureReason}",
                transaction = PaymentTransactionDto.FromEntity(tx),
                orderPaymentStatus = tx.Order.PaymentStatus
            });
        }
        catch
        {
            await dbTx.RollbackAsync();
            throw;
        }
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
