using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AspireApp1.Server.Data.Migrations
{
    /// <inheritdoc />
    public partial class Phase6_TradingCardsAndCustomCards : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Brand",
                table: "Products",
                type: "TEXT",
                maxLength: 80,
                nullable: false,
                defaultValue: "PokémonLife");

            migrationBuilder.AddColumn<bool>(
                name: "IsTradingCard",
                table: "Products",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "ProductCondition",
                table: "Products",
                type: "TEXT",
                maxLength: 40,
                nullable: false,
                defaultValue: "New");

            migrationBuilder.AddColumn<int>(
                name: "CustomCardId",
                table: "OrderItems",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomDesignSnapshotJson",
                table: "OrderItems",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomFinish",
                table: "OrderItems",
                type: "TEXT",
                maxLength: 80,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CustomCardId",
                table: "CartItems",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomDesignSnapshotJson",
                table: "CartItems",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomFinish",
                table: "CartItems",
                type: "TEXT",
                maxLength: 80,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CustomCards",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    UserId = table.Column<int>(type: "INTEGER", nullable: false),
                    CardName = table.Column<string>(type: "TEXT", maxLength: 80, nullable: false),
                    CreatureName = table.Column<string>(type: "TEXT", maxLength: 80, nullable: true),
                    TemplateId = table.Column<string>(type: "TEXT", maxLength: 50, nullable: false),
                    CardType = table.Column<string>(type: "TEXT", maxLength: 40, nullable: true),
                    HP = table.Column<int>(type: "INTEGER", nullable: true),
                    Attack = table.Column<int>(type: "INTEGER", nullable: true),
                    Defense = table.Column<int>(type: "INTEGER", nullable: true),
                    Rarity = table.Column<string>(type: "TEXT", maxLength: 40, nullable: true),
                    AbilityName = table.Column<string>(type: "TEXT", maxLength: 80, nullable: true),
                    AbilityDescription = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    FlavorText = table.Column<string>(type: "TEXT", maxLength: 300, nullable: true),
                    CardNumber = table.Column<string>(type: "TEXT", maxLength: 30, nullable: true),
                    CardBackground = table.Column<string>(type: "TEXT", maxLength: 40, nullable: true),
                    BorderStyle = table.Column<string>(type: "TEXT", maxLength: 40, nullable: true),
                    TextColor = table.Column<string>(type: "TEXT", maxLength: 30, nullable: true),
                    UploadedImageUrl = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    ImageCropX = table.Column<double>(type: "REAL", nullable: false),
                    ImageCropY = table.Column<double>(type: "REAL", nullable: false),
                    ImageZoom = table.Column<double>(type: "REAL", nullable: false),
                    Status = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    ReportCount = table.Column<int>(type: "INTEGER", nullable: false),
                    AdminNote = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    ReviewedByUserId = table.Column<int>(type: "INTEGER", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CustomCards", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CustomCards_Users_ReviewedByUserId",
                        column: x => x.ReviewedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_CustomCards_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CustomCardReports",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    ReportCode = table.Column<string>(type: "TEXT", maxLength: 40, nullable: false),
                    CustomCardId = table.Column<int>(type: "INTEGER", nullable: false),
                    ReporterUserId = table.Column<int>(type: "INTEGER", nullable: false),
                    Reason = table.Column<string>(type: "TEXT", maxLength: 120, nullable: false),
                    Details = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: true),
                    Status = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    ResolutionNote = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    ReviewedByUserId = table.Column<int>(type: "INTEGER", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CustomCardReports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CustomCardReports_CustomCards_CustomCardId",
                        column: x => x.CustomCardId,
                        principalTable: "CustomCards",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CustomCardReports_Users_ReporterUserId",
                        column: x => x.ReporterUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CustomCardReports_Users_ReviewedByUserId",
                        column: x => x.ReviewedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Products_Brand",
                table: "Products",
                column: "Brand");

            migrationBuilder.CreateIndex(
                name: "IX_Products_IsTradingCard",
                table: "Products",
                column: "IsTradingCard");

            migrationBuilder.CreateIndex(
                name: "IX_CartItems_CustomCardId",
                table: "CartItems",
                column: "CustomCardId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCardReports_CustomCardId",
                table: "CustomCardReports",
                column: "CustomCardId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCardReports_ReportCode",
                table: "CustomCardReports",
                column: "ReportCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CustomCardReports_ReporterUserId",
                table: "CustomCardReports",
                column: "ReporterUserId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCardReports_ReviewedByUserId",
                table: "CustomCardReports",
                column: "ReviewedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCardReports_Status",
                table: "CustomCardReports",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCards_ReviewedByUserId",
                table: "CustomCards",
                column: "ReviewedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCards_Status",
                table: "CustomCards",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCards_UpdatedAt",
                table: "CustomCards",
                column: "UpdatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_CustomCards_UserId",
                table: "CustomCards",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_CartItems_CustomCards_CustomCardId",
                table: "CartItems",
                column: "CustomCardId",
                principalTable: "CustomCards",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CartItems_CustomCards_CustomCardId",
                table: "CartItems");

            migrationBuilder.DropTable(
                name: "CustomCardReports");

            migrationBuilder.DropTable(
                name: "CustomCards");

            migrationBuilder.DropIndex(
                name: "IX_Products_Brand",
                table: "Products");

            migrationBuilder.DropIndex(
                name: "IX_Products_IsTradingCard",
                table: "Products");

            migrationBuilder.DropIndex(
                name: "IX_CartItems_CustomCardId",
                table: "CartItems");

            migrationBuilder.DropColumn(
                name: "Brand",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "IsTradingCard",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "ProductCondition",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "CustomCardId",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "CustomDesignSnapshotJson",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "CustomFinish",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "CustomCardId",
                table: "CartItems");

            migrationBuilder.DropColumn(
                name: "CustomDesignSnapshotJson",
                table: "CartItems");

            migrationBuilder.DropColumn(
                name: "CustomFinish",
                table: "CartItems");
        }
    }
}
