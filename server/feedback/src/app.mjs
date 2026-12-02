import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { VALID_KINDS, VALID_PLATFORMS, VALID_STATUSES } from './db.mjs';

const MAX_BODY_BYTES = 32 * 1024;
const VID_COOKIE_NAME = 'tide_fb_vid';
const VID_PATTERN = /^[a-f0-9]{32}$/;

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
});

function isLoopbackAddress(addr) {
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function getClientIp(req, trustProxy) {
  const peer = req.socket?.remoteAddress || '127.0.0.1';
  if (trustProxy && isLoopbackAddress(peer)) {
    const realIp = req.headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim().length > 0 && realIp.trim().length <= 64) {
      return realIp.trim();
    }
  }
  return peer;
}

function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = val;
  }
  return result;
}

function makeVidCookieHeader(vid, cookieSecure) {
  const attrs = [
    `${VID_COOKIE_NAME}=${vid}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=31536000',
  ];
  if (cookieSecure) attrs.push('Secure');
  return attrs.join('; ');
}

function hmacHash(salt, value) {
  return crypto.createHmac('sha256', salt).update(value).digest('hex');
}

function timingSafeTokenMatch(expected, actual) {
  if (!expected || !actual) return false;
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(actual).digest();
  return crypto.timingSafeEqual(a, b);
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error('payload_too_large');
        err.statusCode = 413;
        err.code = 'payload_too_large';
        req.resume();
        fail(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('invalid_json');
          err.statusCode = 400;
          err.code = 'invalid_json';
          reject(err);
          return;
        }
        resolve(parsed);
      } catch (_) {
        const err = new Error('invalid_json');
        err.statusCode = 400;
        err.code = 'invalid_json';
        reject(err);
      }
    });

    req.on('error', fail);
  });
}

function createSlidingLimiter(nowFn) {
  const buckets = new Map();

  function consume(key, rules) {
    const now = nowFn();
    const maxWindow = Math.max(...rules.map((r) => r.windowMs));
    const list = (buckets.get(key) || []).filter((ts) => now - ts < maxWindow);

    for (const rule of rules) {
      const count = list.filter((ts) => now - ts < rule.windowMs).length;
      if (count >= rule.limit) {
        buckets.set(key, list);
        return false;
      }
    }

    list.push(now);
    buckets.set(key, list);

    // Occasional cleanup to keep memory bounded
    if (buckets.size > 4096) {
      for (const [k, timestamps] of buckets.entries()) {
        if (!timestamps.some((ts) => now - ts < maxWindow)) {
          buckets.delete(k);
        }
      }
    }
    return true;
  }

  return { consume };
}

function serveStaticFile(req, res, realStaticDir, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'method_not_allowed' });
    return;
  }

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (decoded.includes('\0') || decoded.includes('\\')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const candidate = path.resolve(realStaticDir, relative);
  if (candidate !== realStaticDir && !candidate.startsWith(realStaticDir + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let stat;
  let targetPath = candidate;
  try {
    stat = fs.statSync(targetPath);
    if (stat.isDirectory()) {
      targetPath = path.join(targetPath, 'index.html');
      stat = fs.statSync(targetPath);
    }
    const realTarget = fs.realpathSync(targetPath);
    if (realTarget !== realStaticDir && !realTarget.startsWith(realStaticDir + path.sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    targetPath = realTarget;
  } catch (_) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(targetPath).pipe(res);
}

export function createFeedbackApp({ store, config, now = () => Date.now() }) {
  const submitLimiter = createSlidingLimiter(now);
  const upvoteLimiter = createSlidingLimiter(now);
  const realStaticDir = config.staticDir ? fs.realpathSync(config.staticDir) : null;

  function checkAdminAuth(req, res) {
    if (!config.adminToken) {
      sendJson(res, 503, { error: 'admin_not_configured' });
      return false;
    }
    const authHeader = req.headers.authorization || '';
    const match = typeof authHeader === 'string' ? authHeader.match(/^Bearer\s+(.+)$/i) : null;
    const provided = match ? match[1].trim() : '';
    if (!timingSafeTokenMatch(config.adminToken, provided)) {
      sendJson(res, 401, { error: 'unauthorized' });
      return false;
    }
    return true;
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const pathname = url.pathname;
      const method = req.method || 'GET';

      if (pathname === '/healthz' && method === 'GET') {
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname === '/api/feedback' && method === 'GET') {
        const ip = getClientIp(req, config.trustProxy);
        const cookies = parseCookies(req.headers.cookie);
        const rawVid = cookies[VID_COOKIE_NAME];
        const hasValidVid = Boolean(rawVid && VID_PATTERN.test(rawVid));

        const voterHash = hmacHash(config.hashSalt, hasValidVid ? `vid:${rawVid}` : `ip:${ip}`);
        const extraHeaders = {};
        if (!hasValidVid) {
          const newVid = crypto.randomBytes(16).toString('hex');
          extraHeaders['Set-Cookie'] = makeVidCookieHeader(newVid, config.cookieSecure);
        }

        const result = store.listPublic({
          platform: url.searchParams.get('platform') || '',
          kind: url.searchParams.get('kind') || '',
          sort: url.searchParams.get('sort') || 'recent',
          q: url.searchParams.get('q') || '',
          limit: url.searchParams.get('limit') || '40',
          voterHash,
        });
        sendJson(res, 200, result, extraHeaders);
        return;
      }

      if (pathname === '/api/feedback' && method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          sendJson(res, err.statusCode || 400, { error: err.code || 'invalid_json' });
          return;
        }

        const honeypot = typeof body.website === 'string' ? body.website.trim() : '';
        if (honeypot) {
          sendJson(res, 200, { ok: true, ignored: true, contact_saved: false });
          return;
        }

        const kind = typeof body.kind === 'string' ? body.kind.trim() : '';
        const platform = typeof body.platform === 'string' ? body.platform.trim() : '';
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const description = typeof body.description === 'string' ? body.description.trim() : '';
        const appVersion =
          typeof body.app_version === 'string' ? body.app_version.trim().slice(0, 32) : '';
        const contact = typeof body.contact === 'string' ? body.contact.trim().slice(0, 160) : '';

        if (!VALID_KINDS.includes(kind) || !VALID_PLATFORMS.includes(platform)) {
          sendJson(res, 400, { error: 'invalid_input' });
          return;
        }
        if (title.length < 2) {
          sendJson(res, 400, { error: 'title_too_short' });
          return;
        }
        if (title.length > 120) {
          sendJson(res, 400, { error: 'title_too_long' });
          return;
        }
        if (description.length < 5) {
          sendJson(res, 400, { error: 'description_too_short' });
          return;
        }
        if (description.length > 4000) {
          sendJson(res, 400, { error: 'description_too_long' });
          return;
        }

        const ip = getClientIp(req, config.trustProxy);
        const ipHash = hmacHash(config.hashSalt, `rl:${ip}`);
        const allowed = submitLimiter.consume(ipHash, [
          { windowMs: 10 * 60 * 1000, limit: config.submitLimit10m },
          { windowMs: 60 * 60 * 1000, limit: config.submitLimit1h },
        ]);
        if (!allowed) {
          sendJson(res, 429, { error: 'rate_limited' });
          return;
        }

        const item = store.createItem({ kind, platform, title, description, appVersion, contact });
        const cookies = parseCookies(req.headers.cookie);
        const rawVid = cookies[VID_COOKIE_NAME];
        const hasValidVid = Boolean(rawVid && VID_PATTERN.test(rawVid));
        const extraHeaders = {};
        if (!hasValidVid) {
          const newVid = crypto.randomBytes(16).toString('hex');
          extraHeaders['Set-Cookie'] = makeVidCookieHeader(newVid, config.cookieSecure);
        }

        sendJson(res, 201, { item, contact_saved: contact.length > 0 }, extraHeaders);
        return;
      }

      const upvoteMatch = pathname.match(/^\/api\/feedback\/(\d+)\/upvote$/);
      if (upvoteMatch && method === 'POST') {
        const ip = getClientIp(req, config.trustProxy);
        const ipHash = hmacHash(config.hashSalt, `rl-vote:${ip}`);
        const allowed = upvoteLimiter.consume(ipHash, [
          { windowMs: 60 * 1000, limit: config.upvoteLimit1m },
        ]);
        if (!allowed) {
          sendJson(res, 429, { error: 'rate_limited' });
          return;
        }

        const cookies = parseCookies(req.headers.cookie);
        const rawVid = cookies[VID_COOKIE_NAME];
        const hasValidVid = Boolean(rawVid && VID_PATTERN.test(rawVid));
        const voterHash = hmacHash(config.hashSalt, hasValidVid ? `vid:${rawVid}` : `ip:${ip}`);

        const result = store.toggleUpvote(upvoteMatch[1], voterHash);
        if (!result) {
          sendJson(res, 404, { error: 'not_found' });
          return;
        }
        sendJson(res, 200, result);
        return;
      }

      if (pathname === '/api/admin/feedback' && method === 'GET') {
        if (!checkAdminAuth(req, res)) return;
        const includeHidden = url.searchParams.get('include_hidden') !== '0';
        const result = store.listAdmin({
          status: url.searchParams.get('status') || '',
          includeHidden,
          limit: url.searchParams.get('limit') || '100',
        });
        sendJson(res, 200, result);
        return;
      }

      const adminItemMatch = pathname.match(/^\/api\/admin\/feedback\/(\d+)$/);
      if (adminItemMatch && method === 'PATCH') {
        if (!checkAdminAuth(req, res)) return;
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          sendJson(res, err.statusCode || 400, { error: err.code || 'invalid_json' });
          return;
        }

        const update = {};
        if (body.status !== undefined) {
          if (typeof body.status !== 'string' || !VALID_STATUSES.includes(body.status)) {
            sendJson(res, 400, { error: 'invalid_status' });
            return;
          }
          update.status = body.status;
        }
        if (body.admin_reply !== undefined) {
          if (typeof body.admin_reply !== 'string' || body.admin_reply.length > 4000) {
            sendJson(res, 400, { error: 'invalid_reply' });
            return;
          }
          update.adminReply = body.admin_reply;
        }
        if (body.hidden !== undefined) {
          if (typeof body.hidden !== 'boolean' && body.hidden !== 0 && body.hidden !== 1) {
            sendJson(res, 400, { error: 'invalid_hidden' });
            return;
          }
          update.hidden = body.hidden === true || body.hidden === 1;
        }

        const updated = store.updateAdmin(adminItemMatch[1], update);
        if (!updated) {
          sendJson(res, 404, { error: 'not_found' });
          return;
        }
        sendJson(res, 200, { item: updated });
        return;
      }

      if (adminItemMatch && method === 'DELETE') {
        if (!checkAdminAuth(req, res)) return;
        const numericId = Number.parseInt(adminItemMatch[1], 10);
        const deleted = store.deleteItem(numericId);
        if (!deleted) {
          sendJson(res, 404, { error: 'not_found' });
          return;
        }
        sendJson(res, 200, { ok: true, id: numericId });
        return;
      }

      if (realStaticDir && !pathname.startsWith('/api/')) {
        serveStaticFile(req, res, realStaticDir, pathname);
        return;
      }

      sendJson(res, 404, { error: 'not_found' });
    } catch (err) {
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'internal_error' });
      }
    }
  });

  return server;
}
