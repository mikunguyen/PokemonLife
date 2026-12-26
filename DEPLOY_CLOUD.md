# Hướng dẫn Deploy PokémonLife 24/7 lên Cloud (Docker / Railway / Render / Fly.io)

## 1. Kiến trúc đóng gói
- **`Dockerfile`** (3 stages: `node:22-alpine` -> `dotnet/sdk:10.0` -> `dotnet/aspnet:10.0`).
- **`docker-entrypoint.sh`**: Tự động khởi tạo `/data/pokemonlife.db` từ bản seed `/app/seed/pokemonlife.db` ở lần chạy đầu tiên (giữ nguyên toàn bộ dữ liệu ở các lần deploy sau), tự tạo `/data/Storage/CustomCards`, và lắng nghe cổng `$PORT` (mặc định `8080`).
- **Health check**: `GET /api/health` trả về `200 OK` khi kết nối SQLite sẵn sàng.
- **Reverse Proxy**: `Program.cs` đã bật `UseForwardedHeaders` (`X-Forwarded-For`, `X-Forwarded-Proto`) để cookie auth `.PokemonLife.Auth` hoạt động ổn định sau HTTPS proxy.

## 2. Biến môi trường khuyến nghị trên Cloud
- `ASPNETCORE_ENVIRONMENT=Production`
- `DATA_DIR=/data`
- `ConnectionStrings__DefaultConnection=Data Source=/data/pokemonlife.db;Foreign Keys=True;`
- `Storage__RootPath=/data/Storage`
- `Payments__SandboxWebhookSecret=<chuỗi bí mật ngẫu nhiên>`
- `AdminAccount__InitialPassword=<mật khẩu admin ban đầu nếu database chưa có admin>`

> **Quan trọng:** Luôn mount **Persistent Disk / Volume** vào `/data` để bảo toàn SQLite database và ảnh Custom Card người dùng tải lên qua các lần redeploy.

## 3. Chạy thử local bằng Docker
```bash
docker build -t pokemonlife:latest .
docker run -d --name pokemonlife -p 8080:8080 -v pokemonlife_data:/data pokemonlife:latest
```
Mở `http://localhost:8080` và kiểm tra `http://localhost:8080/api/health`.

## 4. Deploy lên các nền tảng Cloud 24/7
- **Render:** Kết nối repo Git và dùng `render.yaml` có sẵn (tự cấu hình Docker + Disk `/data` 2GB + `/api/health`).
- **Railway:** Kết nối repo (tự nhận `railway.toml` + `Dockerfile`). Tạo thêm Volume mount vào `/data` và set `Payments__SandboxWebhookSecret`.
- **Fly.io:** Chạy `fly volumes create pokemonlife_data --region sin --size 2` rồi `fly deploy` (dùng `fly.toml` có sẵn).
