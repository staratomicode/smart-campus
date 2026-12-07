#!/usr/bin/env bash
set -euo pipefail

# Skrip backup PostgreSQL produksi Smart Campus.
# Contoh crontab untuk backup otomatis setiap hari pukul 02:00:
#   0 2 * * * cd /home/ubuntu/Smart-Campus && bash scripts/backup-db.sh >> backups/backup.log 2>&1

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

mkdir -p backups

BACKUP_FILE="backups/smartcampus-$(date +%F-%H%M).sql.gz"
docker exec smartcampus-postgres-prod pg_dump -U "${POSTGRES_USER:-smartcampus}" "${POSTGRES_DB:-smartcampus}" | gzip > "$BACKUP_FILE"

# Hapus file backup yang lebih lama dari 7 hari
find backups -name '*.sql.gz' -mtime +7 -delete

echo "Backup berhasil disimpan: $BACKUP_FILE"
