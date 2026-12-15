using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

/// <summary>
/// Entity lưu trữ sản phẩm trong giỏ hàng của người dùng.
/// </summary>
[Table("CartItems")]
public class DbCartItem
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required]
    public int ProductId { get; set; }

    [Required]
    public int Quantity { get; set; } = 1;

    [MaxLength(50)]
    public string? SelectedSize { get; set; }

    [Required]
    [MaxLength(120)]
    public string SizeKey { get; set; } = string.Empty;

    // Optional physical Custom Printed Card linkage
    public int? CustomCardId { get; set; }

    [MaxLength(80)]
    public string? CustomFinish { get; set; }

    public string? CustomDesignSnapshotJson { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties
    [ForeignKey(nameof(UserId))]
    public DbUser? User { get; set; }

    [ForeignKey(nameof(ProductId))]
    public DbProduct? Product { get; set; }

    [ForeignKey(nameof(CustomCardId))]
    public DbCustomCard? CustomCard { get; set; }
}
