# Tide Website Feedback Service (`server/feedback`)

Zero-dependency Node.js 22+ HTTP + SQLite service powering the public "意见与建议 / Feedback" board on `tide.gd306.cn/feedback.html`.

Completely independent from the optional `server/accounts` and `server/gateway` services; does not require user accounts, login, or external databases.

## Requirements

- Node.js >= 22 (uses built-in `node:http`, `node:sqlite`, `node:crypto`, `node:test`)

## Local Development & Single-Process Preview

Run the backend alongside the static `website/` directory on `http://127.0.0.1:8787`:

```sh
cd server/feedback
COOKIE_SECURE=false \
FEEDBACK_STATIC_DIR=../../website \
FEEDBACK_DB_PATH=/tmp/tide-feedback-dev.sqlite \
FEEDBACK_ADMIN_TOKEN=dev-local-token \
node src/main.mjs
```

Then open:
- Homepage: `http://127.0.0.1:8787/`
- Feedback page: `http://127.0.0.1:8787/feedback.html`

## Tests

```sh
npm test --prefix server/feedback
```

## Public API

- `GET /healthz` → `{ "ok": true }`
- `GET /api/feedback?platform=ALL|iOS|Android&kind=feature|bug|ux|other&sort=recent|top&q=&limit=40`
  - Returns `{ items, stats }` (public fields only; `contact` is never returned).
  - Sets `HttpOnly; SameSite=Lax; Path=/` anonymous voter cookie `tide_fb_vid` on first visit.
- `POST /api/feedback`
  - Body: `{ kind, platform, title, description, app_version, contact, website }`
  - Returns `201 { item, contact_saved }`. Private `contact` is stored in SQLite and excluded from public responses.
- `POST /api/feedback/:id/upvote`
  - Toggles upvote atomically using `tide_fb_vid` cookie (or IP hash fallback for cookie-less clients) and returns `{ id, upvotes, voted }`.

## Maintainer Admin API

Disabled by default (`503`) unless `FEEDBACK_ADMIN_TOKEN` is configured. Always keep `/api/admin/` blocked in Nginx and call over SSH/localhost when possible.

```sh
# List all feedback including private contact info
curl -H "Authorization: Bearer $FEEDBACK_ADMIN_TOKEN" \
  http://127.0.0.1:8787/api/admin/feedback

# Update status and add official developer reply
curl -X PATCH http://127.0.0.1:8787/api/admin/feedback/1 \
  -H "Authorization: Bearer $FEEDBACK_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"planned","admin_reply":"将在下个版本支持。"}'

# Hide spam without deleting
curl -X PATCH http://127.0.0.1:8787/api/admin/feedback/1 \
  -H "Authorization: Bearer $FEEDBACK_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"hidden":1}'

# Permanently delete an entry
curl -X DELETE http://127.0.0.1:8787/api/admin/feedback/1 \
  -H "Authorization: Bearer $FEEDBACK_ADMIN_TOKEN"
```

## Production Deployment Notes

1. Copy `.env.example` to `.env` on the server (never commit `.env` or `data/`) and set a strong 64-hex-char `FEEDBACK_HASH_SALT` plus optional `FEEDBACK_ADMIN_TOKEN`.
2. Start via `docker compose up -d` (binds `127.0.0.1:8787`) or systemd.
3. Back up your existing Nginx config, then integrate `deploy/nginx-feedback.conf` so Nginx serves `website/` statically and proxies `/api/feedback` with `proxy_set_header X-Real-IP $remote_addr;`.
