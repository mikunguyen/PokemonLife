# Stage 1: Build React 19 + TypeScript + Vite frontend
FROM node:22-alpine AS frontend-build
WORKDIR /src/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Build and publish ASP.NET Core .NET 10 backend
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend-build
WORKDIR /src
COPY AspireApp1.Server/AspireApp1.Server.csproj AspireApp1.Server/
RUN dotnet restore AspireApp1.Server/AspireApp1.Server.csproj
COPY AspireApp1.Server/ AspireApp1.Server/
# Overlay fresh frontend build output into wwwroot
RUN rm -rf AspireApp1.Server/wwwroot/assets && mkdir -p AspireApp1.Server/wwwroot/assets
COPY --from=frontend-build /src/frontend/dist/index.html AspireApp1.Server/wwwroot/index.html
COPY --from=frontend-build /src/frontend/dist/assets/ AspireApp1.Server/wwwroot/assets/
RUN dotnet publish AspireApp1.Server/AspireApp1.Server.csproj -c Release -o /app/publish /p:UseAppHost=false

# Stage 3: Minimal ASP.NET Core Runtime image
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=backend-build /app/publish ./
RUN mkdir -p /app/seed /data/Storage/CustomCards
COPY AspireApp1.Server/pokemonlife.db /app/seed/pokemonlife.db
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh && chmod +x /app/docker-entrypoint.sh

ENV ASPNETCORE_ENVIRONMENT=Production \
    PORT=8080 \
    DATA_DIR=/data \
    Storage__RootPath=/data/Storage

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["sh", "-c", "curl -fsS http://127.0.0.1:${PORT:-8080}/api/health || exit 1"]

ENTRYPOINT ["/app/docker-entrypoint.sh"]
