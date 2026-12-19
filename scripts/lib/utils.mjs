import { existsSync, readFileSync } from 'node:fs';
import { mkdir, open, readFile, rename } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import os from 'node:os';

export const PROJECT_ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)));

export function getArchiveRoot() {
  const configured = process.env.DSH_OBS_ARCHIVE_DIR?.trim();
  if (configured) return resolve(configured);
  return join(os.homedir(), 'dsh-observatory-archive');
}

export function formatShanghaiDate(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(date);
}

export function formatShanghaiIso(date = new Date()) {
  const shifted = new Date(date.getTime() + 8 * 3600 * 1000);
  return `${shifted.toISOString().slice(0, 19)}+08:00`;
}

export function isIsoDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const ms = Date.parse(`${str}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === str;
}

export function daysBetween(a, b) {
  const msA = Date.parse(`${a}T00:00:00Z`);
  const msB = Date.parse(`${b}T00:00:00Z`);
  return Math.round((msB - msA) / 86400000);
}

export function clip(text, limit = 160) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= limit) return s;
  if (limit <= 1) return s.slice(0, limit);
  return `${s.slice(0, limit - 1).trimEnd()}…`;
}

export function normalizeRepoBase(url, fallbackOwner = '', fallbackName = '') {
  if (typeof url === 'string' && url.trim()) {
    const raw = url.trim().replace(/^git\+/i, '').replace(/\.git(?=$|[?#])/i, '');
    const ghMatch = raw.match(/github\.com[/:]([^/]+)\/([^/#?]+)/i);
    if (ghMatch) {
      const owner = ghMatch[1].toLowerCase();
      const repo = ghMatch[2].replace(/\.git$/i, '').toLowerCase();
      return `https://github.com/${owner}/${repo}`;
    }
    try {
      const u = new URL(raw);
      const segs = u.pathname.split('/').filter(Boolean);
      if (segs.length >= 2) {
        return `${u.origin.toLowerCase()}/${segs[0].toLowerCase()}/${segs[1].toLowerCase()}`;
      }
      return `${u.origin.toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
    } catch {
      // fall through
    }
  }
  const owner = String(fallbackOwner || '').trim().toLowerCase();
  const baseName = String(fallbackName || '').split('#')[0].trim().toLowerCase();
  if (owner && baseName) return `https://github.com/${owner}/${baseName}`;
  return baseName || 'unknown';
}

export function extractShortName(pkgName) {
  const s = String(pkgName || '').trim().toLowerCase();
  if (!s) return '';
  if (s.startsWith('@')) {
    const idx = s.indexOf('/');
    return idx >= 0 ? s.slice(idx + 1) : s;
  }
  return s;
}

export function safeUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    return '';
  }
  return '';
}

const PRIVATE_LEAK_PATTERNS = [
  /\/Users\/[A-Za-z0-9._-]+/i,
  /\/home\/(?!runner\b)[A-Za-z0-9._-]+/i,
  /\/private\/tmp\//i,
  /file:\/\//i,
];

function loadOptionalDenyPatterns() {
  const denyFile = join(PROJECT_ROOT, '.local', 'deny-patterns.txt');
  if (!existsSync(denyFile)) return [];
  return readFileSync(denyFile, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => new RegExp(line, 'i'));
}

const BRAND_FORBIDDEN_PATTERNS = [
  /求职/,
  /面试/,
  /候选人/,
  /二面/,
  /R2\s*备战/i,
  /interview[- ]prep/i,
  /job[- ]search/i,
  /candidate/i,
];

export function assertPublicText(text, label = 'output') {
  const s = String(text ?? '');
  for (const re of [...PRIVATE_LEAK_PATTERNS, ...loadOptionalDenyPatterns()]) {
    if (re.test(s)) {
      throw new Error(`Private path or restricted reference detected in ${label}: matched ${re}`);
    }
  }
}

export function assertCleanBranding(text, label = 'ui/report') {
  assertPublicText(text, label);
  const s = String(text ?? '');
  for (const re of BRAND_FORBIDDEN_PATTERNS) {
    if (re.test(s)) {
      throw new Error(`Disallowed branding term detected in ${label}: matched ${re}`);
    }
  }
}

export async function readJson(filePath) {
  const raw = await readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

export async function atomicWriteText(targetPath, content, { checkPublic = true, checkBrand = false } = {}) {
  if (checkBrand) assertCleanBranding(content, targetPath);
  else if (checkPublic) assertPublicText(content, targetPath);
  await mkdir(dirname(targetPath), { recursive: true });
  const tempPath = join(dirname(targetPath), `.${randomUUID()}-${process.pid}.tmp`);
  const handle = await open(tempPath, 'w', 0o644);
  try {
    await handle.writeFile(content, 'utf8');
  } finally {
    await handle.close();
  }
  await rename(tempPath, targetPath);
}

export async function atomicWriteJson(targetPath, data, opts = {}) {
  const content = `${JSON.stringify(data, null, 2)}\n`;
  await atomicWriteText(targetPath, content, opts);
}

export async function atomicWriteBuffer(targetPath, buffer) {
  await mkdir(dirname(targetPath), { recursive: true });
  const tempPath = join(dirname(targetPath), `.${randomUUID()}-${process.pid}.tmp`);
  const handle = await open(tempPath, 'w', 0o644);
  try {
    await handle.writeFile(buffer);
  } finally {
    await handle.close();
  }
  await rename(tempPath, targetPath);
}

export function computeQuantiles(values) {
  const arr = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  const n = arr.length;
  if (!n) {
    return { count: 0, sum: 0, mean: 0, min: 0, p25: 0, median: 0, p75: 0, p90: 0, p95: 0, p99: 0, max: 0 };
  }
  const sum = arr.reduce((acc, v) => acc + v, 0);
  const pick = (p) => arr[Math.min(n - 1, Math.floor((n - 1) * p))];
  return {
    count: n,
    sum: Math.round(sum),
    mean: Math.round((sum / n) * 100) / 100,
    min: arr[0],
    p25: pick(0.25),
    median: pick(0.5),
    p75: pick(0.75),
    p90: pick(0.9),
    p95: pick(0.95),
    p99: pick(0.99),
    max: arr[n - 1],
  };
}

export function computePareto(values) {
  const arr = values.filter((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0).sort((a, b) => b - a);
  const n = arr.length;
  const total = arr.reduce((acc, v) => acc + v, 0);
  if (!n || total === 0) {
    const empty = { count: 0, sum: 0, pct: 0 };
    return { total: 0, n, top_1pct: empty, top_5pct: empty, top_10pct: empty, top_20pct: empty, bottom_50pct: empty, bottom_80pct: empty };
  }
  const sliceTop = (frac) => {
    const count = Math.max(1, Math.ceil(n * frac));
    const sum = arr.slice(0, count).reduce((a, v) => a + v, 0);
    return { count, sum: Math.round(sum), pct: Math.round((sum / total) * 10000) / 100 };
  };
  const sliceBottom = (frac) => {
    const count = Math.floor(n * frac);
    const sum = arr.slice(n - count).reduce((a, v) => a + v, 0);
    return { count, sum: Math.round(sum), pct: Math.round((sum / total) * 10000) / 100 };
  };
  return {
    total: Math.round(total),
    n,
    top_1pct: sliceTop(0.01),
    top_5pct: sliceTop(0.05),
    top_10pct: sliceTop(0.1),
    top_20pct: sliceTop(0.2),
    bottom_50pct: sliceBottom(0.5),
    bottom_80pct: sliceBottom(0.8),
  };
}

export function computeLorenzCurve(values, steps = 50) {
  const arr = values.filter((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
  const n = arr.length;
  const total = arr.reduce((a, v) => a + v, 0);
  if (!n || total === 0) {
    return Array.from({ length: steps + 1 }, (_, i) => [Math.round((i / steps) * 1000) / 10, Math.round((i / steps) * 1000) / 10]);
  }
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) prefix[i + 1] = prefix[i] + arr[i];
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const idx = Math.round((i / steps) * n);
    const x = Math.round((idx / n) * 1000) / 10;
    const y = Math.round((prefix[idx] / total) * 1000) / 10;
    points.push([x, y]);
  }
  return points;
}

export function computeGini(values) {
  const arr = values.filter((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
  const n = arr.length;
  const total = arr.reduce((a, v) => a + v, 0);
  if (!n || total === 0) return 0;
  let weightedSum = 0;
  for (let i = 0; i < n; i += 1) weightedSum += (i + 1) * arr[i];
  const gini = (2 * weightedSum) / (n * total) - (n + 1) / n;
  return Math.round(Math.max(0, Math.min(1, gini)) * 1000) / 1000;
}

export function bucketize(values, specs) {
  const counts = specs.map((s) => ({ bucket: s.label, count: 0, pct: 0 }));
  const valid = values.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const total = valid.length || 1;
  for (const v of valid) {
    for (let i = 0; i < specs.length; i += 1) {
      const s = specs[i];
      if (v >= s.min && (s.max === Infinity || v <= s.max)) {
        counts[i].count += 1;
        break;
      }
    }
  }
  for (const c of counts) c.pct = Math.round((c.count / total) * 10000) / 100;
  return counts;
}
