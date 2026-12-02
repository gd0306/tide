import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { loadConfig } from '../src/config.mjs';
import { createFeedbackStore } from '../src/db.mjs';
import { createFeedbackApp } from '../src/app.mjs';

function startServer(envOverrides = {}, nowFn = () => Date.now()) {
  const store = createFeedbackStore(':memory:');
  const config = loadConfig({
    HOST: '127.0.0.1',
    PORT: '0',
    FEEDBACK_DB_PATH: ':memory:',
    FEEDBACK_HASH_SALT: 'synthetic-test-salt-0123456789abcdef',
    COOKIE_SECURE: 'false',
    TRUST_PROXY: 'false',
    ...envOverrides,
  });
  const server = createFeedbackApp({ store, config, now: nowFn });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve({
        baseUrl,
        port: addr.port,
        store,
        config,
        async close() {
          await new Promise((res) => server.close(res));
          store.close();
        },
      });
    });
  });
}

function rawRequest(port, method, reqPath, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port, method, path: reqPath, headers },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch (_) {}
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      }
    );
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

function extractCookie(setCookieHeader, name) {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  for (const item of list) {
    const first = item.split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0 && first.slice(0, eq).trim() === name) {
      return first.trim();
    }
  }
  return null;
}

test('1. healthz_and_empty_list_sets_voter_cookie', async (t) => {
  const srv = await startServer();
  t.after(() => srv.close());

  const health = await rawRequest(srv.port, 'GET', '/healthz');
  assert.equal(health.status, 200);
  assert.deepEqual(health.json, { ok: true });

  const list = await rawRequest(srv.port, 'GET', '/api/feedback');
  assert.equal(list.status, 200);
  assert.equal(list.headers['x-content-type-options'], 'nosniff');
  assert.equal(list.headers['cache-control'], 'no-store');
  assert.deepEqual(list.json, {
    items: [],
    stats: {
      total: 0,
      bug: 0,
      feature: 0,
      ux: 0,
      other: 0,
      all_platform: 0,
      ios: 0,
      android: 0,
    },
  });

  const setCookie = Array.isArray(list.headers['set-cookie'])
    ? list.headers['set-cookie'].join('; ')
    : String(list.headers['set-cookie'] || '');
  assert.match(setCookie, /tide_fb_vid=[a-f0-9]{32}/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.match(setCookie, /Path=\//i);
});

test('2. submit_validation_and_private_contact_isolation', async (t) => {
  const srv = await startServer();
  t.after(() => srv.close());

  const post = (payload) =>
    rawRequest(srv.port, 'POST', '/api/feedback', {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

  const shortTitle = await post({
    kind: 'feature',
    platform: 'iOS',
    title: 'a',
    description: 'valid description text',
  });
  assert.equal(shortTitle.status, 400);
  assert.equal(shortTitle.json.error, 'title_too_short');

  const longTitle = await post({
    kind: 'feature',
    platform: 'iOS',
    title: 'x'.repeat(121),
    description: 'valid description text',
  });
  assert.equal(longTitle.status, 400);
  assert.equal(longTitle.json.error, 'title_too_long');

  const shortDesc = await post({
    kind: 'bug',
    platform: 'Android',
    title: 'Valid bug title',
    description: '1234',
  });
  assert.equal(shortDesc.status, 400);
  assert.equal(shortDesc.json.error, 'description_too_short');

  const longDesc = await post({
    kind: 'bug',
    platform: 'Android',
    title: 'Valid bug title',
    description: 'y'.repeat(4001),
  });
  assert.equal(longDesc.status, 400);
  assert.equal(longDesc.json.error, 'description_too_long');

  const badPlatform = await post({
    kind: 'feature',
    platform: 'Mac',
    title: 'Wrong platform',
    description: 'Mac is not a Tide platform',
  });
  assert.equal(badPlatform.status, 400);
  assert.equal(badPlatform.json.error, 'invalid_input');

  const badKind = await post({
    kind: 'spam',
    platform: 'ALL',
    title: 'Wrong kind',
    description: 'Invalid feedback kind value',
  });
  assert.equal(badKind.status, 400);
  assert.equal(badKind.json.error, 'invalid_input');

  const created = await post({
    kind: 'feature',
    platform: 'iOS',
    title: '支持自定义纠错提醒音效',
    description: '希望对话中触发纠错重说时可以关闭或替换提示音。',
    app_version: 'iOS 26.1',
    contact: 'private-user@example.com',
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.contact_saved, true);
  assert.equal('contact' in created.json.item, false);
  assert.equal(created.json.item.platform, 'iOS');
  assert.equal(created.json.item.status, 'open');

  const list = await rawRequest(srv.port, 'GET', '/api/feedback');
  assert.equal(list.status, 200);
  assert.equal(list.json.items.length, 1);
  assert.equal('contact' in list.json.items[0], false);
  assert.equal(list.json.stats.total, 1);
  assert.equal(list.json.stats.feature, 1);
  assert.equal(list.json.stats.ios, 1);
});

test('3. honeypot_silently_ignores_bots', async (t) => {
  const srv = await startServer();
  t.after(() => srv.close());

  const res = await rawRequest(srv.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'feature',
      platform: 'ALL',
      title: 'Bot spam entry',
      description: 'Filled hidden honeypot website field',
      website: 'https://bot.example.invalid',
    }),
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, { ok: true, ignored: true, contact_saved: false });

  const list = await rawRequest(srv.port, 'GET', '/api/feedback');
  assert.equal(list.json.items.length, 0);
  assert.equal(list.json.stats.total, 0);
});

test('4. upvote_cookie_and_ip_fallback_idempotency', async (t) => {
  const srv = await startServer();
  t.after(() => srv.close());

  const created = await rawRequest(srv.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'ux',
      platform: 'ALL',
      title: '优化纠错本展开动画',
      description: '希望展开原句和解释时的过渡更顺滑。',
    }),
  });
  const id = created.json.item.id;

  // Two distinct browsers behind the same IP get distinct tide_fb_vid cookies from GET
  const getA = await rawRequest(srv.port, 'GET', '/api/feedback');
  const cookieA = extractCookie(getA.headers['set-cookie'], 'tide_fb_vid');
  const getB = await rawRequest(srv.port, 'GET', '/api/feedback');
  const cookieB = extractCookie(getB.headers['set-cookie'], 'tide_fb_vid');
  assert.ok(cookieA && cookieB && cookieA !== cookieB);

  const voteA1 = await rawRequest(srv.port, 'POST', `/api/feedback/${id}/upvote`, {
    headers: { Cookie: cookieA },
  });
  assert.equal(voteA1.status, 200);
  assert.deepEqual(voteA1.json, { id, upvotes: 1, voted: true });

  const voteB1 = await rawRequest(srv.port, 'POST', `/api/feedback/${id}/upvote`, {
    headers: { Cookie: cookieB },
  });
  assert.equal(voteB1.status, 200);
  assert.deepEqual(voteB1.json, { id, upvotes: 2, voted: true });

  // Toggle A off
  const voteA2 = await rawRequest(srv.port, 'POST', `/api/feedback/${id}/upvote`, {
    headers: { Cookie: cookieA },
  });
  assert.deepEqual(voteA2.json, { id, upvotes: 1, voted: false });

  // Cookie-less script client falls back to IP hash and does NOT receive a conflicting vid cookie
  const botVote1 = await rawRequest(srv.port, 'POST', `/api/feedback/${id}/upvote`);
  assert.equal(botVote1.status, 200);
  assert.equal(extractCookie(botVote1.headers['set-cookie'], 'tide_fb_vid'), null);
  assert.deepEqual(botVote1.json, { id, upvotes: 2, voted: true });

  // Cookie-less GET sees voted: true via IP hash
  const botGet = await rawRequest(srv.port, 'GET', '/api/feedback');
  assert.equal(botGet.json.items[0].voted, true);

  // Second cookie-less POST toggles off instead of double-voting
  const botVote2 = await rawRequest(srv.port, 'POST', `/api/feedback/${id}/upvote`);
  assert.equal(botVote2.status, 200);
  assert.equal(extractCookie(botVote2.headers['set-cookie'], 'tide_fb_vid'), null);
  assert.deepEqual(botVote2.json, { id, upvotes: 1, voted: false });
});

test('5. filter_sort_and_literal_wildcard_search', async (t) => {
  const srv = await startServer();
  t.after(() => srv.close());

  const submit = (payload) =>
    rawRequest(srv.port, 'POST', '/api/feedback', {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

  const item1 = (
    await submit({
      kind: 'bug',
      platform: 'iOS',
      title: '100% 音量下蓝牙耳机回声',
      description: '在 iOS 真机通话时偶尔出现轻微回声。',
    })
  ).json.item;

  const item2 = (
    await submit({
      kind: 'feature',
      platform: 'Android',
      title: '支持 snake_case 导出命名',
      description: '希望 JSON 备份文件支持自定义前缀。',
    })
  ).json.item;

  const item3 = (
    await submit({
      kind: 'feature',
      platform: 'ALL',
      title: '每日练习提醒时间自定义',
      description: '增加晚间九点的温和本地提醒。',
    })
  ).json.item;

  // Give item1 one vote so top sort puts item1 first while recent puts item3 first
  await rawRequest(srv.port, 'POST', `/api/feedback/${item1.id}/upvote`);

  const byTop = await rawRequest(srv.port, 'GET', '/api/feedback?sort=top');
  assert.equal(byTop.json.items[0].id, item1.id);

  const byRecent = await rawRequest(srv.port, 'GET', '/api/feedback?sort=recent');
  assert.equal(byRecent.json.items[0].id, item3.id);

  const onlyIosBug = await rawRequest(srv.port, 'GET', '/api/feedback?platform=iOS&kind=bug');
  assert.equal(onlyIosBug.json.items.length, 1);
  assert.equal(onlyIosBug.json.items[0].id, item1.id);
  // Stats remain global across all visible items
  assert.equal(onlyIosBug.json.stats.total, 3);

  // SQL LIKE wildcards must be literal
  const pctSearch = await rawRequest(srv.port, 'GET', '/api/feedback?q=%25');
  assert.equal(pctSearch.json.items.length, 1);
  assert.equal(pctSearch.json.items[0].id, item1.id);

  const underscoreSearch = await rawRequest(srv.port, 'GET', '/api/feedback?q=_');
  assert.equal(underscoreSearch.json.items.length, 1);
  assert.equal(underscoreSearch.json.items[0].id, item2.id);

  // CJK search
  const cjkSearch = await rawRequest(srv.port, 'GET', `/api/feedback?q=${encodeURIComponent('蓝牙耳机')}`);
  assert.equal(cjkSearch.json.items.length, 1);
  assert.equal(cjkSearch.json.items[0].id, item1.id);
});

test('6. malformed_json_and_oversized_body', async (t) => {
  const srv = await startServer();
  t.after(() => srv.close());

  const badJson = await rawRequest(srv.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json' },
    body: '{"kind": "bug", broken',
  });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.json.error, 'invalid_json');

  const hugeBody = JSON.stringify({
    kind: 'other',
    platform: 'ALL',
    title: 'Huge payload',
    description: 'a'.repeat(40 * 1024),
  });
  const tooLarge = await rawRequest(srv.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json' },
    body: hugeBody,
  });
  assert.equal(tooLarge.status, 413);
  assert.equal(tooLarge.json.error, 'payload_too_large');
});

test('7. rate_limiting_and_proxy_header_spoofing', async (t) => {
  // Case A: TRUST_PROXY=false ignores X-Real-IP and X-Forwarded-For spoofing
  const srvNoProxy = await startServer({ TRUST_PROXY: 'false', SUBMIT_LIMIT_10M: '2' });
  t.after(() => srvNoProxy.close());

  for (let i = 0; i < 2; i++) {
    const res = await rawRequest(srvNoProxy.port, 'POST', '/api/feedback', {
      headers: {
        'Content-Type': 'application/json',
        'X-Real-IP': `203.0.113.${i + 1}`,
        'X-Forwarded-For': `198.51.100.${i + 1}`,
      },
      body: JSON.stringify({
        kind: 'other',
        platform: 'ALL',
        title: `Entry ${i}`,
        description: 'Testing rate limiting with spoofed headers',
      }),
    });
    assert.equal(res.status, 201);
  }

  const blocked = await rawRequest(srvNoProxy.port, 'POST', '/api/feedback', {
    headers: {
      'Content-Type': 'application/json',
      'X-Real-IP': '203.0.113.99',
      'X-Forwarded-For': '198.51.100.99',
    },
    body: JSON.stringify({
      kind: 'other',
      platform: 'ALL',
      title: 'Entry 3',
      description: 'Should be rate limited despite spoofed headers',
    }),
  });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.json.error, 'rate_limited');

  // Case B: TRUST_PROXY=true over loopback trusts X-Real-IP, ignores X-Forwarded-For alone
  const srvProxy = await startServer({ TRUST_PROXY: 'true', SUBMIT_LIMIT_10M: '1' });
  t.after(() => srvProxy.close());

  const first = await rawRequest(srvProxy.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json', 'X-Real-IP': '198.51.100.10' },
    body: JSON.stringify({
      kind: 'other',
      platform: 'ALL',
      title: 'Client A',
      description: 'First request from Client A',
    }),
  });
  assert.equal(first.status, 201);

  const secondSameRealIp = await rawRequest(srvProxy.port, 'POST', '/api/feedback', {
    headers: {
      'Content-Type': 'application/json',
      'X-Real-IP': '198.51.100.10',
      'X-Forwarded-For': '192.0.2.77',
    },
    body: JSON.stringify({
      kind: 'other',
      platform: 'ALL',
      title: 'Client A spoofed XFF',
      description: 'XFF must not bypass X-Real-IP bucket',
    }),
  });
  assert.equal(secondSameRealIp.status, 429);

  const otherRealIp = await rawRequest(srvProxy.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json', 'X-Real-IP': '198.51.100.11' },
    body: JSON.stringify({
      kind: 'other',
      platform: 'ALL',
      title: 'Client B',
      description: 'Independent bucket for distinct X-Real-IP',
    }),
  });
  assert.equal(otherRealIp.status, 201);
});

test('8. admin_auth_reply_hide_delete_and_stats_sync', async (t) => {
  // Without token -> 503
  const srvNoAdmin = await startServer({ FEEDBACK_ADMIN_TOKEN: '' });
  t.after(() => srvNoAdmin.close());
  const disabled = await rawRequest(srvNoAdmin.port, 'GET', '/api/admin/feedback');
  assert.equal(disabled.status, 503);
  assert.equal(disabled.json.error, 'admin_not_configured');

  // With token
  const token = 'synthetic-admin-secret-token-xyz';
  const srv = await startServer({ FEEDBACK_ADMIN_TOKEN: token });
  t.after(() => srv.close());

  const unauth = await rawRequest(srv.port, 'GET', '/api/admin/feedback', {
    headers: { Authorization: 'Bearer wrong-token' },
  });
  assert.equal(unauth.status, 401);

  const created = await rawRequest(srv.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'bug',
      platform: 'Android',
      title: 'Android 14 切换后台后字幕暂停',
      description: '切回应用时需要重新点击继续对话。',
      contact: 'tester@example.com',
    }),
  });
  const id = created.json.item.id;

  const adminList = await rawRequest(srv.port, 'GET', '/api/admin/feedback', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(adminList.status, 200);
  assert.equal(adminList.json.items.length, 1);
  assert.equal(adminList.json.items[0].contact, 'tester@example.com');

  // Update status and reply
  const patched = await rawRequest(srv.port, 'PATCH', `/api/admin/feedback/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status: 'planned',
      admin_reply: '已确认原因，将在下个版本修复生命周期恢复逻辑。',
    }),
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.json.item.status, 'planned');
  assert.ok(patched.json.item.admin_reply_at);

  const publicAfterReply = await rawRequest(srv.port, 'GET', '/api/feedback');
  assert.equal(publicAfterReply.json.items[0].status, 'planned');
  assert.equal(
    publicAfterReply.json.items[0].admin_reply,
    '已确认原因，将在下个版本修复生命周期恢复逻辑。'
  );
  assert.ok(publicAfterReply.json.items[0].admin_reply_at);

  // Clear reply resets admin_reply_at to null
  const cleared = await rawRequest(srv.port, 'PATCH', `/api/admin/feedback/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ admin_reply: '' }),
  });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.json.item.admin_reply, '');
  assert.equal(cleared.json.item.admin_reply_at, null);

  // Hide item -> excluded from public GET, stats decremented, upvote returns 404
  const hiddenRes = await rawRequest(srv.port, 'PATCH', `/api/admin/feedback/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ hidden: 1 }),
  });
  assert.equal(hiddenRes.status, 200);
  assert.equal(hiddenRes.json.item.hidden, 1);

  const publicAfterHide = await rawRequest(srv.port, 'GET', '/api/feedback');
  assert.equal(publicAfterHide.json.items.length, 0);
  assert.equal(publicAfterHide.json.stats.total, 0);

  const upvoteHidden = await rawRequest(srv.port, 'POST', `/api/feedback/${id}/upvote`);
  assert.equal(upvoteHidden.status, 404);

  // Delete permanently
  const deleted = await rawRequest(srv.port, 'DELETE', `/api/admin/feedback/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(deleted.status, 200);
  assert.deepEqual(deleted.json, { ok: true, id });

  const adminAfterDelete = await rawRequest(srv.port, 'GET', '/api/admin/feedback', {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(adminAfterDelete.json.items.length, 0);
});

test('9. static_serving_and_path_traversal_guard', async (t) => {
  const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'tide-fb-static-'));
  const siteDir = path.join(tmpBase, 'site');
  await fs.mkdir(siteDir);
  await fs.writeFile(path.join(siteDir, 'index.html'), '<h1>Tide Static OK</h1>', 'utf8');
  await fs.writeFile(path.join(tmpBase, 'secret.txt'), 'TOP_SECRET', 'utf8');
  t.after(() => fs.rm(tmpBase, { recursive: true, force: true }));

  const srv = await startServer({ FEEDBACK_STATIC_DIR: siteDir });
  t.after(() => srv.close());

  const home = await rawRequest(srv.port, 'GET', '/');
  assert.equal(home.status, 200);
  assert.match(home.text, /Tide Static OK/);

  const trav1 = await rawRequest(srv.port, 'GET', '/../secret.txt');
  assert.ok(trav1.status === 403 || trav1.status === 404);
  assert.doesNotMatch(trav1.text, /TOP_SECRET/);

  const trav2 = await rawRequest(srv.port, 'GET', '/%2e%2e/secret.txt');
  assert.ok(trav2.status === 403 || trav2.status === 404);
  assert.doesNotMatch(trav2.text, /TOP_SECRET/);
});

test('10. admin_hidden_rejects_string_coercion', async (t) => {
  const token = 'synthetic-admin-secret-token-xyz';
  const srv = await startServer({ FEEDBACK_ADMIN_TOKEN: token });
  t.after(() => srv.close());

  const created = await rawRequest(srv.port, 'POST', '/api/feedback', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'other',
      platform: 'ALL',
      title: 'Check hidden validation',
      description: 'Strings like "0" or "false" must not coerce to hidden=1.',
    }),
  });
  const id = created.json.item.id;

  for (const badValue of ['0', 'false', 'true', 2, null]) {
    const res = await rawRequest(srv.port, 'PATCH', `/api/admin/feedback/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ hidden: badValue }),
    });
    assert.equal(res.status, 400, `expected 400 for hidden=${JSON.stringify(badValue)}`);
    assert.equal(res.json.error, 'invalid_hidden');
  }

  // Item remains visible
  const visible = await rawRequest(srv.port, 'GET', '/api/feedback');
  assert.equal(visible.json.items.length, 1);

  // Boolean true hides, numeric 0 unhides
  const hideRes = await rawRequest(srv.port, 'PATCH', `/api/admin/feedback/${id}`, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ hidden: true }),
  });
  assert.equal(hideRes.status, 200);
  assert.equal(hideRes.json.item.hidden, 1);

  const unhideRes = await rawRequest(srv.port, 'PATCH', `/api/admin/feedback/${id}`, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ hidden: 0 }),
  });
  assert.equal(unhideRes.status, 200);
  assert.equal(unhideRes.json.item.hidden, 0);
});

test('11. compose_uses_host_network_and_named_volume', async () => {
  const composePath = path.resolve(import.meta.dirname, '..', 'compose.yaml');
  const compose = await fs.readFile(composePath, 'utf8');
  assert.match(compose, /network_mode:\s*host/);
  assert.doesNotMatch(compose, /\.\/data:\/data/);
  assert.match(compose, /tide-feedback-data:\/data/);
  assert.doesNotMatch(compose, /^\s+TRUST_PROXY:\s*"true"/m);
  assert.doesNotMatch(compose, /^\s+COOKIE_SECURE:\s*"true"/m);
});

