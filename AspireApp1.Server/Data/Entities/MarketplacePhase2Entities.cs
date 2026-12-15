using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace AspireApp1.Server.Data.Entities;

[Table("ProductModeration")]
public class DbProductModeration
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    public int ProductId { get; set; }

    public int? SellerId { get; set; }

    [Required]
    [MaxLength(40)]
    public string Action { get; set; } = string.Empty; // Draft | Submitted | Resubmitted | Approved | Rejected | Suspended | Reinstated

    [MaxLength(30)]
    public string? PreviousStatus { get; set; }

    [Required]
    [MaxLength(30)]
    public string NewStatus { get; set; } = string.Empty;

    public int? ActorUserId { get; set; }

    [Required]
    [MaxLength(30)]
    public string ActorRole { get; set; } = "Seller"; // Seller | Admin | System

    [MaxLength(1000)]
    public string? Reason { get; set; }

    [MaxLength(1000)]
    public string? Note { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(ProductId))]
    public DbProduct? Product { get; set; }

    [ForeignKey(nameof(SellerId))]
    public DbSeller? Seller { get; set; }

    [ForeignKey(nameof(ActorUserId))]
    public DbUser? ActorUser { get; set; }
}
