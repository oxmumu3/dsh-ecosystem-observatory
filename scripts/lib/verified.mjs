/**
 * Public-source, UTC, inclusive windows. Keep self-contained: the dashboard
 * embeds this function verbatim and can run it on demand without credentials.
 * The npm series is distinct from mirror counts and from the catalog snapshot.
 */
export async function verifyPackage(name, start, end, options = {}) {
  const ms = 86400000;
  const iso = (n) => new Date(n).toISOString().slice(0, 10);
  const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)
    && Number.isFinite(Date.parse(s)) && iso(Date.parse(s)) === s;
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  const fail = (code) => { throw new Error(code); };
  if (typeof name !== 'string' || name.length > 214 ||
      !/^(?:@[a-zA-Z0-9~-][a-zA-Z0-9._~-]*\/)?[a-zA-Z0-9~-][a-zA-Z0-9._~-]*$/.test(name)) fail('invalid-package');
  if (!validDate(start) || !validDate(end) || start < '2015-01-10' || start > end || end >= iso(Date.now()) ||
      Date.parse(end) - Date.parse(start) >= 365 * ms) fail('invalid-window');

  const encoded = encodeURIComponent(name);
  const issues = {};
  const api = 'https://api.npmjs.org/downloads/';
  const mirrorApi = 'https://registry.npmmirror.com/downloads/';
  const fetcher = options.fetch || globalThis.fetch;
  async function read(url) {
    let response;
    try {
      response = await fetcher(url, {
        credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(options.timeoutMs ?? 12000),
      });
    } catch (err) {
      fail(err?.name === 'TimeoutError' ? 'timeout' : 'network-or-cors');
    }
    if (!response.ok) fail('http-' + response.status);
    try { return await response.json(); } catch { fail('invalid-response'); }
  }
  async function probe(source, fn) {
    try { return await fn(); }
    catch (err) { issues[source] = err.message; return null; }
  }
  async function metric(base, kind, from, to, pkg = name) {
    const row = await read(base + kind + '/' + from + ':' + to + '/' + encodeURIComponent(pkg));
    if (row?.package !== pkg) fail('package-mismatch');
    if (row.start !== from || row.end !== to) fail('window-mismatch');
    if (kind === 'point' && !count(row.downloads)) fail('invalid-count');
    return row.downloads;
  }
  // A correctly dated last day can be an all-zero placeholder before
  // aggregation. Confirm activity on the high-volume npm CLI on EACH feed.
  async function ready(base) {
    if (!(await metric(base, 'point', end, end, 'npm'))) fail('source-pending');
  }

  const metadata = probe('registry', async () => {
    const pack = await read('https://registry.npmjs.org/' + encoded);
    if (pack?.name !== name) fail('package-mismatch');
    const releases = [];
    for (const [version, at] of Object.entries(pack.time || {})) {
      if (version === 'created' || version === 'modified' || version === 'unpublished') continue;
      if (!/^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(version)) continue;
      if (typeof at !== 'string' || !validDate(at.slice(0, 10)) || !/T.*(?:Z|[+-]\d\d:\d\d)$/.test(at)
          || !Number.isFinite(Date.parse(at))) fail('invalid-publish-time');
      releases.push({ version, at: new Date(at).toISOString() });
    }
    if (!releases.length) fail('missing-publish-times');
    releases.sort((a, b) => a.at.localeCompare(b.at));
    const first = releases[0].at.slice(0, 10);
    return { first, releases: releases.filter(({ at }) => at.slice(0, 10) >= start && at.slice(0, 10) <= end) };
  });
  const mirrorPending = probe('mirror', async () => {
    await ready(mirrorApi);
    if ((await metadata)?.first > end) fail('not-yet-published');
    return metric(mirrorApi, 'point', start, end);
  });
  const npmPending = probe('npm', async () => {
    await ready(api);
    const first = (await metadata)?.first;
    if (first > end) fail('not-yet-published');
    const from = first && first < start && first >= '2015-01-10'
      ? iso(Math.max(Date.parse(first), Date.parse(end) - 364 * ms)) : start;
    const rows = await metric(api, 'range', from, end);
    const days = (Date.parse(end) - Date.parse(from)) / ms + 1;
    if (!Array.isArray(rows) || rows.length !== days) fail('missing-days');
    for (let i = 0; i < days; i++) {
      if (rows[i]?.day !== iso(Date.parse(from) + i * ms) || !count(rows[i].downloads)) fail('invalid-day');
    }
    return rows;
  });
  const [meta, rows, mirror] = await Promise.all([metadata, npmPending, mirrorPending]);
  const first = meta?.first ?? null;
  const releases = meta?.releases ?? null;
  const byDate = new Map();
  for (const { at } of releases || []) {
    const date = at.slice(0, 10);
    byDate.set(date, (byDate.get(date) || 0) + 1);
  }
  const series = (rows || []).filter(({ day }) => day >= start).map(({ day, downloads }) => ({
    date: day, n: downloads, versions: releases ? (byDate.get(day) || 0) : null,
  }));
  const npm = rows ? series.reduce((s, d) => s + d.n, 0) : null;
  const day = series.at(-1)?.n ?? null;
  const total = npm !== null && mirror !== null ? npm + mirror : null;
  const life = rows && first ? await probe('life', async () => {
    // npm's per-query limit is 18 months. Sum disjoint earlier windows;
    // suppress the whole cumulative figure if any part is unavailable.
    if (first < '2015-01-10') fail('before-history');
    if (rows.some((r) => r.day < first && r.downloads > 0)) fail('before-publication');
    let sum = rows.reduce((s, r) => s + r.downloads, 0);
    for (let stop = Date.parse(rows[0].day) - ms; stop >= Date.parse(first);) {
      const begin = Math.max(Date.parse(first), stop - 364 * ms);
      sum += await metric(api, 'point', iso(begin), iso(stop));
      stop = begin - ms;
    }
    return sum;
  }) : null;
  function mean(published) {
    // Exclude pre-publication days from both cohorts, including for new packages.
    const days = series.filter((d) => first && d.date >= first && Boolean(d.versions) === published);
    return days.length ? Number((days.reduce((s, d) => s + d.n, 0) / days.length).toFixed(2)) : null;
  }
  const status = npm === null && mirror === null ? 'unavailable'
    : Object.keys(issues).length ? 'partial' : 'ok';
  return {
    start, end, npm, mirror, total, life, first, day, versions: releases?.length ?? null,
    releaseDays: releases ? byDate.size : null, on: mean(true), off: mean(false), series,
    releases, checkedAt: new Date().toISOString(), status, issues,
  };
}

/** Never blend two fetches or carry an old date range into a fresh window. */
export function preferVerified(result, previous) {
  if (!previous || previous.start !== result.start || previous.end !== result.end) return result;
  const lost = ['npm', 'mirror', 'life', 'versions'].some((key) => previous[key] != null && result[key] == null);
  if (!lost || (previous.total == null && result.total != null)) return result;
  return { ...previous, cached: true, retryIssues: result.issues };
}
