#!/usr/bin/env bash
# One-time server setup, run as root from the cloned repository. Additive only:
# its own Node, database, user and service. nginx is configured separately.
#   bash scripts/server-setup.sh example.com 5120
set -euo pipefail
cd "$(dirname "$0")/.."

DOMAIN=${1:?usage: server-setup.sh DOMAIN PORT}
PORT=${2:?usage: server-setup.sh DOMAIN PORT}
APP_DIR=$PWD
NODE_ROOT=/www/server/campus-node
DATA_DIR=/www/wwwdata/campus-lost-found
SERVICE=campus-lost-found

[ "$(id -u)" = 0 ] || { echo "Run as root" >&2; exit 1; }
[ ! -f .env ] || { echo ".env already exists: setup has run before" >&2; exit 1; }
if ss -ltn | grep -q ":$PORT "; then echo "Port $PORT is taken" >&2; exit 1; fi

pg() { sudo -u postgres psql -v ON_ERROR_STOP=1 -tAq "$@"; }
# Roles are shared by the whole cluster, so never reuse ones another project made.
taken=$(cd /tmp && pg -c "select string_agg(rolname, ', ') from pg_roles where rolname in ('anon','authenticated','service_role','clf_app','clf_owner')")
[ -z "$taken" ] || { echo "These database roles already exist: $taken" >&2; exit 1; }

# Node 24 in its own folder; the server's default Node is not touched.
if [ ! -x "$NODE_ROOT/bin/node" ]; then
  tmp=$(mktemp -d)
  base=https://nodejs.org/dist/latest-v24.x
  curl -fsSL "$base/SHASUMS256.txt" -o "$tmp/sums"
  file=$(grep -o 'node-v24[0-9.]*-linux-x64.tar.xz' "$tmp/sums" | head -n 1)
  curl -fsSL "$base/$file" -o "$tmp/$file"
  (cd "$tmp" && grep " $file\$" sums | sha256sum -c -)
  mkdir -p "$NODE_ROOT"
  tar -xJf "$tmp/$file" -C "$NODE_ROOT" --strip-components=1
  rm -rf "$tmp"
fi

# Passwords are generated here and only ever written to .env.
owner_password=$(openssl rand -hex 24)
app_password=$(openssl rand -hex 24)
(cd /tmp && pg <<SQL
create role clf_owner login createrole password '$owner_password';
create database campus_lost_found owner clf_owner;
SQL
)

umask 027
cat > .env <<ENV
APP_ENV=production
APP_URL=https://$DOMAIN
PORT=$PORT
TRUST_PROXY=true
DATABASE_ADMIN_URL=postgres://clf_owner:$owner_password@127.0.0.1:5432/campus_lost_found
DATABASE_URL=postgres://clf_app:$app_password@127.0.0.1:5432/campus_lost_found
UPLOAD_DIR=$DATA_DIR/uploads
BACKUP_DIR=/www/backup/campus-lost-found
NODE_DIR=$NODE_ROOT/bin
SERVICE_NAME=$SERVICE
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM=Campus Lost and Found <no-reply@elkyoubi.com>
ENV
umask 022

id campuslf >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin campuslf
mkdir -p "$DATA_DIR/uploads"
chown -R campuslf:campuslf "$DATA_DIR"
chown root:campuslf .env
chmod 640 .env

cat > "/etc/systemd/system/$SERVICE.service" <<UNIT
[Unit]
Description=Campus Lost and Found API
After=network.target postgresql.service

[Service]
User=campuslf
WorkingDirectory=$APP_DIR
ExecStart=$NODE_ROOT/bin/node server/index.ts
Restart=on-failure
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable "$SERVICE"

bash scripts/deploy.sh
echo SETUP-DONE
