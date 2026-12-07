#!/usr/bin/env bash
# One-time nginx site for this app, behind Cloudflare (SSL mode Full). Adds one
# config file and reloads; no other site is touched.
#   bash scripts/nginx-site.sh example.com 5120
set -euo pipefail
cd "$(dirname "$0")/.."

DOMAIN=${1:?usage: nginx-site.sh DOMAIN PORT}
PORT=${2:?usage: nginx-site.sh DOMAIN PORT}
APP_DIR=$PWD
CONF=/www/server/panel/vhost/nginx/$DOMAIN.conf
SSL=/etc/ssl/campus-lost-found

[ ! -e "$CONF" ] || { echo "$CONF already exists" >&2; exit 1; }

# Cloudflare only needs some certificate on the origin in Full mode.
if [ ! -f "$SSL/server.crt" ]; then
  mkdir -p "$SSL"
  openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=$DOMAIN" \
    -keyout "$SSL/server.key" -out "$SSL/server.crt" 2>/dev/null
  chmod 600 "$SSL/server.key"
fi

# The visitor's address, so rate limits are per person and not per Cloudflare edge.
realip=$(for net in 173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 \
  141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 \
  198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22; do
  echo "    set_real_ip_from $net;"
done)

cat > "$CONF" <<NGINX
# Campus Lost and Found. Static app plus a Node API on 127.0.0.1:$PORT.
server {
    listen 80;
    listen 443 ssl;
    server_name $DOMAIN;

    ssl_certificate     $SSL/server.crt;
    ssl_certificate_key $SSL/server.key;

$realip
    real_ip_header CF-Connecting-IP;

    root $APP_DIR/dist;
    index index.html;
    client_max_body_size 6m;

    access_log /www/wwwlogs/$DOMAIN.log;
    error_log  /www/wwwlogs/$DOMAIN.error.log;

    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header X-Frame-Options "DENY" always;

    location ^~ /api/ {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
    }
    location ^~ /uploads/ {
        proxy_pass http://127.0.0.1:$PORT;
    }

    # E-mail link tokens stay out of the access log.
    location = /reset-password { access_log off; try_files /index.html =404; }
    location = /auth/callback  { access_log off; try_files /index.html =404; }

    location ^~ /assets/ { expires 30d; }

    location / { try_files \$uri \$uri/ /index.html; }
}
NGINX

if ! nginx -t; then
  rm -f "$CONF"
  echo "nginx rejected the config; removed it" >&2
  exit 1
fi
nginx -s reload
echo NGINX-DONE
