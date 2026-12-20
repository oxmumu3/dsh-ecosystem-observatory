// A second pass for listings without a versioned or standard-branch README.
// Public GETs only. Nothing in a fetched response is executed.
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';

const sha = (value) => createHash('sha256').update(value).digest('hex');
const key = (p) => sha([p.url, p.npm, p.version].join('\n'));
const variants = [
  'Readme.md',
  'README.zh.md',
  'README_CN.md',
  'README_CN.MD',
  'README.rst',
  'README.txt',
  'readme.MD',
];
const project = (p) => {
  const m = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:\/tree\/([\w.-]+)\/([\w.%/ \p{L}\p{N}-]+))?\/?$/u.exec(
    p.url || '',
  );
  if (!m || m[0].includes('..')) return null;
  let dir;
  try {
    dir = (m[3] || '').replace(/\/$/, '').split('/').map(decodeURIComponent);
  } catch {
    return null;
  }
  if (dir.some((s) => s === '.' || s === '..' || /[\\/?#\x00-\x1f]/.test(s))) return null;
  return { repo: m[1], ref: m[2] || 'HEAD', dir: dir.map(encodeURIComponent).join('/') };
};
const npmName = (name) =>
  typeof name === 'string' && /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i.test(name);
const npmUrl = (name) => 'https://www.npmjs.com/package/' + name;
function usable(body) {
  return (
    typeof body === 'string' &&
    body.trim().length >= 40 &&
    !body.includes('\0') &&
    !/^\s*(?:<!doctype html|<html\b|ERROR:\s*No README|No README (?:data|file|found)|This package does not have a README)/i.test(
      body,
    ) &&
    !(
      body.length < 400 &&
      /README is (?:now )?the repository default|简体中文说明(?:已成为仓库首页|与当前状态见)/i.test(body)
    ) &&
    Buffer.byteLength(body) <= 760000
  );
}
function mentions(body, name) {
  if (!name) return false;
  const escaped = name.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  return new RegExp('(?:^|[^@\\w./-])' + escaped + '(?![\\w/-]|\\.[\\w-])', 'i').test(body);
}
function hasAnchor(p, body, source) {
  if (npmName(p.npm) && mentions(body, p.npm)) return true;
  const name = source.repo.split('/').at(-1);
  const leaf = decodeURIComponent(source.dir.split('/').at(-1));
  const specific = (s) =>
    s.length > 3 &&
    !/^(?:packages?|plugins?|dsh[-_]plugin|bundle|core|apps?|tools?|web|release|adapter|host|client|server|main|agent|test|src|docs?|extensions?)$/i.test(
      s,
    );
  return (
    /\b(?:dsh|deepseek[- ]?harness)\b|插件/i.test(body) &&
    ((mentions(body, leaf) && specific(leaf)) ||
      (specific(name) &&
        mentions(body, name) &&
        (!specific(leaf) || body.toLowerCase().includes(leaf.toLowerCase()))))
  );
}
function paths(s, root = false) {
  const folder = root || !s.dir ? '' : s.dir + '/';
  return (root ? ['README.md', 'README.zh-CN.md', 'readme.md', 'Readme.md'] : variants).map((name) => ({
    url: 'https://github.com/' + s.repo + '/blob/' + s.ref + '/' + folder + name,
    raw: 'https://raw.githubusercontent.com/' + s.repo + '/' + s.ref + '/' + folder + name,
  }));
}

export function validFallback(p, c) {
  if (!c || c.key !== key(p) || !usable(c.body) || c.sha !== sha(c.body)) return false;
  if (c.source === 'npm-version') return versioned(p) && c.url === packageUrl(p);
  if (c.source === 'npm') return npmName(p.npm) && c.url === npmUrl(p.npm);
  const s = project(p);
  if (!s) return false;
  if (c.source === 'branch') return paths(s).some((x) => x.url === c.url);
  return c.source === 'root' && !!s.dir && paths(s, true).some((x) => x.url === c.url) && hasAnchor(p, c.body, s);
}

async function get(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(12000) });
      if (!r.ok) {
        await r.body?.cancel();
        if ([403, 429].includes(r.status)) throw Error('rate-limit');
        if (r.status < 500) return null;
      } else {
        const chunks = [];
        let size = 0;
        for await (const b of r.body) {
          if ((size += b.length) > 12_000_000) return null;
          chunks.push(b);
        }
        return Buffer.concat(chunks).toString('utf8');
      }
    } catch (error) {
      if (error.message === 'rate-limit') throw error;
    }
    if (!attempt) await pause(800);
  }
  throw Error('temporary document failure');
}

// Only inspect the exact package from the public registry, in memory. Never
// install a package, follow links, extract files to disk, or run lifecycle code.
const versioned = (p) => npmName(p.npm) && /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(p.version);
const packageUrl = (p) => npmUrl(p.npm) + '/v/' + p.version;
const cap = 8_000_000;
async function getBytes(url, limit) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000), credentials: 'omit', redirect: 'error' });
  if (!r.ok || Number(r.headers.get('content-length')) > limit) {
    await r.body?.cancel();
    if (r.status === 403 || r.status === 429) throw Error('rate-limit');
    if (r.status >= 500) throw Error('temporary package failure');
    return null;
  }
  const chunks = [];
  let size = 0;
  for await (const b of r.body) {
    if ((size += b.length) > limit) return null;
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}

async function packageReadme(p, readBytes) {
  const base = 'https://registry.npmjs.org/';
  const raw = await readBytes(base + p.npm.replace('/', '%2F') + '/' + p.version, 512000);
  if (!raw) return null;
  const data = JSON.parse(raw);
  const url = data.dist?.tarball;
  if (
    data.name !== p.npm ||
    data.version !== p.version ||
    data.dist?.unpackedSize > cap ||
    url !== base + p.npm + '/-/' + p.npm.split('/').at(-1) + '-' + p.version + '.tgz'
  )
    return null;
  const compressed = await readBytes(url, cap);
  if (
    !compressed ||
    compressed.length > cap ||
    data.dist.integrity !== 'sha512-' + createHash('sha512').update(compressed).digest('base64')
  )
    return null;
  let tar;
  try {
    tar = gunzipSync(compressed, { maxOutputLength: cap });
  } catch {
    return null;
  }
  const str = (i, n) => tar.toString('utf8', i, i + n).split('\0')[0];
  for (let i = 0; i + 512 <= tar.length; ) {
    const name = str(i, 100);
    if (!name) break;
    const size = str(i + 124, 12).trim();
    if (!/^[0-7]+$/.test(size)) return null;
    const n = parseInt(size, 8);
    if (i + 512 + n > tar.length) return null;
    if (/^package\/README\.md$/i.test(name) && !str(i + 345, 155) && [0, 48].includes(tar[i + 156])) {
      return tar.toString('utf8', i + 512, i + 512 + n);
    }
    i += 512 + Math.ceil(n / 512) * 512;
  }
  return null;
}

// Pass all catalog entries, not just missing rows. Decline a shared README
// that could describe several products, even when all mention the same repo.
export function createFallback(
  plugins,
  { used = [], read = get, readBytes = read === get ? getBytes : null } = {},
) {
  const groups = new Map(),
    names = new Map();
  const usedDocs = new Set(),
    usedUrls = new Set();
  for (const doc of used) {
    if (doc?.sha) usedDocs.add(doc.sha);
    if (doc?.url) usedUrls.add(doc.url);
  }
  for (const p of plugins) {
    const repo = project(p)?.repo.toLowerCase();
    if (repo) {
      if (!groups.has(repo)) groups.set(repo, []);
      groups.get(repo).push(p);
    }
    if (p.npm) names.set(p.npm, (names.get(p.npm) || 0) + 1);
  }
  const roots = new Map();
  return async function fallback(p) {
    const accept = (body, source, url) => {
      if (!usable(body) || usedUrls.has(url)) return null;
      const digest = sha(body);
      if (usedDocs.has(digest)) return null;
      usedDocs.add(digest);
      usedUrls.add(url);
      return { source, url, body, sha: digest, key: key(p), at: Date.now() };
    };
    if (npmName(p.npm) && names.get(p.npm) === 1) {
      const raw = await read('https://registry.npmjs.org/' + p.npm.replace('/', '%2F'));
      if (raw) {
        let pkg;
        try {
          pkg = JSON.parse(raw);
        } catch {
          throw Error('invalid npm metadata');
        }
        if (pkg?.name === p.npm) {
          const hit = accept(pkg.readme, 'npm', npmUrl(p.npm));
          if (hit) return hit;
        }
      }
    }
    const s = project(p);
    if (!s) return null;
    for (const { raw, url } of paths(s)) {
      const hit = accept(await read(raw), 'branch', url);
      if (hit) return hit;
    }
    const siblings = groups.get(s.repo.toLowerCase());
    if (s.dir && !siblings.some((q) => !project(q).dir)) {
      for (const { raw, url } of paths(s, true)) {
        if (!roots.has(raw)) roots.set(raw, read(raw));
        const body = await roots.get(raw);
        if (!usable(body)) continue;
        if (siblings.length > 1) {
          const hits = siblings.filter((q) => npmName(q.npm) && mentions(body, q.npm));
          if (hits.length !== 1 || key(hits[0]) !== key(p)) continue;
        }
        if (hasAnchor(p, body, s)) {
          const hit = accept(body, 'root', url);
          if (hit) return hit;
        }
      }
    }
    if (readBytes && versioned(p) && names.get(p.npm) === 1) {
      return accept(await packageReadme(p, readBytes), 'npm-version', packageUrl(p));
    }
    return null;
  };
}
