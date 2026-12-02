#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const repoRoot = path.resolve(import.meta.dirname, '..');
const websiteDir = path.join(repoRoot, 'website');

const errors = [];

function checkJsSyntax(relPath) {
  const fullPath = path.join(repoRoot, relPath);
  try {
    execFileSync(process.execPath, ['--check', fullPath], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Syntax check failed for ${relPath}: ${err.stderr?.toString() || err.message}`);
  }
}

function extractObjectLiteral(source, anchor) {
  const startIdx = source.indexOf(anchor);
  if (startIdx < 0) {
    throw new Error(`Anchor not found: ${anchor}`);
  }
  const braceStart = source.indexOf('{', startIdx + anchor.length);
  if (braceStart < 0) {
    throw new Error(`Opening brace not found after: ${anchor}`);
  }

  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let escaped = false;

  for (let i = braceStart; i < source.length; i++) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && (inSingle || inDouble || inTemplate)) {
      escaped = true;
      continue;
    }
    if (!inDouble && !inTemplate && ch === "'") {
      inSingle = !inSingle;
      continue;
    }
    if (!inSingle && !inTemplate && ch === '"') {
      inDouble = !inDouble;
      continue;
    }
    if (!inSingle && !inDouble && ch === '`') {
      inTemplate = !inTemplate;
      continue;
    }
    if (inSingle || inDouble || inTemplate) continue;

    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return vm.runInNewContext(`(${source.slice(braceStart, i + 1)})`);
      }
    }
  }
  throw new Error(`Unclosed object literal after: ${anchor}`);
}

function collectAttributeValues(html, attrName) {
  const regex = new RegExp(`\\b${attrName}="([^"]+)"`, 'g');
  const keys = new Set();
  for (const match of html.matchAll(regex)) {
    keys.add(match[1]);
  }
  return Array.from(keys);
}

function checkLocalLinks(html, htmlFile) {
  const regex = /\b(?:href|src)="([^"]+)"/g;
  let checked = 0;
  for (const match of html.matchAll(regex)) {
    const raw = match[1].trim();
    if (
      !raw ||
      raw.startsWith('#') ||
      raw.startsWith('http://') ||
      raw.startsWith('https://') ||
      raw.startsWith('mailto:') ||
      raw.startsWith('data:')
    ) {
      continue;
    }
    const withoutFragment = raw.split('#')[0];
    const withoutQuery = withoutFragment.split('?')[0];
    const resolvedTarget =
      withoutQuery === '' || withoutQuery === './'
        ? path.join(websiteDir, 'index.html')
        : path.resolve(websiteDir, withoutQuery);

    if (
      resolvedTarget !== websiteDir &&
      !resolvedTarget.startsWith(websiteDir + path.sep)
    ) {
      errors.push(`${htmlFile}: local reference escapes website/: ${raw}`);
      continue;
    }
    if (!fs.existsSync(resolvedTarget)) {
      errors.push(`${htmlFile}: broken local reference: ${raw}`);
    }
    checked++;
  }
  return checked;
}

// 1. JS syntax checks
checkJsSyntax('website/app.js');
checkJsSyntax('website/feedback.js');

const indexHtml = fs.readFileSync(path.join(websiteDir, 'index.html'), 'utf8');
const feedbackHtml = fs.readFileSync(path.join(websiteDir, 'feedback.html'), 'utf8');
const appJs = fs.readFileSync(path.join(websiteDir, 'app.js'), 'utf8');
const feedbackJs = fs.readFileSync(path.join(websiteDir, 'feedback.js'), 'utf8');
const styleCss = fs.readFileSync(path.join(websiteDir, 'style.css'), 'utf8');

// 2. index.html i18n coverage
const translations = extractObjectLiteral(appJs, 'const translations =');
const indexKeys = new Set([
  ...collectAttributeValues(indexHtml, 'data-i18n'),
  ...collectAttributeValues(indexHtml, 'data-i18n-alt'),
  ...collectAttributeValues(indexHtml, 'data-i18n-aria'),
]);

for (const key of indexKeys) {
  const entry = translations[key];
  if (!entry || typeof entry !== 'object') {
    errors.push(`website/index.html: missing translation key in app.js: ${key}`);
    continue;
  }
  if (typeof entry.zh !== 'string' || !entry.zh.trim()) {
    errors.push(`website/app.js: empty or missing zh translation for key: ${key}`);
  }
  if (typeof entry.en !== 'string' || !entry.en.trim()) {
    errors.push(`website/app.js: empty or missing en translation for key: ${key}`);
  }
}

for (const [key, entry] of Object.entries(translations)) {
  if (!entry || typeof entry.zh !== 'string' || !entry.zh.trim() || typeof entry.en !== 'string' || !entry.en.trim()) {
    errors.push(`website/app.js: incomplete bilingual entry for key: ${key}`);
  }
}

// 3. feedback.html i18n coverage
const fbI18n = extractObjectLiteral(feedbackJs, 'const i18n =');
const feedbackKeys = collectAttributeValues(feedbackHtml, 'data-fb-i18n');

for (const key of feedbackKeys) {
  if (typeof fbI18n.zh?.[key] !== 'string' || !fbI18n.zh[key].trim()) {
    errors.push(`website/feedback.js: missing zh translation for data-fb-i18n="${key}"`);
  }
  if (typeof fbI18n.en?.[key] !== 'string' || !fbI18n.en[key].trim()) {
    errors.push(`website/feedback.js: missing en translation for data-fb-i18n="${key}"`);
  }
}

const zhTopKeys = Object.keys(fbI18n.zh || {}).sort();
const enTopKeys = Object.keys(fbI18n.en || {}).sort();
if (JSON.stringify(zhTopKeys) !== JSON.stringify(enTopKeys)) {
  errors.push('website/feedback.js: top-level i18n keys differ between zh and en');
}

// 4. Relative link & asset integrity
const indexLinks = checkLocalLinks(indexHtml, 'website/index.html');
const feedbackLinks = checkLocalLinks(feedbackHtml, 'website/feedback.html');

// 5. Shared Tide storage keys & no stray tcube storage keys
for (const [name, content] of [
  ['website/index.html', indexHtml],
  ['website/feedback.html', feedbackHtml],
  ['website/app.js', appJs],
  ['website/feedback.js', feedbackJs],
]) {
  if (content.includes('tcube-')) {
    errors.push(`${name}: found stray tcube- storage key`);
  }
}
if (!indexHtml.includes('tide-theme') || !feedbackHtml.includes('tide-theme')) {
  errors.push('Both index.html and feedback.html must share localStorage key "tide-theme"');
}
if (!appJs.includes('tide-lang') || !feedbackJs.includes('tide-lang')) {
  errors.push('Both app.js and feedback.js must share localStorage key "tide-lang"');
}

// 6. Narrow mobile header overflow guard (<= 640px hides CTA button so capsule fits < 360px)
const mobile640Start = styleCss.indexOf('@media (max-width: 640px)');
const mobile640Block = mobile640Start >= 0 ? styleCss.slice(mobile640Start) : '';
if (!/\.nav-actions\s+\.button-small\s*\{\s*display:\s*none;/.test(mobile640Block)) {
  errors.push('website/style.css: @media (max-width: 640px) must hide .nav-actions .button-small to prevent mobile capsule overflow');
}

// 7. feedback.js stale-response race guard & offline submit error mapping
if (!feedbackJs.includes('fetchSeq') || !feedbackJs.includes('AbortController')) {
  errors.push('website/feedback.js: fetchFeedback() must guard against out-of-order responses using AbortController and sequence tracking');
}
if (!/res\.status\s*===\s*404\s*\|\|\s*res\.status\s*===\s*405\s*\|\|\s*res\.status\s*>=\s*502/.test(feedbackJs)) {
  errors.push('website/feedback.js: handleSubmit() must map offline/static HTTP 404/405/502+ responses to copy.errors.network');
}

if (errors.length > 0) {
  console.error('Website consistency check FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Website checks passed: ${indexKeys.size} homepage i18n keys, ${feedbackKeys.length} feedback i18n keys, ${indexLinks + feedbackLinks} local links/assets verified.`
);
