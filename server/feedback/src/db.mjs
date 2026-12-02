import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const VALID_KINDS = Object.freeze(['feature', 'bug', 'ux', 'other']);
export const VALID_PLATFORMS = Object.freeze(['ALL', 'iOS', 'Android']);
export const VALID_STATUSES = Object.freeze(['open', 'planned', 'in_progress', 'done']);

function escapeLike(input) {
  return input.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function toPublicItem(row, voted = false) {
  return {
    id: Number(row.id),
    kind: row.kind,
    platform: row.platform,
    title: row.title,
    description: row.description,
    app_version: row.app_version || '',
    status: row.status,
    upvotes: Number(row.upvotes || 0),
    voted: Boolean(voted),
    admin_reply: row.admin_reply || '',
    admin_reply_at: row.admin_reply_at || null,
    created_at: row.created_at,
  };
}

function toAdminItem(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    platform: row.platform,
    title: row.title,
    description: row.description,
    app_version: row.app_version || '',
    contact: row.contact || '',
    status: row.status,
    upvotes: Number(row.upvotes || 0),
    admin_reply: row.admin_reply || '',
    admin_reply_at: row.admin_reply_at || null,
    hidden: Number(row.hidden || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function createFeedbackStore(dbPath = ':memory:') {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS feedback_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL CHECK(kind IN ('feature', 'bug', 'ux', 'other')),
      platform TEXT NOT NULL CHECK(platform IN ('ALL', 'iOS', 'Android')),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      app_version TEXT NOT NULL DEFAULT '',
      contact TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'planned', 'in_progress', 'done')),
      upvotes INTEGER NOT NULL DEFAULT 0,
      admin_reply TEXT NOT NULL DEFAULT '',
      admin_reply_at TEXT,
      hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feedback_votes (
      item_id INTEGER NOT NULL REFERENCES feedback_items(id) ON DELETE CASCADE,
      voter_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (item_id, voter_hash)
    );

    CREATE INDEX IF NOT EXISTS idx_feedback_visible_created
      ON feedback_items (hidden, id DESC);

    CREATE INDEX IF NOT EXISTS idx_feedback_visible_upvotes
      ON feedback_items (hidden, upvotes DESC, id DESC);
  `);

  const statsStmt = db.prepare(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN kind = 'bug' THEN 1 ELSE 0 END), 0) AS bug,
      COALESCE(SUM(CASE WHEN kind = 'feature' THEN 1 ELSE 0 END), 0) AS feature,
      COALESCE(SUM(CASE WHEN kind = 'ux' THEN 1 ELSE 0 END), 0) AS ux,
      COALESCE(SUM(CASE WHEN kind = 'other' THEN 1 ELSE 0 END), 0) AS other,
      COALESCE(SUM(CASE WHEN platform = 'ALL' THEN 1 ELSE 0 END), 0) AS all_platform,
      COALESCE(SUM(CASE WHEN platform = 'iOS' THEN 1 ELSE 0 END), 0) AS ios,
      COALESCE(SUM(CASE WHEN platform = 'Android' THEN 1 ELSE 0 END), 0) AS android
    FROM feedback_items
    WHERE hidden = 0
  `);

  const insertItemStmt = db.prepare(`
    INSERT INTO feedback_items (
      kind, platform, title, description, app_version, contact,
      status, upvotes, admin_reply, admin_reply_at, hidden, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'open', 0, '', NULL, 0, ?, ?)
  `);

  const getByIdStmt = db.prepare('SELECT * FROM feedback_items WHERE id = ?');
  const getVisibleByIdStmt = db.prepare('SELECT * FROM feedback_items WHERE id = ? AND hidden = 0');
  const getVoteStmt = db.prepare('SELECT 1 FROM feedback_votes WHERE item_id = ? AND voter_hash = ?');
  const insertVoteStmt = db.prepare('INSERT INTO feedback_votes (item_id, voter_hash, created_at) VALUES (?, ?, ?)');
  const deleteVoteStmt = db.prepare('DELETE FROM feedback_votes WHERE item_id = ? AND voter_hash = ?');
  const countVotesStmt = db.prepare('SELECT COUNT(*) AS cnt FROM feedback_votes WHERE item_id = ?');
  const syncUpvotesStmt = db.prepare('UPDATE feedback_items SET upvotes = ? WHERE id = ?');
  const deleteItemStmt = db.prepare('DELETE FROM feedback_items WHERE id = ?');

  function getStats() {
    const row = statsStmt.get();
    return {
      total: Number(row?.total || 0),
      bug: Number(row?.bug || 0),
      feature: Number(row?.feature || 0),
      ux: Number(row?.ux || 0),
      other: Number(row?.other || 0),
      all_platform: Number(row?.all_platform || 0),
      ios: Number(row?.ios || 0),
      android: Number(row?.android || 0),
    };
  }

  function listPublic({ platform, kind, sort = 'recent', q = '', limit = 40, voterHash = '' } = {}) {
    const clauses = ['f.hidden = 0'];
    const params = [];

    if (platform && VALID_PLATFORMS.includes(platform)) {
      clauses.push('f.platform = ?');
      params.push(platform);
    }
    if (kind && VALID_KINDS.includes(kind)) {
      clauses.push('f.kind = ?');
      params.push(kind);
    }
    const cleanQuery = String(q || '').trim();
    if (cleanQuery) {
      const pattern = `%${escapeLike(cleanQuery.toLowerCase())}%`;
      clauses.push("(LOWER(f.title) LIKE ? ESCAPE '\\' OR LOWER(f.description) LIKE ? ESCAPE '\\')");
      params.push(pattern, pattern);
    }

    const orderBy = sort === 'top' ? 'f.upvotes DESC, f.id DESC' : 'f.id DESC';
    const clampedLimit = Math.max(1, Math.min(100, Number.parseInt(String(limit), 10) || 40));

    const sql = `
      SELECT
        f.*,
        CASE WHEN v.item_id IS NOT NULL THEN 1 ELSE 0 END AS voted
      FROM feedback_items f
      LEFT JOIN feedback_votes v
        ON v.item_id = f.id AND v.voter_hash = ?
      WHERE ${clauses.join(' AND ')}
      ORDER BY ${orderBy}
      LIMIT ?
    `;

    const rows = db.prepare(sql).all(voterHash || '', ...params, clampedLimit);
    return {
      items: rows.map((row) => toPublicItem(row, Boolean(row.voted))),
      stats: getStats(),
    };
  }

  function createItem({ kind, platform, title, description, appVersion = '', contact = '' }) {
    const nowIso = new Date().toISOString();
    const res = insertItemStmt.run(
      kind,
      platform,
      title,
      description,
      appVersion,
      contact,
      nowIso,
      nowIso
    );
    const row = getByIdStmt.get(Number(res.lastInsertRowid));
    return toPublicItem(row, false);
  }

  function toggleUpvote(itemId, voterHash) {
    const numericId = Number.parseInt(String(itemId), 10);
    if (!Number.isInteger(numericId) || numericId <= 0) return null;

    db.exec('BEGIN IMMEDIATE');
    try {
      const visible = getVisibleByIdStmt.get(numericId);
      if (!visible) {
        db.exec('ROLLBACK');
        return null;
      }

      const existing = getVoteStmt.get(numericId, voterHash);
      let voted;
      if (existing) {
        deleteVoteStmt.run(numericId, voterHash);
        voted = false;
      } else {
        insertVoteStmt.run(numericId, voterHash, new Date().toISOString());
        voted = true;
      }

      const countRow = countVotesStmt.get(numericId);
      const upvotes = Number(countRow?.cnt || 0);
      syncUpvotesStmt.run(upvotes, numericId);
      db.exec('COMMIT');
      return { id: numericId, upvotes, voted };
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch (_) {}
      throw err;
    }
  }

  function listAdmin({ status, includeHidden = true, limit = 100 } = {}) {
    const clauses = [];
    const params = [];

    if (!includeHidden) {
      clauses.push('hidden = 0');
    }
    if (status && VALID_STATUSES.includes(status)) {
      clauses.push('status = ?');
      params.push(status);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const clampedLimit = Math.max(1, Math.min(200, Number.parseInt(String(limit), 10) || 100));
    const rows = db
      .prepare(`SELECT * FROM feedback_items ${where} ORDER BY id DESC LIMIT ?`)
      .all(...params, clampedLimit);

    return {
      items: rows.map(toAdminItem),
      stats: getStats(),
    };
  }

  function updateAdmin(itemId, { status, adminReply, hidden } = {}) {
    const numericId = Number.parseInt(String(itemId), 10);
    if (!Number.isInteger(numericId) || numericId <= 0) return null;

    const existing = getByIdStmt.get(numericId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const nextStatus = status !== undefined ? status : existing.status;
    let nextReply = existing.admin_reply || '';
    let nextReplyAt = existing.admin_reply_at || null;
    if (adminReply !== undefined) {
      nextReply = String(adminReply).trim();
      nextReplyAt = nextReply ? nowIso : null;
    }
    const nextHidden = hidden !== undefined ? (hidden ? 1 : 0) : Number(existing.hidden || 0);

    db.prepare(
      `UPDATE feedback_items
       SET status = ?, admin_reply = ?, admin_reply_at = ?, hidden = ?, updated_at = ?
       WHERE id = ?`
    ).run(nextStatus, nextReply, nextReplyAt, nextHidden, nowIso, numericId);

    const updated = getByIdStmt.get(numericId);
    return toAdminItem(updated);
  }

  function deleteItem(itemId) {
    const numericId = Number.parseInt(String(itemId), 10);
    if (!Number.isInteger(numericId) || numericId <= 0) return false;
    const res = deleteItemStmt.run(numericId);
    return Number(res.changes || 0) > 0;
  }

  function close() {
    db.close();
  }

  return {
    listPublic,
    createItem,
    toggleUpvote,
    listAdmin,
    updateAdmin,
    deleteItem,
    getStats,
    close,
  };
}
