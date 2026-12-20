// Fetch public GitHub documents and attributed fallback pages. Never attach credentials or execute repository content.
import { createFallback, validFallback } from './lib/readme-fallback.mjs';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { PROJECT_ROOT, getArchiveRoot, readJson } from './lib/utils.mjs';
export const sha = (s) => createHash('sha256').update(s).digest('hex');
export const folder = join(PROJECT_ROOT, '.local', 'v11');
export const key = (p) => sha([p.url, p.npm, p.version].join('\n'));
export const file = (p) => join(folder, 'docs', key(p) + '.json');
export async function save(path, x) {
  const tmp = path + '.' + process.pid + '.tmp';
  await writeFile(tmp, JSON.stringify(x), { mode: 0o600 });
  await rename(tmp, path);
}
export async function catalog() {
  const { meta } = await readJson(join(PROJECT_ROOT, 'data/observatory-latest.json'));
  const raw = JSON.parse(
    gunzipSync(await readFile(join(getArchiveRoot(), meta.snapshot_date, 'plugins.json.gz'))),
  );
  return { plugins: raw.plugins, meta };
}
export function candidates(p) {
  const m = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:\/tree\/([\w.-]+)\/([\w.%/ \p{L}\p{N}-]+))?\/?$/u.exec(
    p.url || '',
  );
  if (!m || m[0].includes('..')) return [];
  try {
    if (
      decodeURIComponent(m[3] || '')
        .split('/')
        .some((x) => x === '..' || x === '.') ||
      /%2f|%5c/i.test(m[3] || '')
    )
      return [];
  } catch {
    return [];
  }
  const dir = m[3] ? m[3].replace(/\/$/, '') + '/' : '';
  const ref = m[2] || 'HEAD';
  const version = String(p.version || '').replace(/^v/, '');
  const refs = /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version) ? ['v' + version, version] : [];
  if (p.tarball?.includes('/releases/download/' + version + '/')) refs.reverse();
  const plan = [
    ...refs.map((v) => [v, 'README.md', 'version']),
    ...['README.md', 'README.zh-CN.md', 'readme.md', 'README.MD', 'README'].map((n) => [ref, n, 'branch']),
  ];
  return plan.map(([branch, name, source]) => ({
    source,
    url: 'https://github.com/' + m[1] + '/blob/' + branch + '/' + dir + name,
    raw: 'https://raw.githubusercontent.com/' + m[1] + '/' + branch + '/' + dir + name,
  }));
}
export async function cached(p) {
  try {
    const c = await readJson(file(p));
    if (c.key !== key(p) || !Number.isFinite(c.at)) return null;
    if (c.source === 'catalog') return c.why && !c.body ? c : null;
    if (['root', 'npm', 'npm-version', 'branch'].includes(c.source) && validFallback(p, c)) return c;
    if (c.sha !== sha(c.body) || !candidates(p).some((d) => d.url === c.url && d.source === c.source)) return null;
    return c;
  } catch {
    return null;
  }
}
let cooldown = 0,
  requests = 0;
async function fetchOne(item, old) {
  for (let attempt = 0; attempt < 3; attempt++) {
    while (cooldown > Date.now()) await pause(cooldown - Date.now() + Math.random() * 900);
    try {
      const headers = old?.url === item.url && old.etag ? { 'If-None-Match': old.etag } : {};
      requests++;
      const r = await fetch(item.raw, {
        headers,
        signal: AbortSignal.timeout(16000),
        credentials: 'omit',
        redirect: 'error',
      });
      if (r.status === 304 && old?.url === item.url) return { ...old, at: Date.now() };
      if ([404, 410, 451].includes(r.status)) {
        await r.body?.cancel();
        return null;
      }
      if (!r.ok) {
        await r.body?.cancel();
        if ([429, 403].includes(r.status))
          cooldown = Date.now() + 1000 * Math.max(30, Number(r.headers.get('retry-after')) || 60);
        throw Error('http ' + r.status);
      }
      const chunks = [];
      let bytes = 0;
      for await (const b of r.body) {
        bytes += b.length;
        if (bytes > 2_000_000) throw Error('oversize');
        chunks.push(b);
      }
      const body = Buffer.concat(chunks).toString('utf8');
      if (!body.trim() || body.includes('\0') || /^<!doctype html/i.test(body.trimStart())) return null;
      return {
        body,
        sha: sha(body),
        at: Date.now(),
        source: item.source,
        url: item.url,
        etag: r.headers.get('etag'),
      };
    } catch (err) {
      if (attempt === 2) throw err;
      await pause((attempt + 1) * 1000 + Math.random() * 500);
    }
  }
}
export async function collect(p, { refresh = false } = {}) {
  const old = await cached(p);
  const ttl = old?.source === 'version' ? 30 : old?.source === 'catalog' ? 1 : 3;
  if (!refresh && old && old.why !== 'unsupported-path' && Date.now() - old.at < 86400000 * ttl) return 'cached';
  const plan = candidates(p);
  let failed = false;
  for (const item of plan) {
    let o;
    try {
      o = await fetchOne(item, old);
    } catch {
      failed = true;
      continue;
    }
    if (!o) continue;
    await save(file(p), { ...o, key: key(p) });
    return o.source;
  }
  if (failed) throw Error('transient fetch failure');
  const miss = {
    source: 'catalog',
    key: key(p),
    at: Date.now(),
    why: plan.length ? 'not-found' : 'unsupported-path',
  };
  await save(file(p), miss);
  return 'catalog';
}
export async function backfill(plugins, importStaged = false) {
  const used = [],
    missing = [];
  for (let i = 0; i < plugins.length; i += 40) {
    const pending = await Promise.all(plugins.slice(i, i + 40).map(async (p) => [p, await cached(p)]));
    for (const [p, d] of pending) {
      if (!d) throw Error('Unresolved primary document');
      if (d.source === 'catalog') {
        if (importStaged || !d.checkedAlternates) missing.push(p);
      } else used.push({ sha: d.sha, url: d.url });
    }
  }
  const lookup = createFallback(plugins, { used });
  const result = { rechecked: missing.length, restored: 0 };
  let pos = 0;
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      while (pos < missing.length) {
        const p = missing[pos++];
        const extra = importStaged
          ? await readJson(join(folder, 'fallback', key(p) + '.json')).catch((e) => {
              if (e.code === 'ENOENT') return null;
              throw e;
            })
          : await lookup(p);
        if (extra) {
          if (!validFallback(p, extra)) throw Error('Invalid document source');
          await save(file(p), extra);
          result.restored++;
        } else {
          await save(file(p), { ...(await cached(p)), checkedAlternates: true });
        }
      }
    }),
  );
  return result;
}
async function main() {
  const { plugins } = await catalog();
  await mkdir(join(folder, 'docs'), { recursive: true });
  const todo = [...new Map(plugins.map((p) => [key(p), p])).values()].sort(
    (a, b) => (b.downloadsNpm ?? -1) - (a.downloadsNpm ?? -1),
  );
  const stats = { size: todo.length, done: 0 },
    start = Date.now();
  const snapshot = () =>
    console.log(JSON.stringify({ ...stats, requests, seconds: Math.round((Date.now() - start) / 1000) }));
  const timer = setInterval(snapshot, 30000);
  let failures = [];
  const run = async (jobs) => {
    let index = 0;
    await Promise.all(
      Array.from({ length: Math.min(40, Math.max(1, +process.env.OBS_DOC_WORKERS || 18)) }, async () => {
        while (index < jobs.length) {
          const p = jobs[index++];
          const status = await collect(p, { refresh: process.argv.includes('--refresh') }).catch(() => {
            failures.push(p);
            return 'transient';
          });
          stats[status] = (stats[status] || 0) + 1;
          if (status !== 'transient') stats.done++;
          if (stats.done % 1000 === 0) snapshot();
        }
      }),
    );
  };
  try {
    await run(todo);
    if (failures.length) {
      const retry = failures;
      failures = [];
      await run(retry);
    }
    snapshot();
    if (failures.length) throw Error(failures.length + ' unresolved requests, resume with npm run docs:fetch');
    console.log(await backfill(plugins));
  } finally {
    clearInterval(timer);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
