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

public static class AuthEndpoints
{
    public static RouteGroupBuilder MapAuthApi(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("api/auth")
                          .WithTags("Authentication");

        // 1. POST /api/auth/login
        group.MapPost("login", async (
            HttpContext httpContext,
            [FromServices] PokemonDbContext db,
            [FromServices] AuthService authService,
            [FromBody] LoginRequest req) =>
        {
            var user = await authService.ValidateUserAsync(db, req.UsernameOrEmail, req.Password);
            if (user == null)
            {
                return Results.Json(
                    new { message = "Invalid username/email or password." },
                    statusCode: StatusCodes.Status401Unauthorized
                );
            }

            var principal = authService.CreateClaimsPrincipal(user);
            var authProperties = new AuthenticationProperties
            {
                IsPersistent = req.RememberMe,
                ExpiresUtc = req.RememberMe 
                    ? DateTimeOffset.UtcNow.AddDays(14) 
                    : DateTimeOffset.UtcNow.AddHours(12)
            };

            await httpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                principal,
                authProperties
            );

            var loginSeller = await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == user.Id);

            return Results.Ok(new
            {
                message = $"Welcome back, {user.Username}!",
                user = new AuthUserDto
                {
                    Id = user.Id,
                    Username = user.Username,
                    Email = user.Email,
                    Role = user.Role,
                    IsAuthenticated = true,
                    LastLoginAt = user.LastLoginAt,
                    IsApprovedSeller = loginSeller != null && loginSeller.Status == "Approved",
                    SellerStatus = loginSeller?.Status,
                    SellerSlug = loginSeller?.Slug
                }
            });
        })
        .WithName("Login")
        .WithSummary("Đăng nhập bằng tài khoản và thiết lập cookie HttpOnly an toàn");

        // 2. POST /api/auth/logout
        group.MapPost("logout", async (HttpContext httpContext) =>
        {
            await httpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Ok(new { message = "Logged out successfully." });
        })
        .WithName("Logout")
        .WithSummary("Đăng xuất và hủy bỏ cookie xác thực");

        // 3. GET /api/auth/me
        group.MapGet("me", async (HttpContext httpContext, [FromServices] PokemonDbContext db) =>
        {
            if (httpContext.User.Identity?.IsAuthenticated != true)
            {
                return Results.Ok(new AuthStatusResponse
                {
                    IsAuthenticated = false,
                    User = null
                });
            }

            var userIdClaim = httpContext.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            DbUser? dbUser = null;
            if (int.TryParse(userIdClaim, out var userId))
            {
                dbUser = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
            }

            var username = dbUser?.Username ?? httpContext.User.Identity.Name ?? "Unknown";
            var email = dbUser?.Email ?? httpContext.User.FindFirst(ClaimTypes.Email)?.Value ?? "";
            var role = dbUser?.Role ?? httpContext.User.FindFirst(ClaimTypes.Role)?.Value ?? "User";
            var seller = dbUser != null
                ? await db.Sellers.AsNoTracking().FirstOrDefaultAsync(s => s.UserId == dbUser.Id)
                : null;

            return Results.Ok(new AuthStatusResponse
            {
                IsAuthenticated = true,
                User = new AuthUserDto
                {
                    Id = dbUser?.Id ?? 0,
                    Username = username,
                    Email = email,
                    Role = role,
                    IsAuthenticated = true,
                    LastLoginAt = dbUser?.LastLoginAt,
                    IsApprovedSeller = seller != null && seller.Status == "Approved",
                    SellerStatus = seller?.Status,
                    SellerSlug = seller?.Slug
                }
            });
        })
        .WithName("GetCurrentUser")
        .WithSummary("Lấy thông tin tài khoản đang đăng nhập từ Cookie phiên");

        // 4. POST /api/auth/register
        group.MapPost("register", async (
            [FromServices] PokemonDbContext db,
            [FromServices] AuthService authService,
            [FromBody] RegisterRequest req) =>
        {
            var (success, message, newUser) = await authService.RegisterUserAsync(db, req.Username, req.Email, req.Password);
            if (!success || newUser == null)
            {
                return Results.BadRequest(new { message });
            }

            return Results.Created("/api/auth/me", new
            {
                message = "Account registered successfully. You can now log in.",
                user = new AuthUserDto
                {
                    Id = newUser.Id,
                    Username = newUser.Username,
                    Email = newUser.Email,
                    Role = newUser.Role,
                    IsAuthenticated = true,
                    LastLoginAt = newUser.LastLoginAt
                }
            });
        })
        .WithName("Register")
        .WithSummary("Đăng ký tài khoản người dùng thông thường");

        return group;
    }
}
