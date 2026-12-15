using System;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;

namespace AspireApp1.Server.Data;

/// <summary>
/// Khởi tạo và bổ sung các bảng CartItems, Orders, OrderItems trong SQLite bằng SQL idempotent.
/// Hoạt động an toàn trên database hiện có mà không làm mất hoặc thay đổi dữ liệu cũ.
/// </summary>
public static class OrderDbInitializer
{
    public static async Task InitializeAsync(PokemonDbContext db)
    {
        // 1. Luôn kích hoạt Foreign Keys trên kết nối SQLite
        await db.Database.ExecuteSqlRawAsync("PRAGMA foreign_keys = ON;");

        // 2. Bảng CartItems
        const string createCartItemsSql = @"
            CREATE TABLE IF NOT EXISTS CartItems (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UserId INTEGER NOT NULL,
                ProductId INTEGER NOT NULL,
                Quantity INTEGER NOT NULL DEFAULT 1,
                SelectedSize TEXT NULL,
                SizeKey TEXT NOT NULL DEFAULT '',
                CreatedAt TEXT NOT NULL,
                UpdatedAt TEXT NOT NULL,
                CONSTRAINT FK_CartItems_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE,
                CONSTRAINT FK_CartItems_Products FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_CartItems_User_Product_SizeKey 
            ON CartItems (UserId, ProductId, SizeKey);
            CREATE INDEX IF NOT EXISTS IX_CartItems_UserId ON CartItems (UserId);
        ";
        await db.Database.ExecuteSqlRawAsync(createCartItemsSql);

        // 3. Bảng Orders
        const string createOrdersSql = @"
            CREATE TABLE IF NOT EXISTS Orders (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                OrderCode TEXT NOT NULL UNIQUE,
                UserId INTEGER NOT NULL,
                RecipientName TEXT NOT NULL,
                PhoneNumber TEXT NOT NULL,
                ShippingAddress TEXT NOT NULL,
                Note TEXT NULL,
                PaymentMethod TEXT NOT NULL DEFAULT 'COD',
                PaymentStatus TEXT NOT NULL DEFAULT 'Pending',
                OrderStatus TEXT NOT NULL DEFAULT 'Pending',
                Subtotal TEXT NOT NULL,
                ShippingFee TEXT NOT NULL,
                TotalAmount TEXT NOT NULL,
                Currency TEXT NOT NULL DEFAULT 'USD',
                IdempotencyKey TEXT NULL,
                RequestHash TEXT NULL,
                CreatedAt TEXT NOT NULL,
                UpdatedAt TEXT NOT NULL,
                CancelledAt TEXT NULL,
                CancellationReason TEXT NULL,
                PaidAt TEXT NULL,
                RefundedAt TEXT NULL,
                CONSTRAINT FK_Orders_Users FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE RESTRICT
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_Orders_UserId_IdempotencyKey 
            ON Orders (UserId, IdempotencyKey) WHERE IdempotencyKey IS NOT NULL;
            CREATE INDEX IF NOT EXISTS IX_Orders_UserId ON Orders (UserId);
            CREATE INDEX IF NOT EXISTS IX_Orders_OrderStatus ON Orders (OrderStatus);
            CREATE INDEX IF NOT EXISTS IX_Orders_PaymentStatus ON Orders (PaymentStatus);
            CREATE INDEX IF NOT EXISTS IX_Orders_CreatedAt ON Orders (CreatedAt);
        ";
        await db.Database.ExecuteSqlRawAsync(createOrdersSql);

        // Bổ sung idempotent các cột mới cho database đã tồn tại bảng Orders
        try
        {
            await using var conn = db.Database.GetDbConnection();
            if (conn.State != System.Data.ConnectionState.Open)
            {
                await conn.OpenAsync();
            }

            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "PRAGMA table_info(Orders);";
            var existingColumns = new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);
            await using (var reader = await cmd.ExecuteReaderAsync())
            {
                while (await reader.ReadAsync())
                {
                    existingColumns.Add(reader.GetString(1));
                }
            }

            if (!existingColumns.Contains("PaidAt"))
            {
                await db.Database.ExecuteSqlRawAsync("ALTER TABLE Orders ADD COLUMN PaidAt TEXT NULL;");
            }
            if (!existingColumns.Contains("RefundedAt"))
            {
                await db.Database.ExecuteSqlRawAsync("ALTER TABLE Orders ADD COLUMN RefundedAt TEXT NULL;");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[OrderDbInitializer] Column migration warning: {ex.Message}");
        }

        // 4. Bảng OrderItems
        const string createOrderItemsSql = @"
            CREATE TABLE IF NOT EXISTS OrderItems (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                OrderId INTEGER NOT NULL,
                ProductId INTEGER NULL,
                ProductName TEXT NOT NULL,
                ProductImage TEXT NULL,
                UnitPrice TEXT NOT NULL,
                Quantity INTEGER NOT NULL,
                SelectedSize TEXT NULL,
                LineTotal TEXT NOT NULL,
                CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE,
                CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE SET NULL
            );
            CREATE INDEX IF NOT EXISTS IX_OrderItems_OrderId ON OrderItems (OrderId);
            CREATE INDEX IF NOT EXISTS IX_OrderItems_ProductId ON OrderItems (ProductId);
        ";
        await db.Database.ExecuteSqlRawAsync(createOrderItemsSql);
    }
}
