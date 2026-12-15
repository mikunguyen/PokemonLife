using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AspireApp1.Server.Data.Migrations
{
    /// <inheritdoc />
    public partial class Phase5_QualityControlReviewsReports : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AppealResolutionNote",
                table: "SellerViolations",
                type: "TEXT",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AppealReviewedAt",
                table: "SellerViolations",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "AppealReviewedByUserId",
                table: "SellerViolations",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AppealSubmittedAt",
                table: "SellerViolations",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ProductId",
                table: "SellerViolations",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ReportId",
                table: "SellerViolations",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ProductReports",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    ReportCode = table.Column<string>(type: "TEXT", maxLength: 60, nullable: false),
                    ProductId = table.Column<int>(type: "INTEGER", nullable: false),
                    SellerId = table.Column<int>(type: "INTEGER", nullable: true),
                    ReporterUserId = table.Column<int>(type: "INTEGER", nullable: false),
                    ReasonCategory = table.Column<string>(type: "TEXT", maxLength: 50, nullable: false),
                    Severity = table.Column<string>(type: "TEXT", maxLength: 20, nullable: false),
                    Details = table.Column<string>(type: "TEXT", maxLength: 2000, nullable: false),
                    EvidenceUrl = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: true),
                    Status = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    ResolutionNote = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: true),
                    ReviewedByUserId = table.Column<int>(type: "INTEGER", nullable: true),
                    ReviewedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductReports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ProductReports_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ProductReports_Sellers_SellerId",
                        column: x => x.SellerId,
                        principalTable: "Sellers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_ProductReports_Users_ReporterUserId",
                        column: x => x.ReporterUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ProductReports_Users_ReviewedByUserId",
                        column: x => x.ReviewedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "SellerReviews",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    OrderId = table.Column<int>(type: "INTEGER", nullable: false),
                    SellerOrderId = table.Column<int>(type: "INTEGER", nullable: false),
                    ProductId = table.Column<int>(type: "INTEGER", nullable: false),
                    SellerId = table.Column<int>(type: "INTEGER", nullable: true),
                    UserId = table.Column<int>(type: "INTEGER", nullable: false),
                    Rating = table.Column<int>(type: "INTEGER", nullable: false),
                    Title = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true),
                    Comment = table.Column<string>(type: "TEXT", maxLength: 2000, nullable: false),
                    SellerReply = table.Column<string>(type: "TEXT", maxLength: 1500, nullable: true),
                    SellerRepliedAt = table.Column<DateTime>(type: "TEXT", nullable: true),
                    IsVisible = table.Column<bool>(type: "INTEGER", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SellerReviews", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SellerReviews_Orders_OrderId",
                        column: x => x.OrderId,
                        principalTable: "Orders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SellerReviews_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SellerReviews_SellerOrders_SellerOrderId",
                        column: x => x.SellerOrderId,
                        principalTable: "SellerOrders",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SellerReviews_Sellers_SellerId",
                        column: x => x.SellerId,
                        principalTable: "Sellers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_SellerReviews_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SellerViolations_AppealReviewedByUserId",
                table: "SellerViolations",
                column: "AppealReviewedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerViolations_ProductId",
                table: "SellerViolations",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "IX_ProductReports_ProductId",
                table: "ProductReports",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "IX_ProductReports_ReportCode",
                table: "ProductReports",
                column: "ReportCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ProductReports_ReporterUserId",
                table: "ProductReports",
                column: "ReporterUserId");

            migrationBuilder.CreateIndex(
                name: "IX_ProductReports_ReviewedByUserId",
                table: "ProductReports",
                column: "ReviewedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_ProductReports_SellerId",
                table: "ProductReports",
                column: "SellerId");

            migrationBuilder.CreateIndex(
                name: "IX_ProductReports_Severity",
                table: "ProductReports",
                column: "Severity");

            migrationBuilder.CreateIndex(
                name: "IX_ProductReports_Status",
                table: "ProductReports",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_SellerReviews_CreatedAt",
                table: "SellerReviews",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_SellerReviews_OrderId",
                table: "SellerReviews",
                column: "OrderId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerReviews_ProductId",
                table: "SellerReviews",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerReviews_SellerId",
                table: "SellerReviews",
                column: "SellerId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerReviews_SellerOrderId",
                table: "SellerReviews",
                column: "SellerOrderId");

            migrationBuilder.CreateIndex(
                name: "IX_SellerReviews_UserId_SellerOrderId_ProductId",
                table: "SellerReviews",
                columns: new[] { "UserId", "SellerOrderId", "ProductId" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_SellerViolations_Products_ProductId",
                table: "SellerViolations",
                column: "ProductId",
                principalTable: "Products",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_SellerViolations_Users_AppealReviewedByUserId",
                table: "SellerViolations",
                column: "AppealReviewedByUserId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_SellerViolations_Products_ProductId",
                table: "SellerViolations");

            migrationBuilder.DropForeignKey(
                name: "FK_SellerViolations_Users_AppealReviewedByUserId",
                table: "SellerViolations");

            migrationBuilder.DropTable(
                name: "ProductReports");

            migrationBuilder.DropTable(
                name: "SellerReviews");

            migrationBuilder.DropIndex(
                name: "IX_SellerViolations_AppealReviewedByUserId",
                table: "SellerViolations");

            migrationBuilder.DropIndex(
                name: "IX_SellerViolations_ProductId",
                table: "SellerViolations");

            migrationBuilder.DropColumn(
                name: "AppealResolutionNote",
                table: "SellerViolations");

            migrationBuilder.DropColumn(
                name: "AppealReviewedAt",
                table: "SellerViolations");

            migrationBuilder.DropColumn(
                name: "AppealReviewedByUserId",
                table: "SellerViolations");

            migrationBuilder.DropColumn(
                name: "AppealSubmittedAt",
                table: "SellerViolations");

            migrationBuilder.DropColumn(
                name: "ProductId",
                table: "SellerViolations");

            migrationBuilder.DropColumn(
                name: "ReportId",
                table: "SellerViolations");
        }
    }
}
