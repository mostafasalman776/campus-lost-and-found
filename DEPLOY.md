# Deployment (aaPanel VPS, nginx)

The server hosts other projects. Everything here is additive: a new site, a new database, a new service. Do not edit other sites' configs, do not change the default Node version, and never restart nginx.

A push to `main` runs CI, then `.github/workflows/deploy.yml` connects over SSH, fast-forwards the checkout, runs `scripts/deploy.sh` and checks `/api/health`, `/` and `/login`.

## What runs where

| Part | Served by |
| --- | --- |
| Web app (`dist/`) | nginx, static files |
| `/api/` and `/uploads/` | Node service on `127.0.0.1:PORT` |
| Data | PostgreSQL database `campus_lost_found` |
| Photos | `UPLOAD_DIR`, outside the repository |

## One-time setup

### 1. Check what is already there
```bash
ss -ltnp | grep -E ':(3001|5432)\b'   # pick another PORT if 3001 is taken
psql --version                        # PostgreSQL 16 or newer
```
Install PostgreSQL from the aaPanel App Store only if the server has none. Firewall changes are yours to make; neither the database nor the API needs a public port.

### 2. Database
As the `postgres` superuser, once. Type your own password; keep it for `.env`.
```sql
create role clf_owner login createrole password 'PASTE_OWNER_PASSWORD';
create database campus_lost_found owner clf_owner;
```
The migrations create the roles `anon`, `authenticated`, `service_role` and `clf_app`. Roles are shared by the whole PostgreSQL cluster. If another project already created `anon`, `authenticated` or `service_role`, also run `grant authenticated to clf_owner with admin option;`.

### 3. Code and settings
Node 24 is required. If the server's default Node is older, install 24 beside it (aaPanel Node version manager or a tarball) and set `NODE_DIR` to its `bin` folder.

```bash
git clone <repository-url> /www/wwwroot/YOUR_DOMAIN
cd /www/wwwroot/YOUR_DOMAIN
cp .env.example .env
nano .env
# A user of its own: other sites on the server run as www and must not read .env.
useradd --system --no-create-home --shell /usr/sbin/nologin campuslf
mkdir -p /www/wwwdata/campus-lost-found/uploads
chown -R campuslf:campuslf /www/wwwdata/campus-lost-found
chown root:campuslf .env && chmod 640 .env
```
A private repository needs a read-only deploy key on the server.

`.env` on the server (you paste the secrets, they are never committed):
```ini
APP_ENV=production
APP_URL=https://YOUR_DOMAIN
PORT=3001
TRUST_PROXY=true
DATABASE_ADMIN_URL=postgres://clf_owner:OWNER_PASSWORD@127.0.0.1:5432/campus_lost_found
DATABASE_URL=postgres://clf_app:APP_PASSWORD@127.0.0.1:5432/campus_lost_found
UPLOAD_DIR=/www/wwwdata/campus-lost-found/uploads
BACKUP_DIR=/www/backup/campus-lost-found
SMTP_HOST=...
SMTP_PORT=587
SMTP_USER=...
SMTP_PASSWORD=...
MAIL_FROM=...
# NODE_DIR=/www/server/nodejs/v24.x.x/bin
```
`APP_URL` must be exactly the address people open (with or without `www`), otherwise every sign-in is refused. URL-encode special characters in the database passwords. `clf_app` gets the password from `DATABASE_URL` the first time it is created; to change it later use `alter role clf_app password '...'`.

### 4. Service
Create `/etc/systemd/system/campus-lost-found.service` (adjust the paths):
```ini
[Unit]
Description=Campus Lost and Found API
After=network.target postgresql.service

[Service]
User=campuslf
WorkingDirectory=/www/wwwroot/YOUR_DOMAIN
ExecStart=/usr/bin/node server/index.ts
Restart=on-failure
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```
Use the Node 24 binary in `ExecStart`. Then:
```bash
systemctl daemon-reload
systemctl enable campus-lost-found
bash scripts/deploy.sh
```
If the SSH deploy user is not root, allow it this one command in `visudo`:
```
deployuser ALL=(root) NOPASSWD: /usr/bin/systemctl restart campus-lost-found
```

### 5. nginx (new site only)
Create a new site for the domain in aaPanel, enable SSL, set the site root to `/www/wwwroot/YOUR_DOMAIN/dist`. Back up that site's config file, then add inside its `server` block:

```nginx
client_max_body_size 6m;

# ^~ keeps aaPanel's own *.jpg / *.png rules from catching uploads.
location ^~ /api/ {
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
}
location ^~ /uploads/ {
    proxy_pass http://127.0.0.1:3001;
}

# E-mail link tokens stay out of the access log.
location = /reset-password { access_log off; try_files /index.html =404; }
location = /auth/callback  { access_log off; try_files /index.html =404; }

location / {
    try_files $uri $uri/ /index.html;
}
```
```bash
nginx -t && nginx -s reload    # reload only, never restart
```
Then check that the other sites on the server still respond.

The deploy script replaces the `dist` folder. If aaPanel keeps a `.user.ini` inside the site root, turn off "anti-cross-site (open_basedir)" for this site, or the folder cannot be rotated.

### 6. Student Affairs admin
Register in the app, confirm the e-mail, then:
```bash
cd /www/wwwroot/YOUR_DOMAIN && npm run make-admin -- someone@example.com
```

### 7. Daily backup
`crontab -e` (or aaPanel Cron):
```
30 3 * * * bash /www/wwwroot/YOUR_DOMAIN/scripts/backup.sh >> /var/log/campus-backup.log 2>&1
```
It writes a `pg_dump` and an archive of the photos to `BACKUP_DIR` and keeps 14 days. Run it once by hand and check the files. To restore:
```bash
pg_restore --clean --if-exists -d "postgres://clf_owner@127.0.0.1:5432/campus_lost_found" db-YYYY-MM-DD.dump
```

### 8. GitHub (Settings, Secrets and variables, Actions)
| Type | Name | Value |
| --- | --- | --- |
| Secret | `DEPLOY_HOST` | server address |
| Secret | `DEPLOY_USER` | SSH user |
| Secret | `DEPLOY_SSH_KEY` | private key for that user |
| Variable | `DEPLOY_PATH` | `/www/wwwroot/YOUR_DOMAIN` |
| Variable | `DEPLOY_URL` | `https://YOUR_DOMAIN` |

The deploy job is skipped while either variable is empty.
