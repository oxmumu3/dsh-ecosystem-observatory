import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { PROJECT_ROOT, assertPublicText, daysBetween, isIsoDate } from './utils.mjs';
import { makeUniverse, observations } from './universe.mjs';

export const historyDir = join(PROJECT_ROOT, 'data/rank-history');
const npmAt = (r) => (r[2] === '=' ? r[0] : r[2] || '').trim().toLowerCase();
const listing = (owner, name) => ((owner || 'unknown').trim() + '/' + name.trim()).toLowerCase();

// Store the full ranked denominator, including packages that later disappear.
// Keep identifiers for non-ranked listings too, so a first measurement is not a first listing.
function packSnapshot(date, catalogDate, window, items) {
  if (!isIsoDate(date) || !isIsoDate(catalogDate) || !isIsoDate(window.start) || !isIsoDate(window.end) ||
      daysBetween(window.start, window.end) !== 29) throw Error('Invalid rank snapshot dates');
  const ranked = makeUniverse(items);
  if (!ranked.length || ranked.some((p) => !p.npmLower || !Number.isSafeInteger(p.dlNpm) || p.dlNpm < 0 ||
      !Number.isSafeInteger(p.dlMirror) || p.dlMirror < 0)) throw Error('Invalid ranked package');
  const rows = ranked.map((p) => [p.npmLower, p.dlNpm, p.dlMirror, p.stars]);
  rows.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  const unranked = [...new Set(items.filter((p) => p.status !== 'ok' && p.npmLower).map((p) => p.npmLower))].sort();
  const listings = [...new Set(items.map((p) => p.key))].sort();
  return { schema: 1, date, catalogDate, window: [window.start, window.end], rows, unranked, listings };
}

export function snapshotFromIndexes(coord, research, meta) {
  if (coord.latest_date !== meta.snapshot_date || research.date !== meta.snapshot_date ||
      research.window.start !== meta.downloads_window.start || research.window.end !== meta.downloads_window.end ||
      coord.rows.length !== research.extra.length) throw Error('Rank indexes and observation dates differ');
  return packSnapshot(meta.snapshot_date, meta.plugins_updated, research.window, coord.rows.map((r, i) => ({
    key: listing(r[1], r[0]), npmLower: npmAt(r), dlNpm: research.extra[i][0], dlMirror: r[5],
    status: research.extra[i][1], stars: r[4], cat: r[3],
  })));
}

export function snapshotFromArchive(daily, archive) {
  const rows = archive.plugins;
  if (daily.community_total !== rows.length || daily.plugins_updated !== archive.updated ||
      daily.has_npm_count !== rows.filter((p) => p.npm).length) throw Error('Historical catalog differs from daily snapshot');
  const obs = observations(rows, daily.downloads_window);
  return packSnapshot(daily.date, archive.updated, daily.downloads_window, rows.map((p) => {
    const key = listing(p.owner, p.name);
    const [dlNpm, status] = obs.get(key);
    return {
      key, npmLower: (p.npm || '').trim().toLowerCase(), dlNpm, dlMirror: p.downloadsNpmmirror,
      status, stars: p.stars ?? 0, cat: p.category,
    };
  }));
}

export function selectRankDate(dates, current) {
  return dates.map((date) => ({ date, days: daysBetween(date, current) }))
    .filter(({ days }) => days >= 1 && days <= 10)
    .sort((a, b) => Math.abs(a.days - 7) - Math.abs(b.days - 7) || a.days - b.days)[0]?.date ?? null;
}

// Encode three full ranks alongside the earlier values. The row index matches the
// current coordinate index, while identity across snapshots is the full npm name.
export function alignRankSnapshot(previous, coord, currentCatalogDate) {
  if (!previous) return null;
  const { date, rows, window, catalogDate } = previous;
  if (previous.schema !== 1 || !rows.length || daysBetween(date, coord.latest_date) <= 0 ||
      catalogDate > currentCatalogDate) throw Error('Invalid earlier rank baseline');
  const byNpm = new Map(rows.map(([pkg, n, m, s]) => [pkg, [n, m, s]]));
  if (byNpm.size !== rows.length) throw Error('Duplicate package in rank baseline');
  for (const value of [(r) => r[0], (r) => r[1], (r) => r[0] + r[1]]) {
    const sorted = [...byNpm.values()].sort((a, b) => value(b) - value(a));
    let rank = 0;
    for (let i = 0; i < sorted.length; i++) {
      if (!i || value(sorted[i]) !== value(sorted[i - 1])) rank = i + 1;
      sorted[i].push(rank);
    }
  }
  const unranked = new Set(previous.unranked);
  const listings = new Set(previous.listings);
  const points = coord.rows.map((r) => {
    const npm = npmAt(r);
    if (!npm) return null;
    if (byNpm.has(npm)) return byNpm.get(npm);
    if (unranked.has(npm) || listings.has(listing(r[1], r[0]))) return 'recovered';
    const added = r[9]?.length === 6 ? '20' + r[9].slice(0, 2) + '-' + r[9].slice(2, 4) + '-' + r[9].slice(4) : '';
    if (isIsoDate(added) && added > catalogDate && added <= currentCatalogDate) return 'new';
    return 'unknown';
  });
  return { date, catalogDate, currentCatalogDate, window, total: rows.length, points };
}

export async function historyDates(dir = historyDir) {
  const files = await readdir(dir).catch((error) => { if (error.code === 'ENOENT') return []; throw error; });
  return files.filter((s) => s.endsWith('.json.gz') && isIsoDate(s.slice(0, -8))).map((s) => s.slice(0, -8)).sort();
}

export async function loadRankBaseline(coord, catalogDate, dir = historyDir) {
  const date = selectRankDate(await historyDates(dir), coord.latest_date);
  if (!date) return null;
  const raw = gunzipSync(await readFile(join(dir, date + '.json.gz'))).toString('utf8');
  assertPublicText(raw, 'rank baseline');
  const prior = JSON.parse(raw);
  if (prior.date !== date) throw Error('Rank baseline date mismatch');
  return alignRankSnapshot(prior, coord, catalogDate);
}

export function buildPrecomputedDiffContext(universe, rankBase, tasks, metric = 'dlNpm') {
  const prevByKey = new Map();
  const prevEntries = [];
  for (const item of universe) {
    if (!rankBase || !Array.isArray(item.rankPoint)) continue;
    const [dlNpm, dlMirror, stars] = item.rankPoint;
    const prev = { dlNpm, dlMirror, dlRaw: dlNpm + dlMirror, stars };
    prevByKey.set(item.key, prev);
    prevEntries.push({ item, prev });
  }

  const curSorted = [...universe].sort((a, b) => b[metric] - a[metric] || a.npm.localeCompare(b.npm));
  const curRankByKey = new Map();
  let rk = 0;
  for (let i = 0; i < curSorted.length; i++) {
    if (!i || curSorted[i - 1][metric] !== curSorted[i][metric]) rk = i + 1;
    curRankByKey.set(curSorted[i].key, rk);
  }

  const prevSorted = [...prevEntries].sort((a, b) => b.prev[metric] - a.prev[metric] || a.item.npm.localeCompare(b.item.npm));
  const prevRankByKey = new Map();
  rk = 0;
  for (let i = 0; i < prevSorted.length; i++) {
    if (!i || prevSorted[i - 1].prev[metric] !== prevSorted[i].prev[metric]) rk = i + 1;
    prevRankByKey.set(prevSorted[i].item.key, rk);
  }

  const trackGroups = new Map();
  for (const item of universe) {
    if (item.primary && tasks[item.primary]) {
      const k = 'primary:' + item.primary;
      if (!trackGroups.has(k)) trackGroups.set(k, []);
      trackGroups.get(k).push(item);
    }
    for (const tid of new Set(item.tasks || [])) {
      if (!tasks[tid]) continue;
      const prefix = tasks[tid].axis === 'channel' ? 'channel:' : 'all:';
      const k = prefix + tid;
      if (!trackGroups.has(k)) trackGroups.set(k, []);
      trackGroups.get(k).push(item);
    }
  }
  for (const list of trackGroups.values()) {
    list.sort((a, b) => b[metric] - a[metric] || a.npm.localeCompare(b.npm));
  }

  // Flat typed arrays sorted by current metric descending for sub-second cross-rank diffing
  const nPaired = prevEntries.length;
  const pairedCurSorted = [...prevEntries].sort(
    (a, b) => b.item[metric] - a.item[metric] || a.item.npm.localeCompare(b.item.npm),
  );
  const pairedCurRankByKey = new Map();
  const curVals = new Float64Array(nPaired);
  const prevVals = new Float64Array(nPaired);
  for (let i = 0; i < nPaired; i++) {
    curVals[i] = pairedCurSorted[i].item[metric];
    prevVals[i] = pairedCurSorted[i].prev[metric];
    if (!i || curVals[i - 1] !== curVals[i]) rk = i + 1;
    pairedCurRankByKey.set(pairedCurSorted[i].item.key, rk);
  }

  return {
    pairedCurRankByKey,
    prevByKey,
    prevRankByKey,
    curRankByKey,
    prevTotal: nPaired,
    paired: prevEntries,
    pairedCurSorted,
    curVals,
    prevVals,
    trackGroups,
  };
}

export function fastRankCrossings(p, pre, tasks, metric = 'dlNpm') {
  const pPrevPt = pre.prevByKey.get(p.key);
  if (!pPrevPt) return { passedMe: [], iPassed: [] };
  const pPrev = pPrevPt[metric];
  const pCur = p[metric];
  const { curVals, prevVals, pairedCurSorted } = pre;
  const n = pairedCurSorted.length;

  const pack = (idx) => {
    const q = pairedCurSorted[idx].item;
    const qp = pairedCurSorted[idx].prev;
    const tid = q.primary ?? q.tasks?.find((t) => tasks[t]?.axis !== 'channel') ?? '';
    return {
      key: q.key,
      name: q.name,
      npm: q.npm,
      title: q.title || '',
      prev: qp[metric],
      cur: q[metric],
      trackId: tid,
      trackLabel: tid && tasks[tid] ? tasks[tid].zh || tid : q.cat || '',
    };
  };

  // passedMe: curVal > pCur (contiguous prefix of curVals sorted desc) AND prevVal <= pPrev
  const passedMe = [];
  let i = 0;
  while (i < n && curVals[i] > pCur) {
    if (prevVals[i] <= pPrev && pairedCurSorted[i].item.key !== p.key) {
      passedMe.push(pack(i));
    }
    i++;
  }
  // iPassed: curVal <= pCur (remaining suffix) AND prevVal > pPrev
  const iPassed = [];
  while (i < n) {
    if (prevVals[i] > pPrev && pairedCurSorted[i].item.key !== p.key) {
      iPassed.push(pack(i));
    }
    i++;
  }
  return { passedMe, iPassed };
}
