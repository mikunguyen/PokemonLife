using System;
using System.Security.Claims;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using AspireApp1.Server.Data;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Services;

public class AuthService
{
    private readonly PasswordHasher<DbUser> _hasher = new();
    private readonly ILogger<AuthService> _logger;

    public AuthService(ILogger<AuthService> logger)
    {
        _logger = logger;
    }

    /// <summary>
    /// Đảm bảo bảng Users tồn tại và seed tài khoản Admin ban đầu từ cấu hình an toàn.
    /// </summary>
    public async Task InitializeSecurityAsync(PokemonDbContext db, IConfiguration config)
    {
        const string createTableSql = @"
            CREATE TABLE IF NOT EXISTS Users (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Username TEXT NOT NULL UNIQUE,
                Email TEXT NOT NULL UNIQUE,
                PasswordHash TEXT NOT NULL,
                Role TEXT NOT NULL DEFAULT 'User',
                CreatedAt TEXT NOT NULL,
                LastLoginAt TEXT
            );
            CREATE INDEX IF NOT EXISTS IX_Users_Username ON Users (Username);
            CREATE INDEX IF NOT EXISTS IX_Users_Email ON Users (Email);
            CREATE INDEX IF NOT EXISTS IX_Users_Role ON Users (Role);
        ";

        await db.Database.ExecuteSqlRawAsync(createTableSql);

        // Đảm bảo các cột DisplayName, Bio, SecurityStamp tồn tại mà không làm hỏng dữ liệu cũ
        var existingCols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using (var cmd = db.Database.GetDbConnection().CreateCommand())
        {
            cmd.CommandText = "PRAGMA table_info(Users);";
            if (cmd.Connection!.State != System.Data.ConnectionState.Open)
                await cmd.Connection.OpenAsync();
            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                existingCols.Add(reader.GetString(1));
            }
        }

        if (!existingCols.Contains("DisplayName"))
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE Users ADD COLUMN DisplayName TEXT;");
        if (!existingCols.Contains("Bio"))
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE Users ADD COLUMN Bio TEXT;");
        if (!existingCols.Contains("SecurityStamp"))
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE Users ADD COLUMN SecurityStamp TEXT;");

        // Đảm bảo tất cả người dùng hiện có có SecurityStamp hợp lệ
        var usersWithoutStamp = await db.Users.Where(u => u.SecurityStamp == null || u.SecurityStamp == "").ToListAsync();
        if (usersWithoutStamp.Count > 0)
        {
            foreach (var u in usersWithoutStamp)
            {
                u.SecurityStamp = Guid.NewGuid().ToString("N");
            }
            await db.SaveChangesAsync();
        }

        // Kiểm tra xem đã có tài khoản Admin nào chưa
        var hasAdmin = await db.Users.AnyAsync(u => u.Role == "Admin");
        if (!hasAdmin)
        {
            var adminUserConfig = config["AdminAccount:Username"]?.Trim() ?? "admin";
            var adminEmailConfig = config["AdminAccount:Email"]?.Trim() ?? "admin@pokemonlife.local";

            // Ưu tiên biến môi trường AdminAccount__InitialPassword
            var envPassword = Environment.GetEnvironmentVariable("AdminAccount__InitialPassword")
                ?? Environment.GetEnvironmentVariable("ADMIN_INITIAL_PASSWORD");

            var initialPassword = !string.IsNullOrWhiteSpace(envPassword)
                ? envPassword.Trim()
                : config["AdminAccount:InitialPassword"]?.Trim();

            if (string.IsNullOrWhiteSpace(initialPassword))
            {
                initialPassword = Guid.NewGuid().ToString("N")[..12] + "!Pk#9";
                _logger.LogWarning("No AdminAccount:InitialPassword or AdminAccount__InitialPassword environment variable was provided. Generated secure one-time initial admin password.");
            }

            var adminUser = new DbUser
            {
                Username = adminUserConfig,
                Email = adminEmailConfig,
                Role = "Admin",
                CreatedAt = DateTime.UtcNow
            };

            adminUser.PasswordHash = _hasher.HashPassword(adminUser, initialPassword);

            await db.Users.AddAsync(adminUser);
            await db.SaveChangesAsync();

            _logger.LogInformation("Initial administrator account '{Username}' ({Email}) has been securely seeded.", adminUser.Username, adminUser.Email);
        }
    }

    /// <summary>
    /// Kiểm tra xác thực thông tin đăng nhập bằng mật khẩu băm.
    /// </summary>
    public async Task<DbUser?> ValidateUserAsync(PokemonDbContext db, string usernameOrEmail, string password)
    {
        if (string.IsNullOrWhiteSpace(usernameOrEmail) || string.IsNullOrWhiteSpace(password))
            return null;

        var clean = usernameOrEmail.Trim().ToLower();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == clean || u.Email.ToLower() == clean);
        if (user == null)
            return null;

        var result = _hasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (result == PasswordVerificationResult.Failed)
            return null;

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = _hasher.HashPassword(user, password);
        }

        user.LastLoginAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        return user;
    }

    /// <summary>
    /// Đăng ký tài khoản người dùng mới (vai trò mặc định: User).
    /// </summary>
    public async Task<(bool Success, string Message, DbUser? User)> RegisterUserAsync(
        PokemonDbContext db,
        string username,
        string email,
        string password)
    {
        var cleanUsername = username?.Trim() ?? "";
        var cleanEmail = email?.Trim().ToLower() ?? "";

        if (cleanUsername.Length < 3 || cleanUsername.Length > 30)
            return (false, "Username must be between 3 and 30 characters.", null);

        if (!Regex.IsMatch(cleanUsername, @"^[a-zA-Z0-9_-]+$"))
            return (false, "Username can only contain alphanumeric characters, underscores, and dashes.", null);

        if (!Regex.IsMatch(cleanEmail, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            return (false, "Invalid email address format.", null);

        if (string.IsNullOrEmpty(password) || password.Length < 6)
            return (false, "Password must be at least 6 characters long.", null);

        if (await db.Users.AnyAsync(u => u.Username.ToLower() == cleanUsername.ToLower()))
            return (false, "Username is already taken.", null);

        if (await db.Users.AnyAsync(u => u.Email.ToLower() == cleanEmail))
            return (false, "Email is already registered.", null);

        var newUser = new DbUser
        {
            Username = cleanUsername,
            Email = cleanEmail,
            Role = "User",
            SecurityStamp = Guid.NewGuid().ToString("N"),
            CreatedAt = DateTime.UtcNow
        };

        newUser.PasswordHash = _hasher.HashPassword(newUser, password);

        await db.Users.AddAsync(newUser);
        await db.SaveChangesAsync();

        return (true, "Registration successful.", newUser);
    }

    /// <summary>
    /// Tạo ClaimsPrincipal phục vụ thiết lập Cookie đăng nhập.
    /// </summary>
    public ClaimsPrincipal CreateClaimsPrincipal(DbUser user)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Username),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Role, user.Role),
            new("SecurityStamp", user.SecurityStamp ?? "")
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        return new ClaimsPrincipal(identity);
    }

    /// <summary>
    /// Lấy thông tin hồ sơ của người dùng theo ID.
    /// </summary>
    public async Task<UserProfileDto?> GetProfileAsync(PokemonDbContext db, int userId)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return null;

        return new UserProfileDto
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
    }

    /// <summary>
    /// Cập nhật thông tin hồ sơ của người dùng (DisplayName, Bio, Email).
    /// Tuyệt đối không cho phép thay đổi Role hoặc Username.
    /// </summary>
    public async Task<(bool Success, string Message, UserProfileDto? Profile)> UpdateProfileAsync(
        PokemonDbContext db,
        int userId,
        string? displayName,
        string? bio,
        string? email)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            return (false, "User account not found.", null);

        // Kiểm tra và cập nhật Email nếu có
        if (!string.IsNullOrWhiteSpace(email))
        {
            var cleanEmail = email.Trim().ToLowerInvariant();
            if (!Regex.IsMatch(cleanEmail, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            {
                return (false, "Invalid email address format.", null);
            }

            // Kiểm tra trùng email với tài khoản khác
            var emailExists = await db.Users.AnyAsync(u => u.Id != userId && u.Email.ToLower() == cleanEmail);
            if (emailExists)
            {
                return (false, "This email address is already in use by another account.", null);
            }

            user.Email = cleanEmail;
        }

        // Cập nhật DisplayName (tối đa 100 ký tự)
        if (displayName != null)
        {
            var cleanName = displayName.Trim();
            if (cleanName.Length > 100)
            {
                return (false, "Display name must not exceed 100 characters.", null);
            }
            user.DisplayName = string.IsNullOrEmpty(cleanName) ? null : cleanName;
        }

        // Cập nhật Bio (tối đa 500 ký tự)
        if (bio != null)
        {
            var cleanBio = bio.Trim();
            if (cleanBio.Length > 500)
            {
                return (false, "Bio must not exceed 500 characters.", null);
            }
            user.Bio = string.IsNullOrEmpty(cleanBio) ? null : cleanBio;
        }

        await db.SaveChangesAsync();

        var profileDto = new UserProfileDto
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

        return (true, "Profile updated successfully.", profileDto);
    }

    /// <summary>
    /// Đổi mật khẩu tài khoản người dùng: kiểm tra mật khẩu hiện tại, chính sách bảo mật,
    /// băm mật khẩu mới bằng PasswordHasher, cập nhật SecurityStamp để vô hiệu hóa phiên cũ.
    /// </summary>
    public async Task<(bool Success, string Message, DbUser? User)> ChangePasswordAsync(
        PokemonDbContext db,
        int userId,
        string currentPassword,
        string newPassword,
        string confirmPassword)
    {
        if (string.IsNullOrWhiteSpace(currentPassword))
            return (false, "Current password is required.", null);

        if (string.IsNullOrWhiteSpace(newPassword))
            return (false, "New password is required.", null);

        if (newPassword != confirmPassword)
            return (false, "New password and confirmation do not match.", null);

        if (currentPassword == newPassword)
            return (false, "New password must be different from current password.", null);

        // Chính sách bảo mật mật khẩu:
        // Tối thiểu 8 ký tự, ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số, 1 ký tự đặc biệt
        if (newPassword.Length < 8)
            return (false, "New password must be at least 8 characters long.", null);

        if (!Regex.IsMatch(newPassword, @"[A-Z]"))
            return (false, "New password must contain at least one uppercase letter (A-Z).", null);

        if (!Regex.IsMatch(newPassword, @"[a-z]"))
            return (false, "New password must contain at least one lowercase letter (a-z).", null);

        if (!Regex.IsMatch(newPassword, @"[0-9]"))
            return (false, "New password must contain at least one number (0-9).", null);

        if (!Regex.IsMatch(newPassword, @"[!@#$%^&*()_+=\[{\]};:<>|./?,-]"))
            return (false, "New password must contain at least one special character (!@#$%^&*...).", null);

        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null)
            return (false, "User account not found.", null);

        // Xác minh mật khẩu hiện tại
        var verifyResult = _hasher.VerifyHashedPassword(user, user.PasswordHash, currentPassword);
        if (verifyResult == PasswordVerificationResult.Failed)
        {
            return (false, "Current password is incorrect.", null);
        }

        // Băm mật khẩu mới và cập nhật SecurityStamp
        user.PasswordHash = _hasher.HashPassword(user, newPassword);
        user.SecurityStamp = Guid.NewGuid().ToString("N");

        await db.SaveChangesAsync();

        _logger.LogInformation("Password successfully updated for user '{Username}' (ID: {UserId}). SecurityStamp renewed.", user.Username, user.Id);

        return (true, "Password changed successfully.", user);
    }
}
