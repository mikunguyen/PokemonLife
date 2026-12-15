using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AspireApp1.Server.Data.Migrations
{
    /// <inheritdoc />
    public partial class Phase4_MarketplaceFinanceAndPayouts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "CommissionAmount",
                table: "SellerOrders",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "NetSellerAmount",
                table: "SellerOrders",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReconciledAt",
                table: "SellerOrders",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReconciledByUserId",
                table: "SellerOrders",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReconciliationNote",
                table: "SellerOrders",
                type: "TEXT",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReconciliationStatus",
                table: "SellerOrders",
                type: "TEXT",
                maxLength: 30,
                nullable: false,
                defaultValue: "Unreconciled");

            migrationBuilder.AddColumn<string>(
                name: "CategorySnapshot",
                table: "OrderItems",
                type: "TEXT",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "CommissionAmount",
                table: "OrderItems",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "CommissionRateSnapshot",
                table: "OrderItems",
                type: "decimal(5,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateTable(
                name: "CommissionRules",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    CategoryName = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    CategorySlug = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    CommissionRatePercent = table.Column<decimal>(type: "decimal(5,2)", nullable: false),
                    Description = table.Column<string>(type: "TEXT", maxLength: 300, nullable: true),
                    IsActive = table.Column<bool>(type: "INTEGER", nullable: false),
                    UpdatedByUserId = table.Column<int>(type: "INTEGER", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CommissionRules", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CommissionRules_Users_UpdatedByUserId",
                        column: x => x.UpdatedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "SellerPayouts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    PayoutCode = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false),
                    SellerId = table.Column<int>(type: "INTEGER", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    Currency = table.Column<string>(type: "TEXT", maxLength: 10, nullable: false),
                    Status = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    PayoutMethod = table.Column<string>(type: "TEXT", maxLength: 50, nullable: false),
                    BankName = table.Column<string>(type: "TEXT", maxLength: 120, nullable: false),
                    AccountNumberMasked = table.Column<string>(type: "TEXT", maxLength: 40, nullable: false),
                    AccountHolderName = table.Column<string>(type: "TEXT", maxLength: 120, nullable: false),
                    SellerNote = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    AdminNote = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    RejectionReason = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    TransactionReference = table.Column<string>(type: "TEXT", maxLength: 120, nullable: true),
                    RequestedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    ReviewedByUserId = table.Column<int>(type: "INTEGER", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    PaidAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SellerPayouts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SellerPayouts_Sellers_SellerId",
                        column: x => x.SellerId,
                        principalTable: "Sellers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SellerPayouts_Users_ReviewedByUserId",
                        column: x => x.ReviewedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "SellerLedger",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    LedgerCode = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false),
                    SellerId = table.Column<int>(type: "INTEGER", nullable: false),
                    SellerOrderId = table.Column<int>(type: "INTEGER", nullable: true),
                    PayoutId = table.Column<int>(type: "INTEGER", nullable: true),
                    EntryType = table.Column<string>(type: "TEXT", maxLength: 50, nullable: false),
                    BalanceBucket = table.Column<string>(type: "TEXT", maxLength: 20, nullable: false),
                    GrossAmount = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    CommissionAmount = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    Currency = table.Column<string>(type: "TEXT", maxLength: 10, nullable: false),
                    Description = table.Column<string>(type: "TEXT", maxLength: 500, nullable: false),
                    ReferenceCode = table.Column<string>(type: "TEXT", maxLength: 100, nullable: true),
                    IdempotencyKey = table.Column<string>(type: "TEXT", maxLength: 120, nullable: true),
                    CreatedByUserId = table.Column<int>(type: "INTEGER", nullable: true),
                    CreatedByRole = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SellerLedger", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SellerLedger_SellerOrders_SellerOrderId",
                        column: x => x.SellerOrderId,
                        principalTable: "SellerOrders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_SellerLedger_SellerPayouts_PayoutId",
                        column: x => x.PayoutId,
                        principalTable: "SellerPayouts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_SellerLedger_Sellers_SellerId",
                        column: x => x.SellerId,
                        principalTable: "Sellers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SellerLedger_Users_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SellerOrders_ReconciledByUserId",
                table: "SellerOrders",
                column: "ReconciledByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerOrders_ReconciliationStatus",
                table: "SellerOrders",
                column: "ReconciliationStatus");

            migrationBuilder.CreateIndex(
                name: "IX_CommissionRules_CategoryName",
                table: "CommissionRules",
                column: "CategoryName",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CommissionRules_CategorySlug",
                table: "CommissionRules",
                column: "CategorySlug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CommissionRules_IsActive",
                table: "CommissionRules",
                column: "IsActive");

            migrationBuilder.CreateIndex(
                name: "IX_CommissionRules_UpdatedByUserId",
                table: "CommissionRules",
                column: "UpdatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_BalanceBucket",
                table: "SellerLedger",
                column: "BalanceBucket");

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_CreatedAt",
                table: "SellerLedger",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_CreatedByUserId",
                table: "SellerLedger",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_IdempotencyKey",
                table: "SellerLedger",
                column: "IdempotencyKey",
                unique: true,
                filter: "IdempotencyKey IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_LedgerCode",
                table: "SellerLedger",
                column: "LedgerCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_PayoutId",
                table: "SellerLedger",
                column: "PayoutId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_SellerId",
                table: "SellerLedger",
                column: "SellerId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerLedger_SellerOrderId",
                table: "SellerLedger",
                column: "SellerOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerPayouts_PayoutCode",
                table: "SellerPayouts",
                column: "PayoutCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SellerPayouts_RequestedAt",
                table: "SellerPayouts",
                column: "RequestedAt");

            migrationBuilder.CreateIndex(
                name: "IX_SellerPayouts_ReviewedByUserId",
                table: "SellerPayouts",
                column: "ReviewedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerPayouts_SellerId",
                table: "SellerPayouts",
                column: "SellerId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerPayouts_Status",
                table: "SellerPayouts",
                column: "Status");

            migrationBuilder.AddForeignKey(
                name: "FK_SellerOrders_Users_ReconciledByUserId",
                table: "SellerOrders",
                column: "ReconciledByUserId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SellerOrders_Users_ReconciledByUserId",
                table: "SellerOrders");

            migrationBuilder.DropTable(
                name: "CommissionRules");

            migrationBuilder.DropTable(
                name: "SellerLedger");

            migrationBuilder.DropTable(
                name: "SellerPayouts");

            migrationBuilder.DropIndex(
                name: "IX_SellerOrders_ReconciledByUserId",
                table: "SellerOrders");

            migrationBuilder.DropIndex(
                name: "IX_SellerOrders_ReconciliationStatus",
                table: "SellerOrders");

            migrationBuilder.DropColumn(
                name: "CommissionAmount",
                table: "SellerOrders");

            migrationBuilder.DropColumn(
                name: "NetSellerAmount",
                table: "SellerOrders");

            migrationBuilder.DropColumn(
                name: "ReconciledAt",
                table: "SellerOrders");

            migrationBuilder.DropColumn(
                name: "ReconciledByUserId",
                table: "SellerOrders");

            migrationBuilder.DropColumn(
                name: "ReconciliationNote",
                table: "SellerOrders");

            migrationBuilder.DropColumn(
                name: "ReconciliationStatus",
                table: "SellerOrders");

            migrationBuilder.DropColumn(
                name: "CategorySnapshot",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "CommissionAmount",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "CommissionRateSnapshot",
                table: "OrderItems");
        }
    }
}
