#!/usr/bin/env bash
set -euo pipefail

# Skrip deploy produksi Smart Campus (jalankan dari root repositori di VPS)

if [ ! -f .env ]; then
  cp .env.production.example .env
  echo "File .env belum ada dan baru saja dibuat dari .env.production.example."
  echo "Silakan edit file .env terlebih dahulu (isi API_DOMAIN, ACME_EMAIL, POSTGRES_PASSWORD, JWT_SECRET), lalu jalankan ulang skrip ini."
  exit 1
fi

if [ -d .git ]; then
  echo "==> Menarik pembaruan terbaru dari Git..."
  git pull --ff-only
else
  echo "==> Bukan repositori Git, melewati git pull."
fi

echo "==> Membangun dan menjalankan container produksi..."
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
docker image prune -f

# Ambil API_DOMAIN dari .env untuk ditampilkan
API_DOMAIN_VAL="$(grep -E '^API_DOMAIN=' .env | tail -n 1 | cut -d '=' -f2- | tr -d '"' | tr -d "'" || true)"

echo ""
echo "==> Status container:"
docker compose -f docker-compose.prod.yml --env-file .env ps

echo ""
if [ -n "$API_DOMAIN_VAL" ]; then
  echo "Deploy selesai! Swagger API Docs: https://${API_DOMAIN_VAL}/api/docs"
else
  echo "Deploy selesai!"
fi
