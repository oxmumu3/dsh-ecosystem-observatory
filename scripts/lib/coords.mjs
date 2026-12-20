import { isIsoDate, normalizeRepoBase, safeUrl } from './utils.mjs';

export const COMPAT_BUCKETS = [
  'explicit_03x',
  'open_legacy',
  'capped_below_03',
  'undeclared',
  'gh_only',
  'other_or_unparsed',
];

const COMPAT_INDEX = new Map(COMPAT_BUCKETS.map((k, i) => [k, i]));

/**
 * Pure percentile helper (1-indexed rank where higher value = better rank).
 * Returns { rank, total, top_pct } where top_pct is in (0, 100], rounded to 1 decimal.
 */
export function computeRankStats(value, sortedDescValues) {
  const total = sortedDescValues.length;
  if (!total || typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  // Binary search for first index where sortedDescValues[i] <= value (strictly greater count = lo)
  let lo = 0;
  let hi = total;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedDescValues[mid] > value) lo = mid + 1;
    else hi = mid;
  }
  const rank = lo + 1;
  const top_pct = Math.max(0.1, Math.round((rank / total) * 1000) / 10);
  return { rank, total, top_pct: Math.min(100, top_pct) };
}

/**
 * Deterministic Red/Blue Ocean tier classification for a plugin category.
 * Uses supply count, headline mirror demand/supply ratio, and ex-Top3 ratio.
 */
export function classifyCategoryOcean({ count = 0, ratio_mirror = 0, ratio_mirror_ex_top3 = null } = {}) {
  const r = Number.isFinite(ratio_mirror) ? ratio_mirror : 0;
  const ex = Number.isFinite(ratio_mirror_ex_top3) ? ratio_mirror_ex_top3 : null;
  if (r >= 1.35 && (ex === null || ex < 0.70)) return 'head_monopoly';
  if ((ex !== null && ex >= 0.70) || (r >= 1.15 && count < 700 && (ex === null || ex >= 0.55))) return 'blue_gap';
  if ((count >= 650 && (r < 0.85 || (ex ?? 0) < 0.50)) || (r < 0.65 && (ex ?? 0) < 0.45)) return 'red_crowded';
  return 'balanced';
}

/**
 * Computes exact gap to the next milestone rank (Top 10% -> Top 3 -> #1 -> Leader).
 */
export function computeStepUpLadder(value, sortedDescValues) {
  const stats = computeRankStats(value, sortedDescValues);
  if (!stats) return null;
  const { rank, total, top_pct } = stats;
  const top10Idx = Math.max(0, Math.ceil(total * 0.10) - 1);
  if (rank > top10Idx + 1) {
    const target_value = sortedDescValues[top10Idx];
    return { rank, total, top_pct, target_tier: 'top10', target_value, gap: Math.max(1, target_value - value) };
  }
  if (rank > 3) {
    const target_value = sortedDescValues[Math.min(2, total - 1)];
    return { rank, total, top_pct, target_tier: 'top3', target_value, gap: Math.max(1, target_value - value) };
  }
  if (rank > 1) {
    const target_value = sortedDescValues[0];
    return { rank, total, top_pct, target_tier: 'top1', target_value, gap: Math.max(1, target_value - value) };
  }
  return { rank, total, top_pct, target_tier: 'leader', target_value: value, gap: 0 };
}

/**
 * Computes a 5-rung step-up ladder: Active (>=activeFloor) -> Top 25% -> Top 10% -> Top 3 -> #1 (leader).
 */
export function computeStepUpLadder5(value, sortedDescValues, activeFloor = 500) {
  const stats = computeRankStats(value, sortedDescValues);
  if (!stats) return null;
  const { rank, total, top_pct } = stats;
  const t25 = sortedDescValues[Math.max(0, Math.ceil(total * 0.25) - 1)];
  const t10 = sortedDescValues[Math.max(0, Math.ceil(total * 0.10) - 1)];
  const t3 = sortedDescValues[Math.min(2, total - 1)];
  const t1 = sortedDescValues[0];
  const rungs = [
    { id: 'active', threshold: activeFloor, reached: value >= activeFloor },
    { id: 'top25', threshold: t25, reached: rank <= Math.ceil(total * 0.25) },
    { id: 'top10', threshold: t10, reached: rank <= Math.ceil(total * 0.10) },
    { id: 'top3', threshold: t3, reached: rank <= 3 },
    { id: 'top1', threshold: t1, reached: rank === 1 },
  ];
  const nextRung = rungs.find((r) => !r.reached) || null;
  return {
    rank,
    total,
    top_pct,
    rungs,
    next_tier: nextRung ? nextRung.id : 'leader',
    next_threshold: nextRung ? nextRung.threshold : value,
    gap: nextRung ? Math.max(1, nextRung.threshold - value) : 0,
  };
}

/**
 * Maintains a rolling N-date delta-compressed history ring per plugin key ("owner/name" lowercased).
 * Each plugin stores [[dateIdx, stars, dlMirror, dlRaw], ...] keeping only points where metrics changed
 * (plus always preserving the earliest point inside the window and updating same-day reruns idempotently).
 */
export function updateHistoryRing(existingRing, snapshotDate, entriesByKey, maxDates = 14) {
  const prevDates = Array.isArray(existingRing?.dates) ? existingRing.dates.filter(isIsoDate) : [];
  const prevPlugins = existingRing?.plugins && typeof existingRing.plugins === 'object' ? existingRing.plugins : {};

  // Build ordered date list including snapshotDate
  const dateSet = new Set(prevDates);
  dateSet.add(snapshotDate);
  const allDates = [...dateSet].sort();
  const keptDates = allDates.slice(-maxDates);
  const keptDateIndex = new Map(keptDates.map((d, i) => [d, i]));
  const snapIdx = keptDateIndex.get(snapshotDate);

  // Map old date index -> new date index (-1 if dropped outside window)
  const oldToNewIdx = prevDates.map((d) => (keptDateIndex.has(d) ? keptDateIndex.get(d) : -1));
  const nextPlugins = {};

  for (const [key, curr] of entriesByKey.entries()) {
    const [stars, mirror, raw] = curr;
    const oldList = Array.isArray(prevPlugins[key]) ? prevPlugins[key] : [];
    const remapped = [];
    for (const pt of oldList) {
      if (!Array.isArray(pt) || pt.length < 4) continue;
      const newIdx = oldToNewIdx[pt[0]];
      if (newIdx < 0 || newIdx === snapIdx) continue;
      remapped.push([newIdx, pt[1], pt[2], pt[3]]);
    }

    const last = remapped.at(-1);
    if (!last) {
      remapped.push([snapIdx, stars, mirror, raw]);
    } else if (last[1] !== stars || last[2] !== mirror || last[3] !== raw) {
      remapped.push([snapIdx, stars, mirror, raw]);
    } else if (remapped.length === 1 && last[0] !== snapIdx) {
      // Unchanged since first observation: keep only initial anchor (client knows latest = current row)
    }

    nextPlugins[key] = remapped;
  }

  return {
    schema_version: 1,
    dates: keptDates,
    plugins: nextPlugins,
  };
}

function toYYMMDD(dateStr) {
  if (typeof dateStr !== 'string') return '';
  const d = dateStr.slice(0, 10);
  return isIsoDate(d) ? d.slice(2).replace(/-/g, '') : '';
}

function msToYYMMDD(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '';
  const iso = new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
  return toYYMMDD(iso);
}

/**
 * Compiles compact full-corpus coordinate index for all community plugins.
 * Row tuple:
 *   [0] name
 *   [1] owner
 *   [2] npmEnc ('=' if npm === name, '' if GH-only, else npm string)
 *   [3] catIdx (0..22)
 *   [4] stars (int >= 0)
 *   [5] dlMirror (int >= 0, or -1 if unavailable)
 *   [6] dlRaw (int >= 0, or -1 if unavailable)
 *   [7] compatIdx (index in COMPAT_BUCKETS)
 *   [8] version (string)
 *   [9] added6 ('YYMMDD' or '')
 *  [10] engineStr (string, '' if undeclared/GH-only)
 *  [11] pubDate6 ('YYMMDD' or '')
 *  [12] isMono (0 or 1)
 *  [13] urlOverride ('' when standard https://github.com/<owner>/<name>, else URL)
 *  [14] hist (compact [[dateIdx, stars, dlMirror, dlRaw], ...] when >0 historical points exist, else 0)
 */
export function buildCoordIndex({
  plugins,
  indexMetaByNpm,
  repoCount,
  oct22ByKey,
  historyRing,
  latestDay,
}) {
  const cats = [...new Set(plugins.map((p) => String(p.category || 'other').trim() || 'other'))].sort();
  const catIndex = new Map(cats.map((c, i) => [c, i]));

  const oct22Date = '2026-10-22';
  const ringDates = Array.isArray(historyRing?.dates) ? historyRing.dates : [latestDay];
  const dates = [oct22Date, ...ringDates.filter((d) => d !== oct22Date)];
  const ringOffset = new Map(ringDates.map((d, i) => [i, dates.indexOf(d)]));
  const latestDateIdx = dates.indexOf(latestDay);

  const rows = [];
  for (const p of plugins) {
    const name = String(p.name || '').trim();
    const owner = String(p.owner || '').trim() || 'unknown';
    const key = `${owner.toLowerCase()}/${name.toLowerCase()}`;
    const npm = typeof p.npm === 'string' && p.npm.trim() ? p.npm.trim() : '';
    const npmEnc = !npm ? '' : npm === name ? '=' : npm;
    const cat = String(p.category || 'other').trim() || 'other';
    const stars = typeof p.stars === 'number' && Number.isFinite(p.stars) ? Math.max(0, Math.round(p.stars)) : 0;
    const dlMirror = typeof p.downloadsNpmmirror === 'number' && Number.isFinite(p.downloadsNpmmirror) ? Math.max(0, Math.round(p.downloadsNpmmirror)) : -1;
    const dlRaw = typeof p.downloads === 'number' && Number.isFinite(p.downloads) ? Math.max(0, Math.round(p.downloads)) : -1;
    const version = typeof p.version === 'string' ? p.version.trim() : '';
    const added6 = toYYMMDD(p.added);

    const idxMeta = npm ? indexMetaByNpm.get(npm) : null;
    const compatKey = !npm ? 'gh_only' : (idxMeta?.compat || 'undeclared');
    const compatIdx = COMPAT_INDEX.get(compatKey) ?? COMPAT_INDEX.get('undeclared');
    const engineStr = idxMeta?.engine || '';
    const pubDate6 = msToYYMMDD(idxMeta?.publishMs);

    const repoBase = normalizeRepoBase(p.url, owner, name);
    const isMono = name.includes('#') || (repoCount.get(repoBase) || 0) > 1 ? 1 : 0;
    const canonicalUrl = `https://github.com/${owner}/${name}`;
    const resolvedUrl = safeUrl(p.url) || safeUrl(p.page) || repoBase;
    const urlOverride = resolvedUrl && resolvedUrl.toLowerCase() !== canonicalUrl.toLowerCase() ? resolvedUrl : '';

    // Assemble compact history points: Oct 22 anchor (if present) + distinct ring points (excluding redundant latest)
    const hist = [];
    const oct = oct22ByKey.get(key);
    if (oct && (oct[0] >= 0 || oct[1] >= 0)) {
      hist.push([0, oct[0], -1, oct[1]]);
    }
    const ringPts = Array.isArray(historyRing?.plugins?.[key]) ? historyRing.plugins[key] : [];
    for (const pt of ringPts) {
      const mappedIdx = ringOffset.get(pt[0]);
      if (mappedIdx === undefined || mappedIdx < 0 || mappedIdx === latestDateIdx) continue;
      hist.push([mappedIdx, pt[1], pt[2], pt[3]]);
    }

    rows.push([
      name,
      owner,
      npmEnc,
      catIndex.get(cat) ?? 0,
      stars,
      dlMirror,
      dlRaw,
      compatIdx,
      version,
      added6,
      engineStr,
      pubDate6,
      isMono,
      urlOverride,
      hist.length ? hist : 0,
    ]);
  }

  return {
    schema_version: 1,
    latest_date: latestDay,
    latest_date_idx: latestDateIdx,
    cats,
    compats: COMPAT_BUCKETS,
    dates,
    rows,
  };
}
