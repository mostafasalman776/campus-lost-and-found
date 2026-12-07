#!/usr/bin/env bash
# Daily backup of this app's database and uploaded photos. Keeps 14 days.
set -euo pipefail
cd "$(dirname "$0")/.."

setting() { sed -n "s/^$1=//p" .env | tail -n 1 | tr -d '\r'; }
NODE_DIR=$(setting NODE_DIR)
[ -z "$NODE_DIR" ] || export PATH="$NODE_DIR:$PATH"

BACKUP_DIR=$(setting BACKUP_DIR)
BACKUP_DIR=${BACKUP_DIR:-$PWD/backups}
UPLOAD_DIR=$(setting UPLOAD_DIR)
UPLOAD_DIR=${UPLOAD_DIR:-uploads}

# Passed as variables so the password does not show in the process list.
export DATABASE_ADMIN_URL=$(setting DATABASE_ADMIN_URL)
part() { node -p "decodeURIComponent(new URL(process.env.DATABASE_ADMIN_URL).$1)"; }
export PGHOST=$(part hostname) PGPORT=$(part port) PGUSER=$(part username) PGPASSWORD=$(part password)
PGDATABASE=$(part pathname)
export PGDATABASE=${PGDATABASE#/}

umask 077
mkdir -p "$BACKUP_DIR"
day=$(date +%F)
pg_dump --format=custom --file="$BACKUP_DIR/db-$day.dump"
[ ! -d "$UPLOAD_DIR" ] || tar -czf "$BACKUP_DIR/uploads-$day.tar.gz" -C "$UPLOAD_DIR" .
find "$BACKUP_DIR" -maxdepth 1 \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +14 -delete
