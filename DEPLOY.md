# Deployment

A push to `main` runs CI, then `.github/workflows/deploy.yml` connects to the server over SSH, fast-forwards the checkout, runs `scripts/deploy.sh` and checks `/` and `/login`.

## One-time setup

### 1. Supabase
- Run migrations `0010`, `0011` and `0012` in the SQL Editor (after `0001` to `0009`), `0012` before deploying the code that uses it.
- Authentication → URL Configuration: set Site URL to `https://YOUR_DOMAIN` and add the redirect URLs `https://YOUR_DOMAIN/auth/callback` and `https://YOUR_DOMAIN/reset-password`.
- If `seed.sql` was ever run, delete the two demo accounts.

### 2. Server
Requires git and Node.js 20.19 or newer.

```bash
git clone <repository-url> /www/wwwroot/YOUR_DOMAIN
cd /www/wwwroot/YOUR_DOMAIN
cp .env.example .env   # then fill in the URL and the anon key
bash scripts/deploy.sh
```

A private repository needs a read-only deploy key on the server.

### 3. Web server (aaPanel / nginx)
Create a new site for the domain, enable SSL, set the site root to `/www/wwwroot/YOUR_DOMAIN/dist` and add to that site's config only:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

Back up the config first, then run `nginx -t` and reload. Do not restart. Check that the other sites on the server still respond.

The deploy script replaces the `dist` folder. If aaPanel keeps a `.user.ini` inside the site root, turn off "anti-cross-site (open_basedir)" for this site, or the folder cannot be rotated.

### 4. GitHub (Settings → Secrets and variables → Actions)
| Type | Name | Value |
| --- | --- | --- |
| Secret | `DEPLOY_HOST` | server address |
| Secret | `DEPLOY_USER` | SSH user |
| Secret | `DEPLOY_SSH_KEY` | private key for that user |
| Variable | `DEPLOY_PATH` | `/www/wwwroot/YOUR_DOMAIN` |
| Variable | `DEPLOY_URL` | `https://YOUR_DOMAIN` |

The deploy job is skipped while either variable is empty.
