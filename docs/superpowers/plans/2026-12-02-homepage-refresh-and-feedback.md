# Tide Homepage Refresh & Feedback Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh the bilingual Tide homepage (`website/`) with recently shipped features (in-conversation contextual repair, purpose-based model routing, daily 5-minute practice, saved expressions, pause tiers) and ship a complete T-Cube-style "意见与建议 / Feedback" web page backed by a zero-dependency Node.js 22 + SQLite service (`server/feedback/`) plus CI checks.

**Architecture:** The static site in `website/` shares its CSS design tokens and `localStorage` keys (`tide-theme`, `tide-lang`) between `index.html` and a new `feedback.html`. A standalone, zero-dependency Node.js 22 HTTP + `node:sqlite` (WAL) service in `server/feedback/` implements the `/api/feedback` public board and `/api/admin/feedback` maintainer endpoints, plus an optional static-file serving mode for local end-to-end testing. A permanent check script (`tools/check_website.mjs`) and a new GitHub Actions job keep frontend syntax, bilingual key parity, and backend tests verified continuously.

**Tech Stack:** Static HTML5 / CSS3 / Vanilla ES6 JS (`website/`), Node.js >= 22 ESM (`node:http`, `node:sqlite`, `node:crypto`, `node:test`), SQLite WAL, Docker / Nginx templates, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-02-homepage-refresh-and-feedback-design.md`

## Global Constraints

- Display brand: `Tide` in English, `潮语` in Chinese; retain internal `TideEnglish` / `cn.gd306.tideenglish` / `TIDE_ENGLISH_*` untouched.
- Zero third-party npm runtime dependencies in `server/feedback/` (Node.js >= 22 built-ins only).
- Do not modify `mobile/ios`, `mobile/android`, `server/accounts`, `server/gateway`, `README.md`, or `README-CN.md`.
- Do not deploy to production servers or commit real admin tokens, database files, or logs.
- Public API responses (`GET /api/feedback`, `POST /api/feedback`, `POST /api/feedback/:id/upvote`) must never expose `contact`, raw IP, or voter hash.
- Cross-page browser storage keys must be `tide-theme`, `tide-lang`, and `tide-feedback-draft-v1`.
- All user-supplied text rendered in DOM must use `textContent` (never `innerHTML`).

## Review Focus

- Searching `q=%` or `q=_` or CJK substrings must perform literal case-insensitive substring matching (SQL `LIKE` wildcards escaped), not match all rows.
- Malformed JSON or bodies exceeding 32 KiB on `POST /api/feedback` must return `400`/`413` JSON errors cleanly without crashing or leaking open streams.
- Spoofed `X-Real-IP` / `X-Forwarded-For` headers when `TRUST_PROXY=false` (or from non-loopback peers) must be ignored for rate limiting and IP-fallback voting.
- Hiding (`hidden=1`) or deleting an item via admin API must immediately exclude it from public `GET`, decrement `stats`, and cause `POST /api/feedback/:id/upvote` to return `404`.
- Optional static serving (`FEEDBACK_STATIC_DIR`) must block path traversal (`/../`, `/%2e%2e/`, null bytes) with `403`/`404` and never read outside the configured directory.

---

## File Structure

- `server/feedback/package.json` — Package manifest (`"type": "module"`, Node >= 22, `start`/`test` scripts, zero dependencies)
- `server/feedback/.env.example` — Documented runtime environment variables (synthetic placeholders only)
- `server/feedback/.gitignore` — Ignore local `data/` SQLite files and `.env`
- `server/feedback/src/config.mjs` — Parse and validate environment variables into an immutable config object
- `server/feedback/src/db.mjs` — SQLite WAL schema initialization, public/admin CRUD, literal-escaped search, stats aggregation, atomic upvote toggle
- `server/feedback/src/app.mjs` — HTTP router, rate limiter, loopback-guarded `X-Real-IP` extraction, `tide_fb_vid` cookie / IP-fallback voter identity, honeypot, Bearer `timingSafeEqual` admin auth, optional safe static serving
- `server/feedback/src/main.mjs` — Process entrypoint and graceful `SIGINT`/`SIGTERM` shutdown
- `server/feedback/tests/feedback.test.mjs` — Complete automated unit + live local HTTP test suite covering every public/admin contract and all 5 Review Focus cases
- `server/feedback/Dockerfile`, `server/feedback/compose.yaml`, `server/feedback/deploy/nginx-feedback.conf`, `server/feedback/README.md` — Deployment templates & operations docs
- `website/index.html`, `website/app.js`, `website/style.css` — Homepage feature updates, interactive repair preview card, desktop/mobile/footer links to `feedback.html`
- `website/feedback.html`, `website/feedback.css`, `website/feedback.js` — Standalone bilingual feedback workbench matching `tcube.gd306.cn` with Tide's `ALL / iOS / Android` platforms and offline degraded state
- `tools/check_website.mjs` — Permanent verification script for JS syntax, i18n key coverage/parity, and relative link/asset integrity
- `.github/workflows/checks.yml` — Add `website-and-feedback` CI job running `tools/check_website.mjs` and `server/feedback` tests

---

### Task 1: Standalone Feedback Backend (`server/feedback/`)

**Files:**
- Create: `server/feedback/package.json`
- Create: `server/feedback/.env.example`
- Create: `server/feedback/.gitignore`
- Create: `server/feedback/src/config.mjs`
- Create: `server/feedback/src/db.mjs`
- Create: `server/feedback/src/app.mjs`
- Create: `server/feedback/src/main.mjs`
- Create: `server/feedback/Dockerfile`
- Create: `server/feedback/compose.yaml`
- Create: `server/feedback/deploy/nginx-feedback.conf`
- Create: `server/feedback/README.md`
- Test: `server/feedback/tests/feedback.test.mjs`

**Interfaces:**
- Produces:
  - `loadConfig(env = process.env)` in `server/feedback/src/config.mjs` returning `{ host, port, dbPath, hashSalt, hashSaltEphemeral, adminToken, trustProxy, cookieSecure, staticDir, submitLimit10m, submitLimit1h, upvoteLimit1m }`
  - `createFeedbackStore(dbPath)` in `server/feedback/src/db.mjs` returning `{ listPublic({ platform, kind, sort, q, limit, voterHash }), createItem({ kind, platform, title, description, appVersion, contact }), toggleUpvote(itemId, voterHash), listAdmin({ status, includeHidden, limit }), updateAdmin(itemId, { status, adminReply, hidden }), deleteItem(itemId), getStats(), close() }`
  - `createFeedbackApp({ store, config, now })` in `server/feedback/src/app.mjs` returning a Node `http.Server` (not yet listening) with `.close()` and HTTP endpoints:
    - `GET /healthz` -> `200 { ok: true }`
    - `GET /api/feedback` -> `200 { items, stats }` + sets `tide_fb_vid` cookie when missing
    - `POST /api/feedback` -> `201 { item, contact_saved }` (or `200 { ok: true, ignored: true, contact_saved: false }` for honeypot)
    - `POST /api/feedback/:id/upvote` -> `200 { id, upvotes, voted }`
    - `GET /api/admin/feedback`, `PATCH /api/admin/feedback/:id`, `DELETE /api/admin/feedback/:id`

- [ ] **Step 1: Scaffold package manifest, ignore rules, and `.env.example`**

Create `server/feedback/package.json` (`"name": "@tide-english/feedback"`, `"type": "module"`, `"engines": { "node": ">=22" }`, scripts `start` and `test: "node --test tests/*.test.mjs"`), `server/feedback/.gitignore` (`data/\n*.sqlite*\n.env\n`), and `server/feedback/.env.example` with all config vars documented using synthetic values.

- [ ] **Step 2: Write the failing test suite in `server/feedback/tests/feedback.test.mjs`**

Write tests using `node:test` and `node:assert/strict` with ephemeral `:memory:` SQLite and `server.listen(0, '127.0.0.1')` covering:
1. `healthz_and_empty_list_sets_voter_cookie`: `GET /healthz` returns `200 { ok: true }`; first `GET /api/feedback` returns empty `items`, zeroed `stats` (`total, bug, feature, ux, other, all_platform, ios, android`), and sets `Set-Cookie: tide_fb_vid=...; HttpOnly; SameSite=Lax; Path=/`.
2. `submit_validation_and_private_contact_isolation`: rejects `title` `< 2` (`400 title_too_short`), `> 120` (`400 title_too_long`), `description` `< 5` (`400 description_too_short`), `> 4000` (`400 description_too_long`), invalid `kind`/`platform` (`400 invalid_input`); valid `POST` with `contact: "me@example.com"` returns `201 { item, contact_saved: true }` where `item` has no `contact` key, and subsequent `GET /api/feedback` omits `contact` while updating `stats`.
3. `honeypot_silently_ignores_bots`: `POST` with non-empty `website` returns `200 { ok: true, ignored: true, contact_saved: false }` and does not insert a row.
4. `upvote_cookie_and_ip_fallback_idempotency`:
   - Browser with `tide_fb_vid` cookie from `GET` toggles `voted: true` (`upvotes: 1`) then `voted: false` (`upvotes: 0`), and a second browser with a different cookie can vote independently from the same IP.
   - Cookie-less client calling `POST /api/feedback/:id/upvote` twice does NOT receive a new `tide_fb_vid` cookie; first call votes (`upvotes: 1, voted: true`), second call cancels (`upvotes: 0, voted: false`) rather than double-voting; cookie-less `GET` reflects `voted` via IP hash.
5. `filter_sort_and_literal_wildcard_search` (Review Focus #1): filters by `platform=iOS`, `kind=bug`, sorts by `top` vs `recent`; searching `q=%` or `q=_` matches only items literally containing `%`/`_` (not all rows), and searching CJK substring matches accurately.
6. `malformed_json_and_oversized_body` (Review Focus #2): invalid JSON returns `400 { error: "invalid_json" }`; body `> 32 KiB` returns `413 { error: "payload_too_large" }`.
7. `rate_limiting_and_proxy_header_spoofing` (Review Focus #3): with `TRUST_PROXY=false`, varying `X-Real-IP` and `X-Forwarded-For` headers still hits `429 { error: "rate_limited" }` after `submitLimit10m` submissions; with `TRUST_PROXY=true` over loopback, distinct `X-Real-IP` values have independent buckets while `X-Forwarded-For` alone is ignored.
8. `admin_auth_reply_hide_delete_and_stats_sync` (Review Focus #4): without `adminToken` returns `503`; wrong Bearer token returns `401`; valid Bearer token sees `contact` in `GET /api/admin/feedback`; `PATCH` updates `status`, sets `admin_reply` + `admin_reply_at` (visible in public `GET`), clears `admin_reply_at` when emptied; setting `hidden: 1` removes item from public `GET`, decrements `stats`, and makes `POST /api/feedback/:id/upvote` return `404`; `DELETE` removes row permanently.
9. `static_serving_and_path_traversal_guard` (Review Focus #5): when `staticDir` is set to a temp dir containing `index.html`, `GET /` serves `index.html` (`200`), while `/../package.json` and `/%2e%2e/secret.txt` return `403`/`404`.

- [ ] **Step 3: Run test suite to verify it fails**

Run: `npm test --prefix server/feedback`
Expected: FAIL (`ERR_MODULE_NOT_FOUND` for `../src/app.mjs` / `../src/db.mjs`).

- [ ] **Step 4: Implement `config.mjs`, `db.mjs`, `app.mjs`, and `main.mjs`**

- `server/feedback/src/config.mjs`: Export `loadConfig(env = process.env)`. Parse booleans (`TRUST_PROXY`, `COOKIE_SECURE`), positive integers (`PORT`, rate limits), optional `FEEDBACK_STATIC_DIR` (resolved via `path.resolve`), optional `FEEDBACK_ADMIN_TOKEN`, and `FEEDBACK_HASH_SALT` (generate 32 random bytes with `hashSaltEphemeral: true` when unset).
- `server/feedback/src/db.mjs`: Export `createFeedbackStore(dbPath)`. Create parent directory when `dbPath !== ':memory:'`, open `new DatabaseSync(dbPath)`, enable `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`, create `feedback_items` and `feedback_votes` tables + indexes (`idx_feedback_visible_created`, `idx_feedback_visible_upvotes`). Escape `%`, `_`, `\` in `q` using `ESCAPE '\'` for literal case-insensitive matching (`LOWER(title) LIKE ? ESCAPE '\' OR LOWER(description) LIKE ? ESCAPE '\'`). Wrap `toggleUpvote` in a transaction (`BEGIN IMMEDIATE ... COMMIT` with rollback on error) and recompute exact count from `feedback_votes` or update atomically.
- `server/feedback/src/app.mjs`: Export `createFeedbackApp({ store, config, now = () => Date.now() })`. Implement:
  - Loopback check (`127.0.0.1`, `::1`, `::ffff:127.0.0.1`) so `X-Real-IP` is trusted ONLY when `config.trustProxy && isLoopback(req.socket.remoteAddress)`. Never read `X-Forwarded-For`.
  - Cookie parsing for `tide_fb_vid` (validate `/^[a-f0-9]{32}$/`); issue `Set-Cookie` on `GET /api/feedback` and `POST /api/feedback` if missing, never on cookie-less `POST .../upvote`.
  - Voter hash: `HMAC-SHA256(config.hashSalt, vid ? "vid:" + vid : "ip:" + ip)`.
  - Sliding-window in-memory rate limiter using `now()` for submit (`10m` and `1h` windows) and upvote (`1m` window), pruning expired timestamps.
  - Constant-time Bearer token check (`crypto.timingSafeEqual` on SHA-256 digests so lengths never leak).
  - Safe static serving when `config.staticDir` is configured: decode URI safely, reject null bytes and resolved paths not inside `realStaticDir + path.sep` (or equal to `realStaticDir`).
  - Security headers (`X-Content-Type-Options: nosniff`, `Cache-Control: no-store` for `/api/*`).
- `server/feedback/src/main.mjs`: Boot store + server, warn once to stderr if `hashSaltEphemeral`, listen on `config.host:config.port`, handle `SIGINT`/`SIGTERM`.

- [ ] **Step 5: Run tests to verify all pass**

Run: `npm test --prefix server/feedback`
Expected: PASS (all 9 tests pass with 0 failures).

- [ ] **Step 6: Add deployment templates and operations README**

Create `server/feedback/Dockerfile` (Node 22 Alpine, non-root user, volume `/data`), `server/feedback/compose.yaml`, `server/feedback/deploy/nginx-feedback.conf` (matching `server/accounts/deploy/nginx.conf` style: serves `website/` statically, proxies `/api/feedback` with `proxy_set_header X-Real-IP $remote_addr;`, blocks `/api/admin/` externally by default with commented allowlist/CDN `set_real_ip_from` examples), and `server/feedback/README.md`.

- [ ] **Step 7: Commit Task 1**

```bash
git add server/feedback
git commit -m "feat(server): add standalone zero-dependency feedback service"
```

---

### Task 2: Refresh Homepage Content & Navigation (`website/index.html`, `app.js`, `style.css`)

**Files:**
- Modify: `website/index.html`
- Modify: `website/app.js`
- Modify: `website/style.css`

**Interfaces:**
- Consumes: `feedback.html` relative URL (implemented in Task 3), existing CSS variables and `tide-theme` / `tide-lang` storage keys.
- Produces: Updated `website/index.html` with bilingual copy keys in `website/app.js`, interactive `[data-repair-demo]` widget, desktop `<nav>` + mobile `.mobile-feedback-link` (`<= 1024px`) + `.download-support` + `.footer-links` feedback links, shared `.footer-links` & `.mobile-feedback-link` styles in `website/style.css` reused by `feedback.html`.

- [ ] **Step 1: Update navigation, mobile feedback trigger, download support, and footer in `website/index.html`**

- Add `<a href="feedback.html"><span data-i18n="navFeedback">意见反馈</span></a>` to `<header> <nav>`.
- Add a compact mobile-only icon link `<a class="mobile-feedback-link" href="feedback.html" data-i18n-aria="navFeedback" aria-label="意见反馈" title="意见反馈">...</a>` inside `.nav-actions` (hidden on desktop `> 1024px`, visible on `<= 1024px`).
- Add feedback link to `.download-support` and convert `.footer-top` right link into `.footer-links` with `feedback.html` ("意见与建议 →") and `https://www.gd306.cn/`.
- Bump asset cache query strings to `?v=20261202-1`.

- [ ] **Step 2: Update Hero, Bento cards, interactive Repair Preview, Architecture Matrix, Details Accordion, and FAQs in `website/index.html`**

- Hero: update `heroDesc` and `captionTalk` to include in-conversation correction & guided repeat-after-me plus purpose-based model selection.
- Bento 1 (Voice & Dialogue): update description and list items to highlight 5/10/20/30s configurable pause tiers, choice between native real-time voice and on-device speech recognition + offline TTS, and tap-to-lookup.
- New Bento (Span 12, `repair-bento`):
  - Copy side: eyebrow `REPAIR & PRACTICE`, headline for in-conversation correction & guided rehearsal, concise description + 3 bullets (automatic single-focus correction & repeat invitation with skip/equivalent phrasing, context-preserving Correction Book with recall-first review + Daily 5-min Practice & Saved Expressions, assisted vs independent mastery evidence).
  - Visual side: interactive `[data-repair-demo]` card with 3 clickable step tabs (`纠正示范 / Model`, `当场重说 / Repeat`, `存入纠错本 / Saved`) showing a realistic bilingual example (e.g. `"I go to Kyoto yesterday."` → `"I went to Kyoto yesterday."`, equivalent retry `"Yesterday I went to Kyoto."` accepted as assisted rehearsal, saved with context snippet & skip option).
- Bento 2 (Quick Translation): note that vocabulary lookup & quick translation can use a dedicated Vocabulary Model without affecting mastery stats.
- Bento 4 (Local-First, Multi-Model & BYOK): update the 4 sub-cards to cover multi-config management & separate Voice/Vocabulary models, per-provider key & AI consent isolation, zero-login start, and portable JSON backups (including conversations, vocabulary, saved expressions & corrections, excluding keys & model configs).
- Architecture Matrix (6 cards):
  1. `WebRTC / WS` — OpenAI · Gemini · GLM (native real-time audio with preserved turn boundaries)
  2. `Device Voice` — DeepSeek & Custom (on-device recognition + offline TTS, 5–30s pause tiers)
  3. `Routing` — Purpose-Based Models (separate Voice Call & Vocabulary models, follow-default or pinned)
  4. `Repair` — Contextual Correction & Repeat (gentle in-dialogue rehearsal + context-rich Correction Book)
  5. `Practice` — Daily 5-Min & 11 Languages (daily review plan, saved expressions, bilingual history search)
  6. `Verified` — Shared Contracts & Recovery (Swift 6 & Kotlin Compose parity, atomic archive recovery)
- Technical Accordion (3 panels): update details on native vs device voice path selection & pause tiers, local sandbox + correction snapshot invalidation on edit/delete, and open-source boundaries.
- FAQ: add Q&A on separate voice/vocabulary model routing and on whether in-conversation repair interrupts chat or acts as pronunciation scoring (total 6 concise FAQs).

- [ ] **Step 3: Update `website/app.js` translations and wire interactive Repair Demo + `data-i18n-aria`**

- Sync every `data-i18n`, `data-i18n-alt`, and `data-i18n-aria` key in `translations` for both `zh` and `en`.
- Add `[data-repair-demo]` tab controller (click + ArrowLeft/ArrowRight keyboard support) updating the active state panel cleanly.
- Extend `setLanguage` to update `[data-i18n-aria]` (`aria-label` + `title`) and sync active repair demo copy.

- [ ] **Step 4: Add styles in `website/style.css`**

- Add `.repair-bento` and `.repair-demo` styles (matching dark/light tokens, spotlight hover, accessible contrast, `<= 1024px` single-column stack).
- Add `.mobile-feedback-link` (hidden by default, `display: inline-flex` inside `@media (max-width: 1024px)`, compact `34px` height inside `@media (max-width: 640px)`).
- Add `.footer-links` flex layout (shared by `index.html` and `feedback.html`).

- [ ] **Step 5: Verify syntax**

Run: `node --check website/app.js`
Expected: Exits 0 with no output.

- [ ] **Step 6: Commit Task 2**

```bash
git add website/index.html website/app.js website/style.css
git commit -m "feat(web): refresh homepage features and add feedback navigation"
```

---

### Task 3: Standalone Feedback Page (`website/feedback.html`, `feedback.css`, `feedback.js`)

**Files:**
- Create: `website/feedback.html`
- Create: `website/feedback.css`
- Create: `website/feedback.js`

**Interfaces:**
- Consumes:
  - `website/style.css` CSS custom properties, `.site-header`, `.site-footer`, `.footer-links`, `.mobile-feedback-link`, `.button`
  - `localStorage` keys `tide-theme`, `tide-lang`, `tide-feedback-draft-v1`
  - Backend HTTP endpoints from Task 1 (`GET /api/feedback`, `POST /api/feedback`, `POST /api/feedback/:id/upvote`)
- Produces: Complete bilingual feedback page reachable at `feedback.html` with `ALL / iOS / Android` platforms, smart duplicate suggestions, templates/quick tags, draft auto-save, community wall, and offline/unavailable degraded state.

- [ ] **Step 1: Create `website/feedback.html`**

Mirror `tcube.gd306.cn/feedback.html` layout and semantic landmarks, adapted for Tide:
- Head: canonical `https://tide.gd306.cn/feedback.html`, pre-paint theme script reading `?theme=` and `localStorage.getItem("tide-theme")`, loads `style.css?v=20261202-1`, `feedback.css?v=20261202-1`, `feedback.js?v=20261202-1`.
- Header: brand linking to `./`, nav links (`./#experience`, `./#themes`, `./#architecture`, `./#install`, and active `feedback.html`), theme switcher, language toggle, GitHub link (`https://github.com/gd0306/tide`), CTA button (`./#install`).
- Hero: badge, title, subtitle, and `.fb-stats-strip` with `#stat-total`, `#stat-feature`, `#stat-bug`, and platform counts `iOS` (`#stat-ios`), `Android` (`#stat-android`), `ALL` (`#stat-all`).
- Workbench left column (composer):
  - Draft auto-save badge + clear button
  - Honeypot `#fb-website`
  - Category radio grid (`feature`, `bug`, `ux`, `other`)
  - Platform segmented control (`ALL`, `iOS`, `Android`) with `#platform-detect-pill`
  - Title input (`maxlength="120"`) + counter + `#similar-box` / `#similar-list`
  - Description textarea (`maxlength="4000"`) + counter + `#smart-chips`
  - Optional version/environment input (`#fb-version`, `maxlength="32"`) + optional private contact input (`#fb-contact`, `maxlength="160"`) + privacy lock note
  - Alert region `#form-alert`, submit button `#btn-submit` with spinner, shortcut hint `#shortcut-hint`
- Workbench right column (community wall):
  - Filter pills (`any`, `ALL`, `iOS`, `Android`), sort tabs (`recent`, `top`), search input `#fb-search`, kind select `#filter-kind`
  - Feed container `#feedback-list` (with skeleton placeholders), empty state `#feedback-empty`, and **offline/unavailable state** `#feedback-error` (hidden by default; links to `https://github.com/gd0306/tide/issues` + retry button `#btn-retry-feed`).
- Footer: brand (`./`), `.footer-links` (`返回官网 →`, `GitHub Issues ↗`, `gd306.cn ↗`), copyright `© 2026 gd306 · 潮语 Tide · MIT License` and ICP link.

- [ ] **Step 2: Create `website/feedback.css`**

Adapt T-Cube's glassmorphic feedback styles to `website/style.css` tokens (`html[data-theme="light"]` overrides for light-mode badge contrast, platform dots for `ios` / `android` / `all`, `#feedback-error` styling, responsive `<= 980px` and `<= 640px` breakpoints, `prefers-reduced-motion` support).

- [ ] **Step 3: Create `website/feedback.js`**

Implement complete bilingual (`zh`/`en`) interactive logic:
- Theme sync (`tide-theme`, `?theme=` query param, keyboard radio navigation, indicator positioning).
- Language sync (`tide-lang`, `?lang=` query param, updating all `[data-fb-i18n]` elements, placeholders, smart chips, feed, and relative timestamps).
- Platform auto-detection: detect iOS (`iphone|ipad|ipod` or `MacIntel` with `maxTouchPoints > 1`) -> `iOS`, Android -> `Android`, otherwise `ALL`; only show `#platform-detect-pill` when `iOS` or `Android` is detected and currently selected.
- Tide-tailored bilingual templates, placeholders, and quick tags (`语音通话`, `纠错重说`, `模型配置`, `字幕/翻译`, `备份迁移`, `主题显示`, `停顿等待`, `纠错本`, `词汇复习`, `安装部署`, etc.).
- Draft auto-save (`tide-feedback-draft-v1`), local CJK 2-gram + token similarity matching, form validation, `POST /api/feedback` submission with `429` and field-specific error handling, `POST /api/feedback/:id/upvote` optimistic/confirmed toggle, `GET /api/feedback` filter/sort/debounced search.
- Explicit error state handling: when `GET /api/feedback` fails (network or non-2xx), show `#feedback-error` instead of `#feedback-empty`, and wire `#btn-retry-feed`.
- DOM safety: render all item fields (`title`, `description`, `app_version`, `admin_reply`, etc.) exclusively via `textContent`.

- [ ] **Step 4: Verify JS syntax**

Run: `node --check website/feedback.js`
Expected: Exits 0 with no output.

- [ ] **Step 5: Commit Task 3**

```bash
git add website/feedback.html website/feedback.css website/feedback.js
git commit -m "feat(web): add Tide feedback and suggestions page"
```

---

### Task 4: Website Checker Script, CI Workflow & Local End-to-End Verification

**Files:**
- Create: `tools/check_website.mjs`
- Modify: `.github/workflows/checks.yml`

**Interfaces:**
- Consumes: `website/{index.html,feedback.html,app.js,feedback.js,style.css,feedback.css}` and `server/feedback/package.json`.
- Produces: Reusable `node tools/check_website.mjs` CLI (exit 0 on pass, non-zero with clear diagnostics on failure) and CI job `website-and-feedback` in `.github/workflows/checks.yml`.

- [ ] **Step 1: Write `tools/check_website.mjs`**

Implement checks (Node.js 22 built-ins only, run from repo root):
1. Run `node --check` on `website/app.js` and `website/feedback.js`.
2. Parse `website/index.html` for all `data-i18n`, `data-i18n-alt`, `data-i18n-aria` keys and verify each exists in `website/app.js`'s `translations` object with non-empty `zh` and `en` strings.
3. Parse `website/feedback.html` for all `data-fb-i18n` keys and verify each exists in `website/feedback.js`'s `i18n.zh` and `i18n.en` objects as non-empty strings.
4. Verify all local `href`/`src` references in `website/index.html` and `website/feedback.html` (excluding `http:`, `https:`, `#`, `mailto:`) resolve to existing files inside `website/`.
5. Verify both pages share `tide-theme` and `tide-lang` (no stray `tcube-` storage keys).

- [ ] **Step 2: Run `tools/check_website.mjs` and verify it passes**

Run: `node tools/check_website.mjs`
Expected: Prints summary of checked files/keys and exits 0.

- [ ] **Step 3: Add `website-and-feedback` job to `.github/workflows/checks.yml`**

Add a lightweight Ubuntu 24.04 + Node 22 job (matching existing pinned `actions/checkout` and `actions/setup-node` SHAs in `.github/workflows/checks.yml`, `timeout-minutes: 10`) running:
- `node tools/check_website.mjs`
- `npm test --prefix server/feedback`

- [ ] **Step 4: Run full offline verification & local E2E smoke check**

1. Run `node tools/check_website.mjs` -> PASS.
2. Run `npm test --prefix server/feedback` -> PASS.
3. Run existing root tool tests (`python3 -m unittest discover -s tools/tests -t .`) -> PASS.
4. Start a temporary local `server/feedback` instance pointed at a `/tmp` SQLite file with `FEEDBACK_STATIC_DIR=website COOKIE_SECURE=false FEEDBACK_ADMIN_TOKEN=synthetic-local-token`, verify via HTTP:
   - `GET /` and `GET /feedback.html` return `200` HTML
   - `GET /api/feedback` returns `200` + `tide_fb_vid` cookie
   - `POST /api/feedback` submits an item with `contact`, returns `201` without leaking `contact`
   - `POST /api/feedback/1/upvote` toggles upvote cleanly
   - `PATCH /api/admin/feedback/1` adds a developer reply and status `planned`, reflected in public `GET /api/feedback`
   Then stop the temporary server and delete the temporary `/tmp` SQLite file so the workspace remains completely clean.

- [ ] **Step 5: Commit Task 4**

```bash
git add tools/check_website.mjs .github/workflows/checks.yml
git commit -m "ci(web): add website consistency checks and feedback service tests"
```
