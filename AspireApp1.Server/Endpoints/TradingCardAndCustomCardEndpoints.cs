using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Claims;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace AspireApp1.Server.Endpoints;

public static class TradingCardAndCustomCardEndpoints
{
    private const long MaxUploadBytes = 5 * 1024 * 1024; // 5 MB
    private static readonly Regex SafeMediaFileRegex = new(@"^[a-zA-Z0-9_-]+\.(png|jpg|webp)$", RegexOptions.Compiled);
    private static readonly HashSet<string> ValidTemplates = CustomCardPricingService.Templates
        .Select(t => t.Id)
        .ToHashSet(StringComparer.OrdinalIgnoreCase);

    public static IEndpointRouteBuilder MapTradingCardAndCustomCardApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/custom-cards")
                          .WithTags("Trading Cards & Custom Card Creator");

        // 1. GET /api/custom-cards/options - Templates, finishes, sizes, and print base product
        group.MapGet("options", async ([FromServices] PokemonDbContext db) =>
        {
            var printProduct = await db.Products
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.Slug == CustomCardPricingService.CustomPrintedProductSlug && p.ApprovalStatus == "Approved");

            return Results.Ok(new
            {
                templates = CustomCardPricingService.Templates,
                printSizes = CustomCardPricingService.SizeOptions,
                printFinishes = CustomCardPricingService.FinishOptions,
                customPrintedProduct = printProduct != null ? ProductResponseDto.FromEntity(printProduct) : null
            });
        })
        .AllowAnonymous()
        .WithName("GetCustomCardOptions");

        // 2. POST /api/custom-cards/upload-image - Safe server-validated image upload
        group.MapPost("upload-image", async (
            HttpContext httpContext,
            IWebHostEnvironment env,
            IConfiguration config) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            if (!httpContext.Request.HasFormContentType)
            {
                return Results.BadRequest(new { message = "Multipart form-data upload is required." });
            }

            var form = await httpContext.Request.ReadFormAsync();
            var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
            if (file == null || file.Length == 0)
            {
                return Results.BadRequest(new { message = "Please select a valid image file (PNG, JPG, or WEBP)." });
            }

            if (file.Length > MaxUploadBytes)
            {
                return Results.BadRequest(new { message = "Image exceeds maximum allowed size of 5 MB." });
            }

            byte[] bytes;
            using (var ms = new MemoryStream())
            {
                await file.CopyToAsync(ms);
                bytes = ms.ToArray();
            }

            var detected = DetectImageFormat(bytes);
            if (detected == null)
            {
                return Results.BadRequest(new { message = "Unsupported or invalid image file. Only genuine PNG, JPG, and WEBP images are permitted." });
            }

            var configuredRoot = config["Storage:RootPath"];
            var storageRoot = string.IsNullOrWhiteSpace(configuredRoot)
                ? Path.Combine(env.ContentRootPath, "Storage")
                : configuredRoot;
            var storageDir = Path.Combine(storageRoot, "CustomCards");
            Directory.CreateDirectory(storageDir);

            var safeFileName = $"card-{userId.Value}-{Guid.NewGuid():N}{detected.Value.Extension}";
            var fullPath = Path.Combine(storageDir, safeFileName);
            await File.WriteAllBytesAsync(fullPath, bytes);

            return Results.Ok(new
            {
                uploadedImageUrl = $"/api/custom-cards/media/{safeFileName}",
                fileName = safeFileName,
                contentType = detected.Value.MimeType,
                sizeBytes = bytes.Length
            });
        })
        .RequireAuthorization()
        .DisableAntiforgery()
        .WithName("UploadCustomCardImage");

        // 3. GET /api/custom-cards/media/{fileName} - Serve validated uploaded card artwork
        group.MapGet("media/{fileName}", (string fileName, IWebHostEnvironment env, IConfiguration config) =>
        {
            if (string.IsNullOrWhiteSpace(fileName) || !SafeMediaFileRegex.IsMatch(fileName))
            {
                return Results.BadRequest(new { message = "Invalid media file identifier." });
            }

            var cleanName = Path.GetFileName(fileName);
            var configuredRoot = config["Storage:RootPath"];
            var storageRoot = string.IsNullOrWhiteSpace(configuredRoot)
                ? Path.Combine(env.ContentRootPath, "Storage")
                : configuredRoot;
            var storageDir = Path.GetFullPath(Path.Combine(storageRoot, "CustomCards"));
            var fullPath = Path.GetFullPath(Path.Combine(storageDir, cleanName));

            if (!fullPath.StartsWith(storageDir, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
            {
                return Results.NotFound(new { message = "Media file not found." });
            }

            var ext = Path.GetExtension(cleanName).ToLowerInvariant();
            var contentType = ext switch
            {
                ".png" => "image/png",
                ".jpg" => "image/jpeg",
                ".webp" => "image/webp",
                _ => "application/octet-stream"
            };

            return Results.File(fullPath, contentType);
        })
        .AllowAnonymous()
        .WithName("GetCustomCardMedia");

        // 4. GET /api/custom-cards/my - List current authenticated user's custom cards
        group.MapGet("my", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var cards = await db.CustomCards
                .AsNoTracking()
                .Where(c => c.UserId == userId.Value)
                .OrderByDescending(c => c.UpdatedAt)
                .ToListAsync();

            return Results.Ok(cards.Select(c => CustomCardResponseDto.FromEntity(c)).ToList());
        })
        .RequireAuthorization()
        .WithName("GetMyCustomCards");

        // 5. GET /api/custom-cards/{id} - Get single owned custom card (owner-only isolation)
        group.MapGet("{id:int}", async (
            int id,
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var card = await db.CustomCards
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == id);

            if (card == null)
            {
                return Results.NotFound(new { message = $"Custom card #{id} not found." });
            }

            if (card.UserId != userId.Value)
            {
                return Results.Json(new { message = "Forbidden: You do not own this custom card design." }, statusCode: StatusCodes.Status403Forbidden);
            }

            return Results.Ok(CustomCardResponseDto.FromEntity(card));
        })
        .RequireAuthorization()
        .WithName("GetMyCustomCardById");

        // 6. POST /api/custom-cards - Save a new custom card design
        group.MapPost("", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] CustomCardUpsertRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var validationError = ValidateCustomCardRequest(req);
            if (validationError != null)
            {
                return Results.BadRequest(new { message = validationError });
            }

            var now = DateTime.UtcNow;
            var card = new DbCustomCard
            {
                UserId = userId.Value,
                CardName = req.CardName.Trim(),
                CreatureName = NormalizeOptional(req.CreatureName),
                TemplateId = req.TemplateId.Trim(),
                CardType = NormalizeOptional(req.CardType) ?? "Fire",
                HP = req.HP,
                Attack = req.Attack,
                Defense = req.Defense,
                Rarity = NormalizeOptional(req.Rarity) ?? "Rare",
                AbilityName = NormalizeOptional(req.AbilityName),
                AbilityDescription = NormalizeOptional(req.AbilityDescription),
                FlavorText = NormalizeOptional(req.FlavorText),
                CardNumber = NormalizeOptional(req.CardNumber),
                CardBackground = NormalizeOptional(req.CardBackground),
                BorderStyle = NormalizeOptional(req.BorderStyle) ?? "gold-foil",
                TextColor = NormalizeOptional(req.TextColor) ?? "#FFFFFF",
                UploadedImageUrl = NormalizeOptional(req.UploadedImageUrl),
                ImageCropX = Math.Clamp(req.ImageCropX ?? 50.0, 0.0, 100.0),
                ImageCropY = Math.Clamp(req.ImageCropY ?? 50.0, 0.0, 100.0),
                ImageZoom = Math.Clamp(req.ImageZoom ?? 1.0, 1.0, 3.0),
                Status = "Active",
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.CustomCards.AddAsync(card);
            await db.SaveChangesAsync();

            return Results.Created($"/api/custom-cards/{card.Id}", CustomCardResponseDto.FromEntity(card));
        })
        .RequireAuthorization()
        .WithName("CreateCustomCard");

        // 7. PUT /api/custom-cards/{id} - Update owned custom card design
        group.MapPut("{id:int}", async (
            int id,
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] CustomCardUpsertRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var card = await db.CustomCards.FirstOrDefaultAsync(c => c.Id == id);
            if (card == null)
            {
                return Results.NotFound(new { message = $"Custom card #{id} not found." });
            }

            if (card.UserId != userId.Value)
            {
                return Results.Json(new { message = "Forbidden: You cannot modify another user's custom card design." }, statusCode: StatusCodes.Status403Forbidden);
            }

            if (string.Equals(card.Status, "Disabled", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "This design has been disabled by an administrator and cannot be edited." });
            }

            var validationError = ValidateCustomCardRequest(req);
            if (validationError != null)
            {
                return Results.BadRequest(new { message = validationError });
            }

            card.CardName = req.CardName.Trim();
            card.CreatureName = NormalizeOptional(req.CreatureName);
            card.TemplateId = req.TemplateId.Trim();
            card.CardType = NormalizeOptional(req.CardType) ?? "Fire";
            card.HP = req.HP;
            card.Attack = req.Attack;
            card.Defense = req.Defense;
            card.Rarity = NormalizeOptional(req.Rarity) ?? "Rare";
            card.AbilityName = NormalizeOptional(req.AbilityName);
            card.AbilityDescription = NormalizeOptional(req.AbilityDescription);
            card.FlavorText = NormalizeOptional(req.FlavorText);
            card.CardNumber = NormalizeOptional(req.CardNumber);
            card.CardBackground = NormalizeOptional(req.CardBackground);
            card.BorderStyle = NormalizeOptional(req.BorderStyle) ?? "gold-foil";
            card.TextColor = NormalizeOptional(req.TextColor) ?? "#FFFFFF";
            card.UploadedImageUrl = NormalizeOptional(req.UploadedImageUrl);
            card.ImageCropX = Math.Clamp(req.ImageCropX ?? card.ImageCropX, 0.0, 100.0);
            card.ImageCropY = Math.Clamp(req.ImageCropY ?? card.ImageCropY, 0.0, 100.0);
            card.ImageZoom = Math.Clamp(req.ImageZoom ?? card.ImageZoom, 1.0, 3.0);
            card.UpdatedAt = DateTime.UtcNow;

            await db.SaveChangesAsync();
            return Results.Ok(CustomCardResponseDto.FromEntity(card));
        })
        .RequireAuthorization()
        .WithName("UpdateCustomCard");

        // 8. POST /api/custom-cards/{id}/duplicate - Duplicate owned design
        group.MapPost("{id:int}/duplicate", async (
            int id,
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var source = await db.CustomCards.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id);
            if (source == null)
            {
                return Results.NotFound(new { message = $"Custom card #{id} not found." });
            }

            if (source.UserId != userId.Value)
            {
                return Results.Json(new { message = "Forbidden: You cannot duplicate another user's custom card design." }, statusCode: StatusCodes.Status403Forbidden);
            }

            if (string.Equals(source.Status, "Disabled", StringComparison.OrdinalIgnoreCase))
            {
                return Results.BadRequest(new { message = "Disabled designs cannot be duplicated." });
            }

            var now = DateTime.UtcNow;
            var copyName = source.CardName.EndsWith(" (Copy)", StringComparison.OrdinalIgnoreCase)
                ? source.CardName
                : $"{source.CardName} (Copy)";
            if (copyName.Length > 80) copyName = copyName[..80];

            var clone = new DbCustomCard
            {
                UserId = userId.Value,
                CardName = copyName,
                CreatureName = source.CreatureName,
                TemplateId = source.TemplateId,
                CardType = source.CardType,
                HP = source.HP,
                Attack = source.Attack,
                Defense = source.Defense,
                Rarity = source.Rarity,
                AbilityName = source.AbilityName,
                AbilityDescription = source.AbilityDescription,
                FlavorText = source.FlavorText,
                CardNumber = source.CardNumber,
                CardBackground = source.CardBackground,
                BorderStyle = source.BorderStyle,
                TextColor = source.TextColor,
                UploadedImageUrl = source.UploadedImageUrl,
                ImageCropX = source.ImageCropX,
                ImageCropY = source.ImageCropY,
                ImageZoom = source.ImageZoom,
                Status = "Active",
                CreatedAt = now,
                UpdatedAt = now
            };

            await db.CustomCards.AddAsync(clone);
            await db.SaveChangesAsync();

            return Results.Created($"/api/custom-cards/{clone.Id}", CustomCardResponseDto.FromEntity(clone));
        })
        .RequireAuthorization()
        .WithName("DuplicateCustomCard");

        // 9. DELETE /api/custom-cards/{id} - Delete owned custom card
        group.MapDelete("{id:int}", async (
            int id,
            HttpContext httpContext,
            [FromServices] PokemonDbContext db) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            var card = await db.CustomCards.FirstOrDefaultAsync(c => c.Id == id);
            if (card == null)
            {
                return Results.NotFound(new { message = $"Custom card #{id} not found." });
            }

            if (card.UserId != userId.Value)
            {
                return Results.Json(new { message = "Forbidden: You cannot delete another user's custom card design." }, statusCode: StatusCodes.Status403Forbidden);
            }

            db.CustomCards.Remove(card);
            await db.SaveChangesAsync();

            return Results.Ok(new { message = $"Custom card '{card.CardName}' deleted.", id });
        })
        .RequireAuthorization()
        .WithName("DeleteCustomCard");

        // 10. POST /api/custom-cards/{id}/report - Report a custom card design for review
        group.MapPost("{id:int}/report", async (
            int id,
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] ReportCustomCardRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null) return Results.Unauthorized();

            if (string.IsNullOrWhiteSpace(req.Reason) || req.Reason.Trim().Length < 3)
            {
                return Results.BadRequest(new { message = "Report reason is required (min 3 characters)." });
            }

            var card = await db.CustomCards.FirstOrDefaultAsync(c => c.Id == id);
            if (card == null)
            {
                return Results.NotFound(new { message = $"Custom card #{id} not found." });
            }

            var now = DateTime.UtcNow;
            var report = new DbCustomCardReport
            {
                ReportCode = $"CCR-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                CustomCardId = card.Id,
                ReporterUserId = userId.Value,
                Reason = req.Reason.Trim(),
                Details = NormalizeOptional(req.Details),
                Status = "Open",
                CreatedAt = now
            };

            card.ReportCount += 1;
            if (string.Equals(card.Status, "Active", StringComparison.OrdinalIgnoreCase))
            {
                card.Status = "Reported";
            }
            card.UpdatedAt = now;

            await db.CustomCardReports.AddAsync(report);
            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                message = "Custom card reported for administrative review.",
                reportCode = report.ReportCode,
                customCardId = card.Id,
                status = card.Status
            });
        })
        .RequireAuthorization()
        .WithName("ReportCustomCard");

        // =====================================================================
        // ADMIN MODERATION ROUTES (/api/admin/custom-cards)
        // =====================================================================
        var adminGroup = routes.MapGroup("api/admin/custom-cards")
                               .WithTags("Admin Custom Cards")
                               .RequireAuthorization("AdminOnly");

        // 11. GET /api/admin/custom-cards
        adminGroup.MapGet("", async (
            [FromServices] PokemonDbContext db,
            [FromQuery] string? status = null,
            [FromQuery] bool reportedOnly = false,
            [FromQuery] string? search = null) =>
        {
            var query = db.CustomCards
                .AsNoTracking()
                .Include(c => c.User)
                .Include(c => c.Reports)
                    .ThenInclude(r => r.ReporterUser)
                .AsQueryable();

            if (reportedOnly)
            {
                query = query.Where(c => c.Status == "Reported" || c.ReportCount > 0 || c.Reports.Any(r => r.Status == "Open"));
            }

            if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
            {
                var norm = status.Trim().ToLowerInvariant();
                query = query.Where(c => c.Status.ToLower() == norm);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim().ToLowerInvariant();
                query = query.Where(c =>
                    c.CardName.ToLower().Contains(term) ||
                    (c.CreatureName != null && c.CreatureName.ToLower().Contains(term)) ||
                    (c.User != null && c.User.Username.ToLower().Contains(term)));
            }

            var cards = await query
                .OrderByDescending(c => c.Status == "Reported")
                .ThenByDescending(c => c.ReportCount)
                .ThenByDescending(c => c.CreatedAt)
                .ToListAsync();

            var dtos = cards.Select(c => new AdminCustomCardItemDto
            {
                Card = CustomCardResponseDto.FromEntity(c, includeOwnerInfo: true),
                Reports = c.Reports
                    .OrderByDescending(r => r.CreatedAt)
                    .Select(r => new AdminCustomCardReportDto
                    {
                        Id = r.Id,
                        ReportCode = r.ReportCode,
                        ReporterUserId = r.ReporterUserId,
                        ReporterUsername = r.ReporterUser?.Username,
                        Reason = r.Reason,
                        Details = r.Details,
                        Status = r.Status,
                        ResolutionNote = r.ResolutionNote,
                        CreatedAt = r.CreatedAt
                    })
                    .ToList()
            }).ToList();

            return Results.Ok(dtos);
        })
        .WithName("AdminGetCustomCards");

        // 12. POST /api/admin/custom-cards/{id}/moderate
        adminGroup.MapPost("{id:int}/moderate", async (
            int id,
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromBody] ModerateCustomCardRequest req) =>
        {
            var adminId = GetCurrentUserId(httpContext);
            if (adminId == null) return Results.Unauthorized();

            var card = await db.CustomCards
                .Include(c => c.User)
                .Include(c => c.Reports)
                .FirstOrDefaultAsync(c => c.Id == id);

            if (card == null)
            {
                return Results.NotFound(new { message = $"Custom card #{id} not found." });
            }

            var action = req.Action?.Trim() ?? string.Empty;
            var now = DateTime.UtcNow;

            if (string.Equals(action, "Disable", StringComparison.OrdinalIgnoreCase))
            {
                card.Status = "Disabled";
                card.AdminNote = NormalizeOptional(req.AdminNote) ?? "Disabled by Administrator for store policy violation.";
                card.ReviewedByUserId = adminId.Value;
                card.ReviewedAt = now;
                foreach (var rep in card.Reports.Where(r => r.Status == "Open"))
                {
                    rep.Status = "ResolvedDisabled";
                    rep.ResolutionNote = card.AdminNote;
                    rep.ReviewedByUserId = adminId.Value;
                    rep.ReviewedAt = now;
                }
            }
            else if (string.Equals(action, "Enable", StringComparison.OrdinalIgnoreCase) ||
                     string.Equals(action, "DismissReports", StringComparison.OrdinalIgnoreCase))
            {
                card.Status = "Active";
                card.AdminNote = NormalizeOptional(req.AdminNote);
                card.ReviewedByUserId = adminId.Value;
                card.ReviewedAt = now;
                foreach (var rep in card.Reports.Where(r => r.Status == "Open"))
                {
                    rep.Status = "Dismissed";
                    rep.ResolutionNote = NormalizeOptional(req.AdminNote) ?? "Reviewed and cleared by Administrator.";
                    rep.ReviewedByUserId = adminId.Value;
                    rep.ReviewedAt = now;
                }
            }
            else
            {
                return Results.BadRequest(new { message = $"Invalid moderation action '{action}'. Use Disable, Enable, or DismissReports." });
            }

            card.UpdatedAt = now;
            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                message = $"Custom card #{card.Id} status updated to {card.Status}.",
                card = CustomCardResponseDto.FromEntity(card, includeOwnerInfo: true)
            });
        })
        .WithName("AdminModerateCustomCard");

        return routes;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var raw = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(raw, out int uid) ? uid : null;
    }

    private static string? NormalizeOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static string? ValidateCustomCardRequest(CustomCardUpsertRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.CardName) || req.CardName.Trim().Length > 80)
        {
            return "CardName is required and must not exceed 80 characters.";
        }

        if (string.IsNullOrWhiteSpace(req.TemplateId) || !ValidTemplates.Contains(req.TemplateId.Trim()))
        {
            return $"Invalid template '{req.TemplateId}'.";
        }

        if (!string.IsNullOrWhiteSpace(req.UploadedImageUrl))
        {
            var trimmedUrl = req.UploadedImageUrl.Trim();
            if (!trimmedUrl.StartsWith("/api/custom-cards/media/", StringComparison.OrdinalIgnoreCase))
            {
                return "UploadedImageUrl must reference an approved uploaded media file.";
            }

            var mediaName = trimmedUrl["/api/custom-cards/media/".Length..];
            if (!SafeMediaFileRegex.IsMatch(mediaName))
            {
                return "Invalid UploadedImageUrl media filename.";
            }
        }

        return null;
    }

    private static (string Extension, string MimeType)? DetectImageFormat(byte[] bytes)
    {
        if (bytes.Length < 12) return null;

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47 &&
            bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return (".png", "image/png");
        }

        // JPEG: FF D8 FF
        if (bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return (".jpg", "image/jpeg");
        }

        // WEBP: "RIFF" + 4 bytes + "WEBP"
        if (bytes[0] == (byte)'R' && bytes[1] == (byte)'I' && bytes[2] == (byte)'F' && bytes[3] == (byte)'F' &&
            bytes[8] == (byte)'W' && bytes[9] == (byte)'E' && bytes[10] == (byte)'B' && bytes[11] == (byte)'P')
        {
            return (".webp", "image/webp");
        }

        return null;
    }
}
