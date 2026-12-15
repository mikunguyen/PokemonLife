using System;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;
using AspireApp1.Server.Services;

namespace AspireApp1.Server.Endpoints;

public static class AccountEndpoints
{
    public static RouteGroupBuilder MapAccountApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/account")
                          .WithTags("Account Management")
                          .RequireAuthorization();

        // 1. GET /api/account/profile
        group.MapGet("profile", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] AuthService authService) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null)
            {
                return Results.Unauthorized();
            }

            // Kiểm tra SecurityStamp để đảm bảo phiên không bị thu hồi
            var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId.Value);
            if (user == null)
            {
                return Results.Unauthorized();
            }

            var stampClaim = httpContext.User.FindFirst("SecurityStamp")?.Value;
            if (!string.IsNullOrEmpty(user.SecurityStamp) && !string.IsNullOrEmpty(stampClaim) && user.SecurityStamp != stampClaim)
            {
                await httpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                return Results.Json(new { message = "Session has been invalidated. Please log in again." }, statusCode: StatusCodes.Status401Unauthorized);
            }

            var profile = new UserProfileDto
            {
                Id = user.Id,
                Username = user.Username,
                Email = user.Email,
                DisplayName = user.DisplayName,
                Bio = user.Bio,
                Role = user.Role,
                CreatedAt = user.CreatedAt,
                LastLoginAt = user.LastLoginAt
            };

            return Results.Ok(profile);
        })
        .WithName("GetUserProfile")
        .WithSummary("Lấy thông tin hồ sơ tài khoản đang đăng nhập");

        // 2. PUT /api/account/profile
        group.MapPut("profile", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] AuthService authService,
            [FromBody] UpdateProfileRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null)
            {
                return Results.Unauthorized();
            }

            var (success, message, profile) = await authService.UpdateProfileAsync(
                db,
                userId.Value,
                req.DisplayName,
                req.Bio,
                req.Email
            );

            if (!success || profile == null)
            {
                return Results.BadRequest(new { message });
            }

            return Results.Ok(profile);
        })
        .WithName("UpdateUserProfile")
        .WithSummary("Cập nhật thông tin hồ sơ cá nhân (DisplayName, Bio, Email)");

        // 3. POST /api/account/change-password
        group.MapPost("change-password", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] AuthService authService,
            [FromBody] ChangePasswordRequest req) =>
        {
            var userId = GetCurrentUserId(httpContext);
            if (userId == null)
            {
                return Results.Unauthorized();
            }

            var (success, message, updatedUser) = await authService.ChangePasswordAsync(
                db,
                userId.Value,
                req.CurrentPassword,
                req.NewPassword,
                req.ConfirmPassword
            );

            if (!success || updatedUser == null)
            {
                return Results.BadRequest(new { message });
            }

            // Cập nhật lại Cookie cho phiên hiện tại với SecurityStamp mới
            var principal = authService.CreateClaimsPrincipal(updatedUser);
            var authProperties = new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddDays(14)
            };

            await httpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                principal,
                authProperties
            );

            return Results.Ok(new { message = "Password has been successfully updated. All other active sessions have been invalidated." });
        })
        .WithName("ChangeUserPassword")
        .WithSummary("Đổi mật khẩu tài khoản và làm mới SecurityStamp bảo vệ");

        return group;
    }

    private static int? GetCurrentUserId(HttpContext context)
    {
        var idClaim = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        return int.TryParse(idClaim, out var id) ? id : null;
    }
}
