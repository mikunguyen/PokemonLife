using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Entity lưu trữ tài khoản người dùng và vai trò (Admin / User).
/// </summary>
[Table("Users")]
public class DbUser
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Username { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    [Required]
    [MaxLength(500)]
    public string PasswordHash { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string Role { get; set; } = "User"; // "Admin" hoặc "User"

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? LastLoginAt { get; set; }

    [MaxLength(100)]
    public string? DisplayName { get; set; }

    [MaxLength(500)]
    public string? Bio { get; set; }

    [MaxLength(100)]
    public string? SecurityStamp { get; set; }

    // Marketplace Seller onboarding & deterministic verification flags
    public bool EmailVerified { get; set; } = false;

    public DateTime? EmailVerifiedAt { get; set; }

    [MaxLength(30)]
    public string? PhoneNumber { get; set; }

    public bool PhoneVerified { get; set; } = false;

    public DateTime? PhoneVerifiedAt { get; set; }
}
