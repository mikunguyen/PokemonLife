#!/bin/sh
set -e

DATA_DIR="${DATA_DIR:-/data}"
DB_PATH="${DATA_DIR}/pokemonlife.db"
SEED_DB="/app/seed/pokemonlife.db"
STORAGE_ROOT="${Storage__RootPath:-${DATA_DIR}/Storage}"

mkdir -p "${DATA_DIR}" "${STORAGE_ROOT}/CustomCards"

if [ ! -f "${DB_PATH}" ] && [ -f "${SEED_DB}" ]; then
  echo "[PokemonLife] Initializing persistent SQLite database at ${DB_PATH} from seed..."
  cp "${SEED_DB}" "${DB_PATH}"
fi

# Bind to platform-injected PORT (Railway / Render / Fly.io default 8080)
LISTEN_PORT="${PORT:-8080}"
export ASPNETCORE_URLS="http://0.0.0.0:${LISTEN_PORT}"
export ConnectionStrings__DefaultConnection="${ConnectionStrings__DefaultConnection:-Data Source=${DB_PATH};Foreign Keys=True;}"
export Storage__RootPath="${STORAGE_ROOT}"

echo "[PokemonLife] Starting AspireApp1.Server on ${ASPNETCORE_URLS} (DB: ${DB_PATH}, Storage: ${STORAGE_ROOT})"
exec dotnet AspireApp1.Server.dll
