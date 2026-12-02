import crypto from 'node:crypto';
import path from 'node:path';

function parseBool(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  return fallback;
}

function parseIntSetting(value, fallback, { min = 0, max = 1_000_000 } = {}) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number.parseInt(String(value).trim(), 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

export function loadConfig(env = process.env) {
  const rawSalt = typeof env.FEEDBACK_HASH_SALT === 'string' ? env.FEEDBACK_HASH_SALT.trim() : '';
  const hashSaltEphemeral = rawSalt.length === 0;
  const hashSalt = hashSaltEphemeral ? crypto.randomBytes(32).toString('hex') : rawSalt;

  const rawStatic = typeof env.FEEDBACK_STATIC_DIR === 'string' ? env.FEEDBACK_STATIC_DIR.trim() : '';
  const staticDir = rawStatic ? path.resolve(rawStatic) : null;

  const rawAdmin = typeof env.FEEDBACK_ADMIN_TOKEN === 'string' ? env.FEEDBACK_ADMIN_TOKEN.trim() : '';

  return Object.freeze({
    host: (env.HOST && String(env.HOST).trim()) || '127.0.0.1',
    port: parseIntSetting(env.PORT, 8787, { min: 0, max: 65535 }),
    dbPath: (env.FEEDBACK_DB_PATH && String(env.FEEDBACK_DB_PATH).trim()) || './data/feedback.sqlite',
    hashSalt,
    hashSaltEphemeral,
    adminToken: rawAdmin,
    trustProxy: parseBool(env.TRUST_PROXY, false),
    cookieSecure: parseBool(env.COOKIE_SECURE, true),
    staticDir,
    submitLimit10m: parseIntSetting(env.SUBMIT_LIMIT_10M, 5, { min: 1, max: 1000 }),
    submitLimit1h: parseIntSetting(env.SUBMIT_LIMIT_1H, 15, { min: 1, max: 5000 }),
    upvoteLimit1m: parseIntSetting(env.UPVOTE_LIMIT_1M, 60, { min: 1, max: 5000 }),
  });
}
