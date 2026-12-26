using Microsoft.EntityFrameworkCore;
using AspireApp1.Server.Data.Entities;

namespace AspireApp1.Server.Data;

public class PokemonDbContext : DbContext
{
    public PokemonDbContext(DbContextOptions<PokemonDbContext> options) : base(options)
    {
    }

    public DbSet<DbPokemon> Pokemons => Set<DbPokemon>();
    public DbSet<DbPokemonSpecies> Species => Set<DbPokemonSpecies>();
    public DbSet<DbPokemonForm> Forms => Set<DbPokemonForm>();
    public DbSet<DbPokemonStat> Stats => Set<DbPokemonStat>();
    public DbSet<DbPokemonType> Types => Set<DbPokemonType>();
    public DbSet<DbAbility> Abilities => Set<DbAbility>();
    public DbSet<DbPokemonAbility> PokemonAbilities => Set<DbPokemonAbility>();
    public DbSet<DbMove> Moves => Set<DbMove>();
    public DbSet<DbPokemonLearnset> Learnsets => Set<DbPokemonLearnset>();
    public DbSet<DbEvolutionChain> EvolutionChains => Set<DbEvolutionChain>();
    public DbSet<DbPokemonEvolution> Evolutions => Set<DbPokemonEvolution>();
    public DbSet<DbItem> Items => Set<DbItem>();
    public DbSet<DbNature> Natures => Set<DbNature>();
    public DbSet<DbGameVersion> GameVersions => Set<DbGameVersion>();
    public DbSet<DbVersionGroup> VersionGroups => Set<DbVersionGroup>();
    public DbSet<DbDataImportLog> ImportLogs => Set<DbDataImportLog>();
    public DbSet<DbProduct> Products => Set<DbProduct>();
    public DbSet<DbUser> Users => Set<DbUser>();
    public DbSet<DbCartItem> CartItems => Set<DbCartItem>();
    public DbSet<DbOrder> Orders => Set<DbOrder>();
    public DbSet<DbOrderItem> OrderItems => Set<DbOrderItem>();
    public DbSet<DbBuildFormat> BuildFormats => Set<DbBuildFormat>();
    public DbSet<DbBuildPokemonSnapshot> BuildPokemonSnapshots => Set<DbBuildPokemonSnapshot>();
    public DbSet<DbBuildMove> BuildMoves => Set<DbBuildMove>();
    public DbSet<DbBuildItem> BuildItems => Set<DbBuildItem>();
    public DbSet<DbBuildAbility> BuildAbilities => Set<DbBuildAbility>();
    public DbSet<DbBuildPreset> BuildPresets => Set<DbBuildPreset>();
    public DbSet<DbUserTeam> UserTeams => Set<DbUserTeam>();
    public DbSet<DbUserTeamMember> UserTeamMembers => Set<DbUserTeamMember>();

    // Marketplace Phase 1
    public DbSet<DbSellerCategory> SellerCategories => Set<DbSellerCategory>();
    public DbSet<DbUserVerificationCode> UserVerificationCodes => Set<DbUserVerificationCode>();
    public DbSet<DbSellerApplication> SellerApplications => Set<DbSellerApplication>();
    public DbSet<DbSellerApplicationAudit> SellerApplicationAudits => Set<DbSellerApplicationAudit>();
    public DbSet<DbSeller> Sellers => Set<DbSeller>();
    public DbSet<DbSellerDocument> SellerDocuments => Set<DbSellerDocument>();
    public DbSet<DbSellerViolation> SellerViolations => Set<DbSellerViolation>();

    // Marketplace Phase 2
    public DbSet<DbProductModeration> ProductModerations => Set<DbProductModeration>();

    // Marketplace Phase 3
    public DbSet<DbSellerOrder> SellerOrders => Set<DbSellerOrder>();

    // Marketplace Phase 4
    public DbSet<DbCommissionRule> CommissionRules => Set<DbCommissionRule>();
    public DbSet<DbSellerPayout> SellerPayouts => Set<DbSellerPayout>();
    public DbSet<DbSellerLedgerEntry> SellerLedger => Set<DbSellerLedgerEntry>();

    // Marketplace Phase 5
    public DbSet<DbSellerReview> SellerReviews => Set<DbSellerReview>();
    public DbSet<DbProductReport> ProductReports => Set<DbProductReport>();

    // Phase 6: Trading Cards & Custom Card Creator
    public DbSet<DbCustomCard> CustomCards => Set<DbCustomCard>();
    public DbSet<DbCustomCardReport> CustomCardReports => Set<DbCustomCardReport>();

    // Phase 7: Address Book, Product Gallery & Vouchers
    public DbSet<DbUserAddress> UserAddresses => Set<DbUserAddress>();
    public DbSet<DbProductImage> ProductImages => Set<DbProductImage>();
    public DbSet<DbVoucher> Vouchers => Set<DbVoucher>();
    public DbSet<DbVoucherRedemption> VoucherRedemptions => Set<DbVoucherRedemption>();

    // Phase 8: Online Payment Gateway Sandbox (VNPay, MoMo, Stripe)
    public DbSet<DbPaymentTransaction> PaymentTransactions => Set<DbPaymentTransaction>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // DbPokemon
        modelBuilder.Entity<DbPokemon>(entity =>
        {
            entity.HasIndex(e => e.Name);
            entity.HasIndex(e => e.PokedexNumber);
            entity.HasIndex(e => e.SpeciesId);

            entity.HasOne(e => e.Species)
                  .WithMany(s => s.PokemonList)
                  .HasForeignKey(e => e.SpeciesId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbPokemonSpecies
        modelBuilder.Entity<DbPokemonSpecies>(entity =>
        {
            entity.HasIndex(e => e.Name);
            entity.HasIndex(e => e.EvolutionChainId);

            entity.HasOne(e => e.EvolutionChain)
                  .WithMany(c => c.SpeciesList)
                  .HasForeignKey(e => e.EvolutionChainId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // DbPokemonForm
        modelBuilder.Entity<DbPokemonForm>(entity =>
        {
            entity.HasIndex(e => e.PokemonId);

            entity.HasOne(e => e.Pokemon)
                  .WithMany(p => p.Forms)
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbPokemonStat
        modelBuilder.Entity<DbPokemonStat>(entity =>
        {
            entity.HasIndex(e => new { e.PokemonId, e.StatName });

            entity.HasOne(e => e.Pokemon)
                  .WithMany(p => p.Stats)
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbPokemonType
        modelBuilder.Entity<DbPokemonType>(entity =>
        {
            entity.HasIndex(e => new { e.PokemonId, e.Slot });
            entity.HasIndex(e => e.TypeName);

            entity.HasOne(e => e.Pokemon)
                  .WithMany(p => p.Types)
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbPokemonAbility
        modelBuilder.Entity<DbPokemonAbility>(entity =>
        {
            entity.HasIndex(e => new { e.PokemonId, e.AbilityId });

            entity.HasOne(e => e.Pokemon)
                  .WithMany(p => p.Abilities)
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Ability)
                  .WithMany(a => a.PokemonAbilities)
                  .HasForeignKey(e => e.AbilityId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbPokemonLearnset
        modelBuilder.Entity<DbPokemonLearnset>(entity =>
        {
            entity.HasIndex(e => new { e.PokemonId, e.VersionGroupName });
            entity.HasIndex(e => e.MoveId);

            entity.HasOne(e => e.Pokemon)
                  .WithMany(p => p.Learnsets)
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Move)
                  .WithMany(m => m.Learnsets)
                  .HasForeignKey(e => e.MoveId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbPokemonEvolution
        modelBuilder.Entity<DbPokemonEvolution>(entity =>
        {
            entity.HasIndex(e => e.EvolutionChainId);
            entity.HasIndex(e => e.FromSpeciesId);
            entity.HasIndex(e => e.ToSpeciesId);

            entity.HasOne(e => e.EvolutionChain)
                  .WithMany(c => c.Evolutions)
                  .HasForeignKey(e => e.EvolutionChainId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbGameVersion
        modelBuilder.Entity<DbGameVersion>(entity =>
        {
            entity.HasIndex(e => e.Name);
            entity.HasIndex(e => e.VersionGroupId);

            entity.HasOne(e => e.VersionGroup)
                  .WithMany(vg => vg.GameVersions)
                  .HasForeignKey(e => e.VersionGroupId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbVersionGroup
        modelBuilder.Entity<DbVersionGroup>(entity =>
        {
            entity.HasIndex(e => e.Name);
        });

        // Search indexes
        modelBuilder.Entity<DbMove>().HasIndex(e => e.Name);
        modelBuilder.Entity<DbMove>().HasIndex(e => e.TypeName);
        modelBuilder.Entity<DbAbility>().HasIndex(e => e.Name);
        modelBuilder.Entity<DbItem>().HasIndex(e => e.Name);
        modelBuilder.Entity<DbNature>().HasIndex(e => e.Name);

        // DbProduct
        modelBuilder.Entity<DbProduct>(entity =>
        {
            entity.HasIndex(e => e.Category);
            entity.HasIndex(e => e.Slug);
            entity.HasIndex(e => e.IsCustom);
            entity.HasIndex(e => e.IsTradingCard);
            entity.HasIndex(e => e.Brand);
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => new { e.ProductSource, e.ApprovalStatus });

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ApprovedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ApprovedBy)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // DbUser
        modelBuilder.Entity<DbUser>(entity =>
        {
            entity.HasIndex(e => e.Username).IsUnique();
            entity.HasIndex(e => e.Email).IsUnique();
            entity.HasIndex(e => e.Role);
        });

        // DbCartItem
        modelBuilder.Entity<DbCartItem>(entity =>
        {
            entity.HasIndex(e => new { e.UserId, e.ProductId, e.SizeKey }).IsUnique();
            entity.HasIndex(e => e.UserId);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Product)
                  .WithMany()
                  .HasForeignKey(e => e.ProductId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.CustomCard)
                  .WithMany()
                  .HasForeignKey(e => e.CustomCardId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // DbOrder
        modelBuilder.Entity<DbOrder>(entity =>
        {
            entity.HasIndex(e => e.OrderCode).IsUnique();
            entity.HasIndex(e => new { e.UserId, e.IdempotencyKey })
                  .IsUnique()
                  .HasFilter("IdempotencyKey IS NOT NULL");
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.OrderStatus);
            entity.HasIndex(e => e.PaymentStatus);
            entity.HasIndex(e => e.CreatedAt);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(e => e.Items)
                  .WithOne(e => e.Order)
                  .HasForeignKey(e => e.OrderId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(e => e.SellerOrders)
                  .WithOne(e => e.Order)
                  .HasForeignKey(e => e.OrderId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbSellerOrder (Marketplace Phase 3)
        modelBuilder.Entity<DbSellerOrder>(entity =>
        {
            entity.HasIndex(e => e.SellerOrderCode).IsUnique();
            entity.HasIndex(e => e.OrderId);
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.OrderStatus);
            entity.HasIndex(e => e.PaymentStatus);
            entity.HasIndex(e => new { e.SellerId, e.OrderStatus });
            entity.HasIndex(e => e.ReconciliationStatus);

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ReconciledByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReconciledByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasMany(e => e.Items)
                  .WithOne(e => e.SellerOrder)
                  .HasForeignKey(e => e.SellerOrderId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // DbOrderItem
        modelBuilder.Entity<DbOrderItem>(entity =>
        {
            entity.HasIndex(e => e.OrderId);
            entity.HasIndex(e => e.SellerOrderId);
            entity.HasIndex(e => e.ProductId);
            entity.HasIndex(e => e.SellerId);

            entity.HasOne(e => e.Product)
                  .WithMany()
                  .HasForeignKey(e => e.ProductId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // BuildFormats
        modelBuilder.Entity<DbBuildFormat>(entity =>
        {
            entity.HasIndex(e => e.Code).IsUnique();
            entity.HasIndex(e => e.Generation);
        });

        // BuildPokemonSnapshots
        modelBuilder.Entity<DbBuildPokemonSnapshot>(entity =>
        {
            entity.HasIndex(e => new { e.Generation, e.PokemonId }).IsUnique();
            entity.HasIndex(e => new { e.Generation, e.SpeciesId });
            entity.HasOne(e => e.Pokemon)
                  .WithMany()
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // BuildMoves
        modelBuilder.Entity<DbBuildMove>(entity =>
        {
            entity.HasIndex(e => new { e.Generation, e.MoveSlug }).IsUnique();
            entity.HasIndex(e => e.Generation);
        });

        // BuildItems
        modelBuilder.Entity<DbBuildItem>(entity =>
        {
            entity.HasIndex(e => new { e.Generation, e.ItemSlug }).IsUnique();
            entity.HasIndex(e => e.Generation);
        });

        // BuildAbilities
        modelBuilder.Entity<DbBuildAbility>(entity =>
        {
            entity.HasIndex(e => new { e.Generation, e.AbilitySlug }).IsUnique();
            entity.HasIndex(e => e.Generation);
        });

        // BuildPresets
        modelBuilder.Entity<DbBuildPreset>(entity =>
        {
            entity.HasIndex(e => new { e.Generation, e.FormatCode, e.PokemonId });
            entity.HasIndex(e => new { e.Generation, e.SpeciesId });
            entity.HasOne(e => e.Pokemon)
                  .WithMany()
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // UserTeams
        modelBuilder.Entity<DbUserTeam>(entity =>
        {
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.Generation);
            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
            entity.HasMany(e => e.Members)
                  .WithOne(m => m.Team)
                  .HasForeignKey(m => m.TeamId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // UserTeamMembers
        modelBuilder.Entity<DbUserTeamMember>(entity =>
        {
            entity.HasIndex(e => new { e.TeamId, e.SlotIndex }).IsUnique();
            entity.HasOne(e => e.Pokemon)
                  .WithMany()
                  .HasForeignKey(e => e.PokemonId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        // Marketplace Phase 1: SellerCategories
        modelBuilder.Entity<DbSellerCategory>(entity =>
        {
            entity.HasIndex(e => e.Slug).IsUnique();
            entity.HasIndex(e => e.IsActive);
        });

        // Marketplace Phase 1: UserVerificationCodes
        modelBuilder.Entity<DbUserVerificationCode>(entity =>
        {
            entity.HasIndex(e => new { e.UserId, e.Channel });
            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Marketplace Phase 1: SellerApplications
        modelBuilder.Entity<DbSellerApplication>(entity =>
        {
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.ShopSlug);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.RiskLevel);
            entity.HasIndex(e => e.IdentityNumberHash);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ReviewedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReviewedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 1: SellerApplicationAudits
        modelBuilder.Entity<DbSellerApplicationAudit>(entity =>
        {
            entity.HasIndex(e => e.ApplicationId);
            entity.HasIndex(e => e.CreatedAt);

            entity.HasOne(e => e.Application)
                  .WithMany(a => a.Audits)
                  .HasForeignKey(e => e.ApplicationId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.ActorUser)
                  .WithMany()
                  .HasForeignKey(e => e.ActorUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 1: Sellers
        modelBuilder.Entity<DbSeller>(entity =>
        {
            entity.HasIndex(e => e.UserId).IsUnique();
            entity.HasIndex(e => e.ApplicationId).IsUnique();
            entity.HasIndex(e => e.Slug).IsUnique();
            entity.HasIndex(e => e.Status);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.Application)
                  .WithMany()
                  .HasForeignKey(e => e.ApplicationId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ApprovedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ApprovedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 1: SellerDocuments
        modelBuilder.Entity<DbSellerDocument>(entity =>
        {
            entity.HasIndex(e => e.ApplicationId);
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.DocumentHash);

            entity.HasOne(e => e.Application)
                  .WithMany(a => a.Documents)
                  .HasForeignKey(e => e.ApplicationId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Seller)
                  .WithMany(s => s.Documents)
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.VerifiedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.VerifiedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 1: SellerViolations
        modelBuilder.Entity<DbSellerViolation>(entity =>
        {
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.Severity);
            entity.HasIndex(e => e.AppealStatus);

            entity.HasOne(e => e.Seller)
                  .WithMany(s => s.Violations)
                  .HasForeignKey(e => e.SellerId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.RecordedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.RecordedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.Product)
                  .WithMany()
                  .HasForeignKey(e => e.ProductId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.AppealReviewedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.AppealReviewedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 2: ProductModeration
        modelBuilder.Entity<DbProductModeration>(entity =>
        {
            entity.HasIndex(e => e.ProductId);
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.CreatedAt);

            entity.HasOne(e => e.Product)
                  .WithMany(p => p.ModerationHistory)
                  .HasForeignKey(e => e.ProductId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.ActorUser)
                  .WithMany()
                  .HasForeignKey(e => e.ActorUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 4: CommissionRules
        modelBuilder.Entity<DbCommissionRule>(entity =>
        {
            entity.HasIndex(e => e.CategoryName).IsUnique();
            entity.HasIndex(e => e.CategorySlug).IsUnique();
            entity.HasIndex(e => e.IsActive);

            entity.HasOne(e => e.UpdatedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.UpdatedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 4: SellerPayouts
        modelBuilder.Entity<DbSellerPayout>(entity =>
        {
            entity.HasIndex(e => e.PayoutCode).IsUnique();
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.RequestedAt);

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ReviewedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReviewedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 4: SellerLedger
        modelBuilder.Entity<DbSellerLedgerEntry>(entity =>
        {
            entity.HasIndex(e => e.LedgerCode).IsUnique();
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.SellerOrderId);
            entity.HasIndex(e => e.PayoutId);
            entity.HasIndex(e => e.BalanceBucket);
            entity.HasIndex(e => e.CreatedAt);
            entity.HasIndex(e => e.IdempotencyKey)
                  .IsUnique()
                  .HasFilter("IdempotencyKey IS NOT NULL");

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.SellerOrder)
                  .WithMany()
                  .HasForeignKey(e => e.SellerOrderId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.Payout)
                  .WithMany()
                  .HasForeignKey(e => e.PayoutId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.CreatedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.CreatedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Marketplace Phase 5: SellerReviews
        modelBuilder.Entity<DbSellerReview>(entity =>
        {
            entity.HasIndex(e => new { e.UserId, e.SellerOrderId, e.ProductId }).IsUnique();
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.ProductId);
            entity.HasIndex(e => e.CreatedAt);

            entity.HasOne(e => e.Order)
                  .WithMany()
                  .HasForeignKey(e => e.OrderId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.SellerOrder)
                  .WithMany()
                  .HasForeignKey(e => e.SellerOrderId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Product)
                  .WithMany()
                  .HasForeignKey(e => e.ProductId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        // Marketplace Phase 5: ProductReports
        modelBuilder.Entity<DbProductReport>(entity =>
        {
            entity.HasIndex(e => e.ReportCode).IsUnique();
            entity.HasIndex(e => e.ProductId);
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.Severity);

            entity.HasOne(e => e.Product)
                  .WithMany()
                  .HasForeignKey(e => e.ProductId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.ReporterUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReporterUserId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ReviewedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReviewedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Phase 6: CustomCards & CustomCardReports
        modelBuilder.Entity<DbCustomCard>(entity =>
        {
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.UpdatedAt);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ReviewedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReviewedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<DbCustomCardReport>(entity =>
        {
            entity.HasIndex(e => e.ReportCode).IsUnique();
            entity.HasIndex(e => e.CustomCardId);
            entity.HasIndex(e => e.Status);

            entity.HasOne(e => e.CustomCard)
                  .WithMany(c => c.Reports)
                  .HasForeignKey(e => e.CustomCardId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.ReporterUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReporterUserId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.ReviewedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.ReviewedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Phase 7: UserAddresses, ProductImages, Vouchers & VoucherRedemptions
        modelBuilder.Entity<DbUserAddress>(entity =>
        {
            entity.HasIndex(e => e.UserId);
            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DbProductImage>(entity =>
        {
            entity.HasIndex(e => new { e.ProductId, e.SortOrder });
            entity.HasOne(e => e.Product)
                  .WithMany(p => p.Images)
                  .HasForeignKey(e => e.ProductId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DbVoucher>(entity =>
        {
            entity.HasIndex(e => e.Code).IsUnique();
            entity.HasIndex(e => e.SellerId);
            entity.HasIndex(e => e.IsActive);

            entity.HasOne(e => e.Seller)
                  .WithMany()
                  .HasForeignKey(e => e.SellerId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.CreatedByUser)
                  .WithMany()
                  .HasForeignKey(e => e.CreatedByUserId)
                  .IsRequired(false)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<DbVoucherRedemption>(entity =>
        {
            entity.HasIndex(e => new { e.VoucherId, e.UserId });
            entity.HasIndex(e => e.OrderId);

            entity.HasOne(e => e.Voucher)
                  .WithMany()
                  .HasForeignKey(e => e.VoucherId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Order)
                  .WithMany()
                  .HasForeignKey(e => e.OrderId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        // Phase 8: Online Payment Gateway Sandbox
        modelBuilder.Entity<DbPaymentTransaction>(entity =>
        {
            entity.HasIndex(e => e.TransactionCode).IsUnique();
            entity.HasIndex(e => e.OrderId);
            entity.HasIndex(e => e.UserId);
            entity.HasIndex(e => e.Status);

            entity.HasOne(e => e.Order)
                  .WithMany(o => o.PaymentTransactions)
                  .HasForeignKey(e => e.OrderId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.User)
                  .WithMany()
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
