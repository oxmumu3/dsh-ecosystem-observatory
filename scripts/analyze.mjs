import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { join } from 'node:path';
import {
  PROJECT_ROOT,
  assertPublicText,
  atomicWriteBuffer,
  atomicWriteJson,
  bucketize,
  clip,
  computeGini,
  computeLorenzCurve,
  computePareto,
  computeQuantiles,
  daysBetween,
  extractShortName,
  formatShanghaiIso,
  getArchiveRoot,
  isIsoDate,
  normalizeRepoBase,
  readJson,
  safeUrl,
} from './lib/utils.mjs';
import { classifyDshEngine } from './lib/semver.mjs';
import { SCENARIOS, classifyScenario } from './lib/scenarios.mjs';
import { analyzePluginRedLines } from './lib/redlines.mjs';
import { buildCoordIndex, classifyCategoryOcean, updateHistoryRing } from './lib/coords.mjs';

const STAR_BUCKETS = [
  { label: '0', min: 0, max: 0 },
  { label: '1-9', min: 1, max: 9 },
  { label: '10-49', min: 10, max: 49 },
  { label: '50-99', min: 50, max: 99 },
  { label: '100-999', min: 100, max: 999 },
  { label: '1000+', min: 1000, max: Infinity },
];

const DOWNLOAD_BUCKETS = [
  { label: '0', min: 0, max: 0 },
  { label: '1-99', min: 1, max: 99 },
  { label: '100-999', min: 100, max: 999 },
  { label: '1,000-9,999', min: 1000, max: 9999 },
  { label: '10,000-49,999', min: 10000, max: 49999 },
  { label: '50,000+', min: 50000, max: Infinity },
];

const MIRROR_BUCKETS = [
  { label: '0', min: 0, max: 0 },
  { label: '1-49', min: 1, max: 49 },
  { label: '50-199', min: 50, max: 199 },
  { label: '200-999', min: 200, max: 999 },
  { label: '1,000-9,999', min: 1000, max: 9999 },
  { label: '10,000+', min: 10000, max: Infinity },
];

async function readGzJson(filePath) {
  const buf = await readFile(filePath);
  return JSON.parse(gunzipSync(buf).toString('utf8'));
}

function tierThresholds(sortedDesc) {
  const n = sortedDesc.length;
  if (!n) return { p50: 0, p25: 0, p10: 0, top3: 0, top1: 0 };
  return {
    p50: sortedDesc[Math.max(0, Math.ceil(n * 0.50) - 1)],
    p25: sortedDesc[Math.max(0, Math.ceil(n * 0.25) - 1)],
    p10: sortedDesc[Math.max(0, Math.ceil(n * 0.10) - 1)],
    top3: sortedDesc[Math.min(2, n - 1)],
    top1: sortedDesc[0],
  };
}

function getMode(values) {
  const counts = new Map();
  for (const v of values) {
    if (!v) continue;
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  let best = null;
  let bestN = 0;
  for (const [k, n] of counts.entries()) {
    if (n > bestN) { best = k; bestN = n; }
  }
  return best;
}

function pickDesc(desc) {
  if (desc && typeof desc === 'object') {
    return {
      zh: clip(desc.zh || desc.en || '', 130),
      en: clip(desc.en || desc.zh || '', 130),
    };
  }
  const s = clip(desc || '', 130);
  return { zh: s, en: s };
}

function compactEntry(p, repoBase) {
  const d = pickDesc(p.description);
  const dl = typeof p.downloads === 'number' && Number.isFinite(p.downloads) ? p.downloads : null;
  const dlM = typeof p.downloadsNpmmirror === 'number' && Number.isFinite(p.downloadsNpmmirror) ? p.downloadsNpmmirror : null;
  const mirrorRatio = dl && dl > 0 && dlM !== null ? Math.round((dlM / dl) * 10000) / 10000 : null;
  return {
    name: String(p.name || ''),
    npm: typeof p.npm === 'string' && p.npm.trim() ? p.npm.trim() : null,
    owner: String(p.owner || ''),
    category: String(p.category || 'other'),
    version: typeof p.version === 'string' ? p.version : null,
    stars: typeof p.stars === 'number' && Number.isFinite(p.stars) ? p.stars : 0,
    downloads: dl,
    downloads_npm: typeof p.downloadsNpm === 'number' ? p.downloadsNpm : null,
    downloads_mirror: dlM,
    mirror_ratio: mirrorRatio,
    added: typeof p.added === 'string' ? p.added.slice(0, 10) : null,
    url: safeUrl(p.url) || safeUrl(p.page) || repoBase,
    page: safeUrl(p.page),
    desc_zh: d.zh,
    desc_en: d.en,
  };
}

function mergeFeedEvents(seedEvents, liveFeed) {
  const merged = {};
  const seedByDate = seedEvents?.by_date || {};
  for (const [date, obj] of Object.entries(seedByDate)) {
    merged[date] = { count: obj.count, items: obj.items };
  }
  if (liveFeed && Array.isArray(liveFeed.items)) {
    const liveByDate = new Map();
    for (const item of liveFeed.items) {
      const date = String(item?.date || '').slice(0, 10);
      if (!isIsoDate(date)) continue;
      const url = safeUrl(item?.url);
      if (!url) continue;
      if (!liveByDate.has(date)) liveByDate.set(date, []);
      liveByDate.get(date).push({
        id: String(item.id || ''),
        title: clip(item.title || '', 120),
        why: clip(item.why || '', 180),
        url,
        tags: Array.isArray(item.tags) ? item.tags.slice(0, 5).map((t) => String(t)) : [],
      });
    }
    for (const [date, list] of liveByDate.entries()) {
      merged[date] = { count: list.length, items: list.slice(0, 4) };
    }
  }
  return merged;
}

function analyzeEngineBuckets(entries) {
  const counts = {
    explicit_03x: 0,
    open_legacy: 0,
    capped_below_03: 0,
    undeclared: 0,
    other_or_unparsed: 0,
  };
  for (const e of entries) counts[e.compat] = (counts[e.compat] || 0) + 1;
  const total = entries.length || 1;
  return {
    total: entries.length,
    ...counts,
    pcts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Math.round((v / total) * 10000) / 100])),
  };
}

function computeRcLiveness(entries, anchorIso, addedByNpm = null) {
  const anchorMs = Date.parse(anchorIso || '');
  if (!Number.isFinite(anchorMs)) return null;
  const anchorDate = String(anchorIso).slice(0, 10);
  const h48Ms = anchorMs + 48 * 3600 * 1000;
  const d7Ms = anchorMs + 7 * 24 * 3600 * 1000;
  let maxPubMs = anchorMs;
  let afterAnchor = 0;
  let within48h = 0;
  let within7d = 0;
  let existingTotal = 0;
  let existingAfterAnchor = 0;
  let existingWithin48h = 0;
  let newAddedAfterAnchor = 0;
  for (const e of entries) {
    const added = addedByNpm ? (addedByNpm.get(e.name) || '') : '';
    const isNew = Boolean(added && added >= anchorDate);
    if (!isNew) existingTotal += 1;
    if (!e.publishMs) continue;
    if (e.publishMs > maxPubMs) maxPubMs = e.publishMs;
    if (e.publishMs >= anchorMs) {
      afterAnchor += 1;
      if (e.publishMs <= h48Ms) within48h += 1;
      if (e.publishMs <= d7Ms) within7d += 1;
      if (isNew) {
        newAddedAfterAnchor += 1;
      } else {
        existingAfterAnchor += 1;
        if (e.publishMs <= h48Ms) existingWithin48h += 1;
      }
    }
  }
  const total = entries.length || 1;
  const exDenom = existingTotal || 1;
  const actualWindowDays = Math.max(0, Math.round(((maxPubMs - anchorMs) / 86400000) * 10) / 10);
  return {
    anchor_at: anchorIso,
    actual_window_days: actualWindowDays,
    total_tracked: entries.length,
    published_within_48h: within48h,
    published_within_48h_pct: Math.round((within48h / total) * 10000) / 100,
    published_within_7d: within7d,
    published_within_7d_pct: Math.round((within7d / total) * 10000) / 100,
    published_since_anchor: afterAnchor,
    published_since_anchor_pct: Math.round((afterAnchor / total) * 10000) / 100,
    existing_total: existingTotal,
    existing_published_within_48h: existingWithin48h,
    existing_published_within_48h_pct: Math.round((existingWithin48h / exDenom) * 10000) / 100,
    existing_published_since_anchor: existingAfterAnchor,
    existing_published_since_anchor_pct: Math.round((existingAfterAnchor / exDenom) * 10000) / 100,
    new_added_since_anchor: newAddedAfterAnchor,
  };
}

function computeDiff(prevPlugins, currPlugins) {
  const keyOf = (p) => `${String(p.owner || '').toLowerCase()}/${String(p.name || '').toLowerCase()}`;
  const prevMap = new Map();
  for (const p of prevPlugins) prevMap.set(keyOf(p), p);
  const currMap = new Map();
  for (const p of currPlugins) currMap.set(keyOf(p), p);

  const added = [];
  const removed = [];
  const surges = [];
  const newRedlines = [];

  for (const [k, p] of currMap.entries()) {
    const prev = prevMap.get(k);
    if (!prev) {
      added.push(compactEntry(p, normalizeRepoBase(p.url, p.owner, p.name)));
      if (analyzePluginRedLines(p).hasReal) {
        newRedlines.push({
          name: String(p.name || ''),
          owner: String(p.owner || ''),
          npm: p.npm || null,
          flags: analyzePluginRedLines(p).realFlags.slice(0, 3),
          url: safeUrl(p.url),
        });
      }
    } else {
      const currDl = typeof p.downloads === 'number' ? p.downloads : null;
      const prevDl = typeof prev.downloads === 'number' ? prev.downloads : null;
      const currM = typeof p.downloadsNpmmirror === 'number' ? p.downloadsNpmmirror : null;
      const prevM = typeof prev.downloadsNpmmirror === 'number' ? prev.downloadsNpmmirror : null;
      if (currDl !== null && prevDl !== null && currDl - prevDl > 0) {
        surges.push({
          ...compactEntry(p, normalizeRepoBase(p.url, p.owner, p.name)),
          delta_downloads_30d: currDl - prevDl,
          delta_mirror_30d: currM !== null && prevM !== null ? currM - prevM : null,
        });
      }
      if (!analyzePluginRedLines(prev).hasReal && analyzePluginRedLines(p).hasReal) {
        newRedlines.push({
          name: String(p.name || ''),
          owner: String(p.owner || ''),
          npm: p.npm || null,
          flags: analyzePluginRedLines(p).realFlags.slice(0, 3),
          url: safeUrl(p.url),
        });
      }
    }
  }

  for (const [k, p] of prevMap.entries()) {
    if (!currMap.has(k)) {
      removed.push({
        name: String(p.name || ''),
        owner: String(p.owner || ''),
        npm: p.npm || null,
        category: String(p.category || 'other'),
        stars: typeof p.stars === 'number' ? p.stars : 0,
      });
    }
  }

  surges.sort((a, b) => (b.delta_mirror_30d ?? -1) - (a.delta_mirror_30d ?? -1) || b.delta_downloads_30d - a.delta_downloads_30d);
  added.sort((a, b) => (b.downloads_mirror || 0) - (a.downloads_mirror || 0) || b.stars - a.stars);

  return {
    has_prev_day: true,
    added_count: added.length,
    removed_count: removed.length,
    new_redline_count: newRedlines.length,
    added_top: added.slice(0, 20),
    removed_top: removed.slice(0, 20),
    surges_top: surges.slice(0, 20),
    new_redlines_top: newRedlines.slice(0, 15),
  };
}

async function main() {
  const archiveRoot = getArchiveRoot();
  const dirs = (await readdir(archiveRoot))
    .filter((d) => isIsoDate(d) && existsSync(join(archiveRoot, d, 'plugins.json.gz')))
    .sort();

  if (!dirs.length) {
    throw new Error(`No archived snapshots found in ${archiveRoot}. Run npm run collect first.`);
  }

  const latestDay = dirs.at(-1);
  const prevDay = dirs.length >= 2 ? dirs.at(-2) : null;
  const latestDir = join(archiveRoot, latestDay);

  const [pluginsRaw, indexRaw, githubRaw, historySeed, cohortIndex] = await Promise.all([
    readGzJson(join(latestDir, 'plugins.json.gz')),
    readGzJson(join(latestDir, 'index.json.gz')),
    readGzJson(join(latestDir, 'github.json.gz')),
    readJson(join(PROJECT_ROOT, 'data/history-seed.json')),
    readJson(join(PROJECT_ROOT, 'data/oct22-cohort-index.json')),
  ]);

  const liveFeed = existsSync(join(latestDir, 'feed.json.gz'))
    ? await readGzJson(join(latestDir, 'feed.json.gz')).catch(() => null)
    : null;

  const plugins = Array.isArray(pluginsRaw?.plugins) ? pluginsRaw.plugins : [];
  const indexPlugins = Array.isArray(indexRaw?.plugins) ? indexRaw.plugins : [];
  const pluginsUpdated = String(pluginsRaw?.updated || latestDay).slice(0, 10);

  // Build repo_base counts and normalized stars
  const repoCount = new Map();
  const repoStars = new Map();
  const ownerCounts = new Map();
  const currentKeySet = new Set();
  const currentNpmVersion = new Map();
  const npmToPlugin = new Map();

  for (const p of plugins) {
    const owner = String(p.owner || '').trim().toLowerCase() || 'unknown';
    const name = String(p.name || '').trim();
    const repoBase = normalizeRepoBase(p.url, owner, name);
    repoCount.set(repoBase, (repoCount.get(repoBase) || 0) + 1);
    if (typeof p.stars === 'number' && Number.isFinite(p.stars)) {
      const prev = repoStars.get(repoBase);
      if (prev === undefined || p.stars > prev) repoStars.set(repoBase, p.stars);
    }
    ownerCounts.set(owner, (ownerCounts.get(owner) || 0) + 1);
    currentKeySet.add(`${owner}/${name}`.toLowerCase());
    if (typeof p.npm === 'string' && p.npm.trim()) {
      const pkg = p.npm.trim();
      currentNpmVersion.set(pkg, typeof p.version === 'string' ? p.version : null);
      if (!npmToPlugin.has(pkg)) npmToPlugin.set(pkg, p);
    }
  }

  // index.json SemVer compatibility metadata (built ahead of primary pass for exemplar compat enrichment)
  const nowMs = Date.now();
  const releases = Array.isArray(githubRaw?.releases) ? githubRaw.releases : [];
  const latestRelTag = releases[0]?.tag_name || 'dsh-v0.3.0-rc.4';
  const rc1Rel = releases.find((r) => /0\.3\.0-rc\.1\b/i.test(r.tag_name));
  const rcWaveStartIso = rc1Rel?.published_at || releases.at(-1)?.published_at || '2026-12-12T12:06:13Z';
  const latestRcIso = releases[0]?.published_at || null;

  const indexEnriched = [];
  const indexMetaByNpm = new Map();
  const shortNameMap = new Map();
  const freshness = { h24: 0, d7: 0, d30: 0, d60: 0, over60: 0, unknown: 0 };
  const topEngineRanges = new Map();

  for (const item of indexPlugins) {
    const pkgName = String(item?.name || '').trim();
    const v0 = Array.isArray(item?.versions) && item.versions[0] ? item.versions[0] : {};
    const engRaw = typeof v0?.engines?.dsh === 'string' && v0.engines.dsh.trim() ? v0.engines.dsh.trim() : '';
    const compat = classifyDshEngine(engRaw, '0.3.0-rc.4', '0.3.0');
    const pubTs = typeof v0?.publishTimestamp === 'number' && Number.isFinite(v0.publishTimestamp)
      ? v0.publishTimestamp * 1000
      : null;

    if (engRaw) topEngineRanges.set(engRaw, (topEngineRanges.get(engRaw) || 0) + 1);

    if (pubTs) {
      const ageDays = (nowMs - pubTs) / 86400000;
      if (ageDays <= 1) freshness.h24 += 1;
      else if (ageDays <= 7) freshness.d7 += 1;
      else if (ageDays <= 30) freshness.d30 += 1;
      else if (ageDays <= 60) freshness.d60 += 1;
      else freshness.over60 += 1;
    } else {
      freshness.unknown += 1;
    }

    const matched = npmToPlugin.get(pkgName);
    const dl = typeof matched?.downloads === 'number' ? matched.downloads : 0;
    const dlM = typeof matched?.downloadsNpmmirror === 'number' ? matched.downloadsNpmmirror : 0;
    const stars = typeof matched?.stars === 'number' ? matched.stars : 0;

    const entry = {
      name: pkgName,
      version: v0?.version || null,
      engine: engRaw || null,
      compat,
      publishMs: pubTs,
      category: item?.metadata?.category || matched?.category || 'other',
      downloads: dl,
      downloads_mirror: dlM,
      stars,
      url: safeUrl(item?.repository?.url) || safeUrl(matched?.url) || safeUrl(item?.homepage),
    };
    indexEnriched.push(entry);
    if (pkgName) indexMetaByNpm.set(pkgName, entry);

    const sn = extractShortName(pkgName);
    if (sn && sn.length >= 3) {
      if (!shortNameMap.has(sn)) shortNameMap.set(sn, []);
      shortNameMap.get(sn).push({
        pkg: pkgName,
        owner: matched?.owner || item?.title?.split('/')[0] || '',
        downloads: dl,
        downloads_mirror: dlM,
        stars,
        version: v0?.version || null,
        url: safeUrl(item?.repository?.url) || safeUrl(matched?.url),
      });
    }
  }

  // Primary pass over plugins.json
  const rawStars = [];
  const standaloneStars = [];
  const dlRawVals = [];
  const dlNpmVals = [];
  const dlMirrorVals = [];
  const dlStarts = [];
  const dlEnds = [];

  const catMap = new Map();
  const scenarioMap = new Map(SCENARIOS.map((s) => [s.id, {
    id: s.id,
    label_zh: s.label_zh,
    label_en: s.label_en,
    count: 0,
    npm_count: 0,
    downloads_sum: 0,
    mirror_sum: 0,
    mirror_vals: [],
    samples: [],
  }]));

  const dailyAddedMap = new Map();
  const dailyAddedNpmMap = new Map();
  const monthlyAddedMap = new Map();
  const ownerAddedDates = new Map();
  const visibilityBuckets = {
    '0-7d': [],
    '8-30d': [],
    '31-60d': [],
    '60d+': [],
  };
  const snapshotAnchorMs = Date.parse(`${latestDay}T00:00:00Z`);
  const capabilityCounts = new Map();
  let entriesWithCapabilities = 0;
  const ownerStats = new Map();
  const standaloneEntriesAll = [];
  const redlineGroupCounts = {
    postinstall: 0,
    cloud_metadata_ssrf: 0,
    cred_plus_network: 0,
    literal_ip_or_plaintext: 0,
  };
  let rawRedlineEntries = 0;
  let denoisedRedlineEntries = 0;
  let excludedSchemaFpTotal = 0;
  let excludedSchemaOnlyEntries = 0;
  const redlineDetails = {
    postinstall: [],
    cloud_metadata_ssrf: [],
    cred_plus_network: [],
    literal_ip_or_plaintext: [],
  };

  let hasNpmCount = 0;
  let githubOnlyCount = 0;
  let monorepoEntries = 0;
  let standaloneEntries = 0;

  const compactAllNpm = [];

  for (const p of plugins) {
    const owner = String(p.owner || '').trim().toLowerCase() || 'unknown';
    const name = String(p.name || '').trim();
    const repoBase = normalizeRepoBase(p.url, owner, name);
    const isMonorepo = name.includes('#') || (repoCount.get(repoBase) || 0) > 1;
    if (isMonorepo) monorepoEntries += 1;
    else standaloneEntries += 1;

    const hasNpm = typeof p.npm === 'string' && p.npm.trim().length > 0;
    if (hasNpm) hasNpmCount += 1;
    else githubOnlyCount += 1;

    if (typeof p.stars === 'number' && Number.isFinite(p.stars)) {
      rawStars.push(p.stars);
      if (!isMonorepo) standaloneStars.push(p.stars);
    }

    const dl = typeof p.downloads === 'number' && Number.isFinite(p.downloads) ? p.downloads : null;
    const dlNpm = typeof p.downloadsNpm === 'number' && Number.isFinite(p.downloadsNpm) ? p.downloadsNpm : null;
    const dlM = typeof p.downloadsNpmmirror === 'number' && Number.isFinite(p.downloadsNpmmirror) ? p.downloadsNpmmirror : null;
    if (dl !== null) dlRawVals.push(dl);
    if (dlNpm !== null) dlNpmVals.push(dlNpm);
    if (dlM !== null) dlMirrorVals.push(dlM);
    if (p.downloadsStart) dlStarts.push(String(p.downloadsStart).slice(0, 10));
    if (p.downloadsEnd) dlEnds.push(String(p.downloadsEnd).slice(0, 10));

    const cat = String(p.category || 'other').trim() || 'other';
    if (!catMap.has(cat)) {
      catMap.set(cat, { category: cat, count: 0, npm_count: 0, dl_sum: 0, mirror_sum: 0, dl_vals: [], mirror_vals: [], star_vals: [], best: null, samples: [] });
    }
    const cObj = catMap.get(cat);
    cObj.count += 1;
    if (hasNpm) cObj.npm_count += 1;
    if (dl !== null) { cObj.dl_sum += dl; cObj.dl_vals.push(dl); }
    if (dlM !== null) { cObj.mirror_sum += dlM; cObj.mirror_vals.push(dlM); }
    const catScoreM = dlM ?? -1;
    const catScoreS = typeof p.stars === 'number' && Number.isFinite(p.stars) ? p.stars : 0;
    cObj.star_vals.push(catScoreS);
    if (hasNpm || catScoreS >= 10) {
      const d = pickDesc(p.description);
      const npmName = hasNpm ? p.npm.trim() : null;
      cObj.samples.push({
        key: `${owner}/${name.toLowerCase()}`,
        raw_name: name,
        name: npmName || name,
        npm: npmName,
        compat: !npmName ? 'gh_only' : (indexMetaByNpm.get(npmName)?.compat || 'undeclared'),
        owner: String(p.owner || ''),
        stars: catScoreS,
        downloads_mirror: catScoreM,
        desc_zh: clip(d.zh, 80),
        desc_en: clip(d.en, 100),
      });
    }
    if (
      !cObj.best ||
      catScoreM > cObj.best.mirror ||
      (catScoreM === cObj.best.mirror && catScoreS > cObj.best.stars)
    ) {
      cObj.best = {
        name: hasNpm ? p.npm.trim() : name,
        url: safeUrl(p.url) || safeUrl(p.page) || repoBase,
        mirror: catScoreM,
        stars: catScoreS,
      };
    }

    if (!ownerStats.has(owner)) {
      ownerStats.set(owner, {
        owner: String(p.owner || owner),
        count: 0,
        npm_count: 0,
        repos: new Set(),
        stars_by_repo: new Map(),
        mirror_sum: 0,
        raw_dl_sum: 0,
        best_plugin: null,
      });
    }
    const oObj = ownerStats.get(owner);
    oObj.count += 1;
    if (hasNpm) oObj.npm_count += 1;
    oObj.repos.add(repoBase);
    if (typeof p.stars === 'number' && Number.isFinite(p.stars)) {
      const prevRepoStar = oObj.stars_by_repo.get(repoBase);
      if (prevRepoStar === undefined || p.stars > prevRepoStar) oObj.stars_by_repo.set(repoBase, p.stars);
    }
    if (dlM !== null) oObj.mirror_sum += dlM;
    if (dl !== null) oObj.raw_dl_sum += dl;
    if (
      !oObj.best_plugin ||
      catScoreM > oObj.best_plugin.mirror ||
      (catScoreM === oObj.best_plugin.mirror && catScoreS > oObj.best_plugin.stars)
    ) {
      oObj.best_plugin = {
        name: hasNpm ? p.npm.trim() : name,
        mirror: catScoreM,
        stars: catScoreS,
      };
    }

    const scId = classifyScenario(p);
    const scObj = scenarioMap.get(scId);
    scObj.count += 1;
    if (hasNpm) scObj.npm_count += 1;
    if (dl !== null) scObj.downloads_sum += dl;
    if (dlM !== null) { scObj.mirror_sum += dlM; scObj.mirror_vals.push(dlM); }
    if (hasNpm || (p.stars || 0) >= 20) {
      scObj.samples.push({
        name,
        npm: hasNpm ? p.npm.trim() : null,
        owner: String(p.owner || ''),
        stars: p.stars || 0,
        downloads: dl,
        downloads_mirror: dlM,
        url: safeUrl(p.url) || repoBase,
      });
    }

    const added = typeof p.added === 'string' ? p.added.slice(0, 10) : '';
    if (isIsoDate(added)) {
      dailyAddedMap.set(added, (dailyAddedMap.get(added) || 0) + 1);
      if (hasNpm) dailyAddedNpmMap.set(added, (dailyAddedNpmMap.get(added) || 0) + 1);
      if (!ownerAddedDates.has(owner)) ownerAddedDates.set(owner, []);
      ownerAddedDates.get(owner).push(added);
      const month = added.slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(month)) {
        if (!monthlyAddedMap.has(month)) monthlyAddedMap.set(month, { month, total: 0, has_npm: 0, github_only: 0 });
        const mObj = monthlyAddedMap.get(month);
        mObj.total += 1;
        if (hasNpm) mObj.has_npm += 1;
        else mObj.github_only += 1;
      }
      if (dlM !== null) {
        const ageDays = (snapshotAnchorMs - Date.parse(`${added}T00:00:00Z`)) / 86400000;
        const vb = ageDays <= 7 ? '0-7d' : ageDays <= 30 ? '8-30d' : ageDays <= 60 ? '31-60d' : '60d+';
        visibilityBuckets[vb].push(dlM);
      }
    }

    if (Array.isArray(p.capabilities) && p.capabilities.length > 0) {
      entriesWithCapabilities += 1;
      const seenCaps = new Set();
      for (const rawCap of p.capabilities) {
        const cap = String(rawCap || '').trim();
        if (!cap || seenCaps.has(cap)) continue;
        seenCaps.add(cap);
        capabilityCounts.set(cap, (capabilityCounts.get(cap) || 0) + 1);
      }
    }

    const rl = analyzePluginRedLines(p);
    if (rl.hasRaw) rawRedlineEntries += 1;
    excludedSchemaFpTotal += rl.falsePositiveCount;
    if (rl.hasRaw && !rl.hasReal) excludedSchemaOnlyEntries += 1;
    if (rl.hasReal) {
      denoisedRedlineEntries += 1;
      for (const g of rl.groups) {
        redlineGroupCounts[g] += 1;
        redlineDetails[g].push({
          name,
          npm: hasNpm ? p.npm.trim() : null,
          owner: String(p.owner || ''),
          category: cat,
          stars: p.stars || 0,
          downloads: dl || 0,
          downloads_mirror: dlM || 0,
          flags: rl.realFlags.slice(0, 3),
          url: safeUrl(p.url) || repoBase,
        });
      }
    }

    if (hasNpm) {
      compactAllNpm.push(compactEntry(p, repoBase));
    }
    if (!isMonorepo) {
      standaloneEntriesAll.push(compactEntry(p, repoBase));
    }
  }

  const totalPlugins = plugins.length || 1;
  const totalDlSum = dlRawVals.reduce((a, b) => a + b, 0) || 1;
  const totalMirrorSum = dlMirrorVals.reduce((a, b) => a + b, 0) || 1;
  const totalMirrorTracked = dlMirrorVals.length || 1;

  const categories = [...catMap.values()]
    .map((c) => {
      const supplyPct = (c.count / totalPlugins) * 100;
      const dlSharePct = (c.dl_sum / totalDlSum) * 100;
      const mirrorSharePct = (c.mirror_sum / totalMirrorSum) * 100;
      const sortedM = [...c.mirror_vals].sort((a, b) => b - a);
      const sortedS = [...c.star_vals].sort((a, b) => b - a);
      const active500Count = c.mirror_vals.filter((v) => v >= 500).length;
      const active500Pct = c.mirror_vals.length ? Math.round((active500Count / c.mirror_vals.length) * 1000) / 10 : 0;
      const top1M = sortedM[0] || 0;
      const top3M = (sortedM[0] || 0) + (sortedM[1] || 0) + (sortedM[2] || 0);
      const top1SharePct = c.mirror_sum > 0 ? Math.round((top1M / c.mirror_sum) * 1000) / 10 : 0;
      const top3SharePct = c.mirror_sum > 0 ? Math.round((top3M / c.mirror_sum) * 1000) / 10 : 0;
      const exTop3Sum = Math.max(0, c.mirror_sum - top3M);
      const exTop3Total = Math.max(1, totalMirrorSum - top3M);
      const exTop3Count = sortedM.length - 3;
      const exTop3Ratio = exTop3Count > 0 && totalMirrorTracked > 3
        ? Math.round(((exTop3Sum / exTop3Total) / (exTop3Count / (totalMirrorTracked - 3))) * 100) / 100
        : null;
      const ratioMirror = supplyPct > 0 ? Math.round((mirrorSharePct / supplyPct) * 100) / 100 : 0;
      const oceanTier = classifyCategoryOcean({
        count: c.count,
        ratio_mirror: ratioMirror,
        ratio_mirror_ex_top3: exTop3Ratio,
      });
      const topExemplars = [...c.samples]
        .sort((a, b) => b.downloads_mirror - a.downloads_mirror || b.stars - a.stars)
        .slice(0, 4);
      return {
        category: c.category,
        count: c.count,
        supply_pct: Math.round(supplyPct * 100) / 100,
        npm_count: c.npm_count,
        downloads_sum: Math.round(c.dl_sum),
        downloads_share_pct: Math.round(dlSharePct * 100) / 100,
        ratio_raw: supplyPct > 0 ? Math.round((dlSharePct / supplyPct) * 100) / 100 : 0,
        mirror_sum: Math.round(c.mirror_sum),
        mirror_share_pct: Math.round(mirrorSharePct * 100) / 100,
        ratio_mirror: ratioMirror,
        ratio_mirror_ex_top3: exTop3Ratio,
        ocean_tier: oceanTier,
        active_500_count: active500Count,
        active_500_pct: active500Pct,
        mirror_thresholds: tierThresholds(sortedM),
        star_thresholds: tierThresholds(sortedS),
        top_exemplars: topExemplars,
        top1_mirror_share_pct: top1SharePct,
        top3_mirror_share_pct: top3SharePct,
        median_downloads: computeQuantiles(c.dl_vals).median,
        median_mirror: computeQuantiles(c.mirror_vals).median,
        top_plugin: c.best?.name || null,
        top_plugin_url: c.best?.url || null,
      };
    })
    .sort((a, b) => b.count - a.count);

  const scenarios = SCENARIOS.map((def) => {
    const s = scenarioMap.get(def.id);
    const supplyPct = (s.count / totalPlugins) * 100;
    const mirrorSharePct = (s.mirror_sum / totalMirrorSum) * 100;
    const dlSharePct = (s.downloads_sum / totalDlSum) * 100;
    const topSamples = s.samples
      .sort((a, b) => (b.downloads_mirror || 0) - (a.downloads_mirror || 0) || b.stars - a.stars)
      .slice(0, 4);
    return {
      id: s.id,
      label_zh: s.label_zh,
      label_en: s.label_en,
      count: s.count,
      supply_pct: Math.round(supplyPct * 100) / 100,
      npm_count: s.npm_count,
      downloads_sum: Math.round(s.downloads_sum),
      downloads_share_pct: Math.round(dlSharePct * 100) / 100,
      mirror_sum: Math.round(s.mirror_sum),
      mirror_share_pct: Math.round(mirrorSharePct * 100) / 100,
      ratio_mirror: supplyPct > 0 ? Math.round((mirrorSharePct / supplyPct) * 100) / 100 : 0,
      median_mirror: computeQuantiles(s.mirror_vals).median,
      top_plugins: topSamples,
    };
  });

  // Unique repo stars + Top 5 external mega-repos share
  const uniqueStarVals = [...repoStars.values()];
  const sortedRepoStars = [...repoStars.entries()].sort((a, b) => b[1] - a[1]);
  const totalUniqueStarSum = uniqueStarVals.reduce((a, b) => a + b, 0) || 1;
  const top5StarRepos = sortedRepoStars.slice(0, 5).map(([u, st]) => ({
    repo: u.replace(/^https?:\/\/github\.com\//i, ''),
    stars: st,
  }));
  const top5StarSharePct = Math.round((top5StarRepos.reduce((a, b) => a + b.stars, 0) / totalUniqueStarSum) * 1000) / 10;

  // Visibility & Effective Plugins (>=500 npmmirror 30d downloads)
  const VIS_THRESHOLD = 500;
  const effectivePluginsCount = dlMirrorVals.filter((v) => v >= VIS_THRESHOLD).length;
  const effectivePluginsPct = Math.round((effectivePluginsCount / totalMirrorTracked) * 1000) / 10;
  const visCohortDefs = [
    ['0-7d', '新上架 0–7 天', '0–7d old'],
    ['8-30d', '上架 8–30 天', '8–30d old'],
    ['31-60d', '上架 31–60 天', '31–60d old'],
    ['60d+', '上架满 60 天+', '60d+ old'],
  ];
  const visibilitySummary = {
    threshold: VIS_THRESHOLD,
    tracked_npm: dlMirrorVals.length,
    effective_plugins_count: effectivePluginsCount,
    effective_plugins_pct: effectivePluginsPct,
    cohorts: visCohortDefs.map(([id, label_zh, label_en]) => {
      const arr = visibilityBuckets[id];
      const over = arr.filter((v) => v >= VIS_THRESHOLD).length;
      return {
        id,
        label_zh,
        label_en,
        total: arr.length,
        median_mirror: computeQuantiles(arr).median,
        over_threshold: over,
        over_threshold_pct: arr.length ? Math.round((over / arr.length) * 1000) / 10 : 0,
      };
    }),
  };

  // Creator tenure cohorts (controlling for right-censoring of recent entrants)
  let new30Owners = 0;
  let mature60Owners = 0;
  let mature60SingleOwners = 0;
  let augOwners = 0;
  let augReturnedOwners = 0;
  for (const [ow, dates] of ownerAddedDates.entries()) {
    const sortedDates = [...dates].sort();
    const first = sortedDates[0];
    const last = sortedDates[sortedDates.length - 1];
    const ageDays = (snapshotAnchorMs - Date.parse(`${first}T00:00:00Z`)) / 86400000;
    const cnt = ownerCounts.get(ow) || 1;
    if (ageDays <= 30) new30Owners += 1;
    if (ageDays >= 60) {
      mature60Owners += 1;
      if (cnt === 1) mature60SingleOwners += 1;
    }
    if (first.startsWith('2026-08')) {
      augOwners += 1;
      if (cnt >= 2 && daysBetween(first, last) >= 7) augReturnedOwners += 1;
    }
  }
  const tenureCohorts = {
    new_30d_owners: new30Owners,
    new_30d_pct: Math.round((new30Owners / (ownerCounts.size || 1)) * 1000) / 10,
    mature_60d_owners: mature60Owners,
    mature_60d_single_pct: mature60Owners ? Math.round((mature60SingleOwners / mature60Owners) * 1000) / 10 : 0,
    aug_cohort_owners: augOwners,
    aug_return_after_7d_owners: augReturnedOwners,
    aug_return_after_7d_pct: augOwners ? Math.round((augReturnedOwners / augOwners) * 1000) / 10 : 0,
  };

  // Creator tiers + prolific list
  const ownerList = [...ownerCounts.entries()].sort((a, b) => b[1] - a[1]);
  const creatorTiers = [
    { tier: '1_plugin_only', min: 1, max: 1 },
    { tier: '2-4_plugins', min: 2, max: 4 },
    { tier: '5-19_plugins', min: 5, max: 19 },
    { tier: '20+_plugins', min: 20, max: Infinity },
  ].map((t) => {
    const matched = ownerList.filter(([, c]) => c >= t.min && c <= t.max);
    const supplied = matched.reduce((acc, [, c]) => acc + c, 0);
    return {
      tier: t.tier,
      authors: matched.length,
      authors_pct: Math.round((matched.length / (ownerList.length || 1)) * 10000) / 100,
      plugins_supplied: supplied,
      plugins_pct: Math.round((supplied / totalPlugins) * 10000) / 100,
    };
  });

  // 2-Month Cohort Retention (Oct 22 -> latest)
  const cohortOwners = cohortIndex?.owners || {};
  const oct22OwnersTotal = Object.keys(cohortOwners).length;
  let oct22PluginsTotal = 0;
  let oct22PluginsSurvived = 0;
  let stillPresentOwners = 0;
  let shippedNewOwners = 0;
  let bumpedVersionOwners = 0;
  let activeRetainedOwners = 0;

  for (const [owner, list] of Object.entries(cohortOwners)) {
    oct22PluginsTotal += list.length;
    const currCount = ownerCounts.get(owner) || 0;
    const anySurvived = list.some(([key]) => currentKeySet.has(key));
    for (const [key] of list) {
      if (currentKeySet.has(key)) oct22PluginsSurvived += 1;
    }
    if (currCount > 0 || anySurvived) stillPresentOwners += 1;
    const shippedNew = currCount > list.length;
    let bumped = false;
    for (const [, npm, oldVer] of list) {
      if (npm && oldVer) {
        const curVer = currentNpmVersion.get(npm);
        if (curVer && curVer !== oldVer) {
          bumped = true;
          break;
        }
      }
    }
    if (shippedNew) shippedNewOwners += 1;
    if (bumped) bumpedVersionOwners += 1;
    if (shippedNew || bumped) activeRetainedOwners += 1;
  }

  const cohortRetention = {
    baseline_date: cohortIndex?.date || '2026-10-22',
    current_date: pluginsUpdated,
    oct22_owners_total: oct22OwnersTotal,
    still_present_owners: stillPresentOwners,
    still_present_pct: Math.round((stillPresentOwners / (oct22OwnersTotal || 1)) * 10000) / 100,
    shipped_new_plugin_owners: shippedNewOwners,
    shipped_new_plugin_pct: Math.round((shippedNewOwners / (oct22OwnersTotal || 1)) * 10000) / 100,
    bumped_version_owners: bumpedVersionOwners,
    bumped_version_pct: Math.round((bumpedVersionOwners / (oct22OwnersTotal || 1)) * 10000) / 100,
    active_retained_owners: activeRetainedOwners,
    active_retained_pct: Math.round((activeRetainedOwners / (oct22OwnersTotal || 1)) * 10000) / 100,
    oct22_plugins_total: oct22PluginsTotal,
    oct22_plugins_survived: oct22PluginsSurvived,
    plugin_survival_pct: Math.round((oct22PluginsSurvived / (oct22PluginsTotal || 1)) * 10000) / 100,
  };

  // index.json freshness, RC follow-up liveness & short-name collisions (indexMetaByNpm built above)
  const top200Mirror = [...indexEnriched].sort((a, b) => b.downloads_mirror - a.downloads_mirror).slice(0, 200);
  const top200Raw = [...indexEnriched].sort((a, b) => b.downloads - a.downloads).slice(0, 200);
  const addedByNpm = new Map();
  for (const p of plugins) {
    if (typeof p.npm === 'string' && p.npm.trim() && typeof p.added === 'string') {
      addedByNpm.set(p.npm.trim(), p.added.slice(0, 10));
    }
  }

  const compatSummary = {
    target_rc: latestRelTag,
    all_installable: analyzeEngineBuckets(indexEnriched),
    top_200_mirror: analyzeEngineBuckets(top200Mirror),
    top_200_raw: analyzeEngineBuckets(top200Raw),
    freshness,
    rc_wave_liveness_all: computeRcLiveness(indexEnriched, rcWaveStartIso, addedByNpm),
    rc_wave_liveness_top200_mirror: computeRcLiveness(top200Mirror, rcWaveStartIso, addedByNpm),
    latest_rc_published_at: latestRcIso,
    top_engine_declarations: [...topEngineRanges.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
  };

  // Short-name collisions (neutral multi-scope alert)
  const shortNameCollisions = [];
  for (const [shortName, pkgs] of shortNameMap.entries()) {
    const uniqueNames = new Set(pkgs.map((x) => x.pkg));
    if (uniqueNames.size >= 2) {
      const combinedDl = pkgs.reduce((a, b) => a + b.downloads, 0);
      const combinedMirror = pkgs.reduce((a, b) => a + b.downloads_mirror, 0);
      shortNameCollisions.push({
        short_name: shortName,
        package_count: uniqueNames.size,
        combined_downloads: combinedDl,
        combined_mirror: combinedMirror,
        packages: pkgs.sort((a, b) => b.downloads_mirror - a.downloads_mirror),
      });
    }
  }
  shortNameCollisions.sort((a, b) => b.combined_mirror - a.combined_mirror || b.combined_downloads - a.combined_downloads);

  // Discovery lists
  const underwaterGems = compactAllNpm
    .filter((p) => p.stars < 100 && (p.downloads_mirror || 0) >= 1500 && (p.mirror_ratio || 0) >= 0.15)
    .sort((a, b) => (b.downloads_mirror || 0) - (a.downloads_mirror || 0))
    .slice(0, 40)
    .map((p) => ({
      ...p,
      in_anomaly_cluster:
        (p.downloads_mirror || 0) >= 4500 &&
        (p.downloads_mirror || 0) <= 6000 &&
        p.stars < 5 &&
        (p.mirror_ratio || 0) >= 0.55,
    }));
  const underwaterGemsClusterCount = underwaterGems.filter((p) => p.in_anomaly_cluster).length;
  const underwaterGemsZeroStarCount = underwaterGems.filter((p) => p.stars === 0).length;

  const channelSkewWatch = compactAllNpm
    .filter((p) => (p.downloads || 0) >= 30000 && p.mirror_ratio !== null && p.mirror_ratio < 0.04 && p.stars < 100)
    .sort((a, b) => (b.downloads || 0) - (a.downloads || 0))
    .slice(0, 30);

  const topByMirror = [...compactAllNpm]
    .sort((a, b) => (b.downloads_mirror || 0) - (a.downloads_mirror || 0))
    .slice(0, 40);

  const topByRaw = [...compactAllNpm]
    .sort((a, b) => (b.downloads || 0) - (a.downloads || 0))
    .slice(0, 40);

  const topStandaloneByStars = [...standaloneEntriesAll]
    .sort((a, b) => b.stars - a.stars || (b.downloads_mirror || 0) - (a.downloads_mirror || 0))
    .slice(0, 40);

  const capabilitiesSpectrum = {
    entries_with_capabilities: entriesWithCapabilities,
    scanned_pct: Math.round((entriesWithCapabilities / totalPlugins) * 10000) / 100,
    items: [...capabilityCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([capability, count]) => ({
        capability,
        count,
        pct_of_total: Math.round((count / totalPlugins) * 10000) / 100,
        pct_of_scanned: Math.round((count / (entriesWithCapabilities || 1)) * 10000) / 100,
      })),
  };

  const topProlificEnriched = ownerList.slice(0, 15).map(([ownerKey]) => {
    const o = ownerStats.get(ownerKey);
    let starsSum = 0;
    for (const sVal of o.stars_by_repo.values()) starsSum += sVal;
    return {
      owner: o.owner,
      count: o.count,
      unique_repos: o.repos.size,
      npm_count: o.npm_count,
      stars_sum: Math.round(starsSum),
      mirror_sum: Math.round(o.mirror_sum),
      raw_dl_sum: Math.round(o.raw_dl_sum),
      top_plugin: o.best_plugin?.name || null,
    };
  });

  // Sort redline detail tables cleanly by mirror downloads desc
  for (const k of Object.keys(redlineDetails)) {
    redlineDetails[k].sort((a, b) => b.downloads_mirror - a.downloads_mirror || b.downloads - a.downloads);
    redlineDetails[k] = redlineDetails[k].slice(0, 20);
  }

  // Daily snapshot file (lightweight)
  const dailySnapshot = {
    schema_version: 1,
    date: latestDay,
    generated_at: formatShanghaiIso(),
    plugins_updated: pluginsUpdated,
    github_topic_raw: githubRaw?.topic_dsh_plugin_total || 0,
    host_stars: githubRaw?.repo?.stargazers_count || 0,
    host_forks: githubRaw?.repo?.forks_count || 0,
    host_release_tag: latestRelTag,
    community_total: plugins.length,
    has_npm_count: hasNpmCount,
    github_only_count: githubOnlyCount,
    market_index_count: indexPlugins.length,
    unique_github_repos: repoCount.size,
    monorepo_entries: monorepoEntries,
    unique_owners: ownerCounts.size,
    downloads_window: {
      start: getMode(dlStarts),
      end: getMode(dlEnds),
    },
    downloads_raw_sum: Math.round(totalDlSum),
    downloads_mirror_sum: Math.round(totalMirrorSum),
    compat_explicit_03x: compatSummary.all_installable.explicit_03x,
    compat_capped_below_03: compatSummary.all_installable.capped_below_03,
    compat_undeclared: compatSummary.all_installable.undeclared,
    redlines_denoised_entries: denoisedRedlineEntries,
    redlines_raw_entries: rawRedlineEntries,
    category_histogram: Object.fromEntries(categories.map((c) => [c.category, c.count])),
  };

  await atomicWriteJson(join(PROJECT_ROOT, `data/daily/${latestDay}.json`), dailySnapshot, { checkPublic: true });

  // Merge honest timeline from seed + all data/daily/*.json (NEVER interpolate missing days)
  const dailyDir = join(PROJECT_ROOT, 'data/daily');
  const dailyFiles = (await readdir(dailyDir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const timelineMap = new Map();

  // Historical anchor: Oct 22 (community indexed only; no market_index_count from index.json)
  const oct22 = historySeed?.oct22_plugins_anchor;
  if (oct22?.date) {
    timelineMap.set(oct22.date, {
      date: oct22.date,
      market_index_count: oct22.has_npm_count,
      community_total: oct22.total_plugins,
      github_topic_raw: null,
      host_stars: null,
      host_release_tag: null,
      added_count: null,
      removed_count: null,
      source: 'oct22_plugins_anchor',
      is_npm_proxy: true,
    });
  }

  for (const row of historySeed?.market_index_history || []) {
    if (!row?.date) continue;
    timelineMap.set(row.date, {
      date: row.date,
      market_index_count: row.market_index_count,
      community_total: null,
      github_topic_raw: row.github_topic_raw,
      host_stars: row.host_stars,
      host_release_tag: row.host_release_tag,
      added_count: row.added_count,
      removed_count: row.removed_count,
      source: 'market_index_snapshot',
      is_npm_proxy: false,
    });
  }

  for (const file of dailyFiles) {
    const snap = await readJson(join(dailyDir, file));
    timelineMap.set(snap.date, {
      date: snap.date,
      market_index_count: snap.market_index_count,
      community_total: snap.community_total,
      github_topic_raw: snap.github_topic_raw,
      host_stars: snap.host_stars,
      host_release_tag: snap.host_release_tag,
      added_count: null,
      removed_count: null,
      source: 'observatory_daily',
      is_npm_proxy: false,
    });
  }

  const timelinePoints = [...timelineMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const timelineGaps = [];
  for (let i = 0; i < timelinePoints.length - 1; i += 1) {
    const gapDays = daysBetween(timelinePoints[i].date, timelinePoints[i + 1].date);
    if (gapDays > 1) {
      timelineGaps.push({
        from: timelinePoints[i].date,
        to: timelinePoints[i + 1].date,
        missing_days: gapDays - 1,
      });
    }
  }

  // Unbroken daily added bar series (last 60 days from plugins.json `added` field)
  const sortedAddedDates = [...dailyAddedMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const dailyAddedSeries = sortedAddedDates
    .slice(-60)
    .map(([date, count]) => ({ date, count }));

  // Continuous cumulative series reconstructed from `added` (excludes ~3% delisted entries)
  let cumTotal = 0;
  let cumNpm = 0;
  const cumulativeAddedSeries = sortedAddedDates.map(([date, count]) => {
    cumTotal += count;
    cumNpm += dailyAddedNpmMap.get(date) || 0;
    return { date, total: cumTotal, has_npm: cumNpm };
  });

  // Monthly creation wave (all valid YYYY-MM from plugins.json `added`)
  const monthlyAddedSeries = [...monthlyAddedMap.values()].sort((a, b) => a.month.localeCompare(b.month));

  // Combined timeline events (releases + feed items)
  const feedByDate = mergeFeedEvents(historySeed?.feed_events, liveFeed);
  const eventsByDate = {};
  for (const [date, obj] of Object.entries(feedByDate)) {
    eventsByDate[date] = { feed_count: obj.count, feed_items: obj.items, releases: [] };
  }
  for (const rel of releases) {
    const d = String(rel.published_at || '').slice(0, 10);
    if (!isIsoDate(d)) continue;
    if (!eventsByDate[d]) eventsByDate[d] = { feed_count: 0, feed_items: [], releases: [] };
    eventsByDate[d].releases.push({
      tag: rel.tag_name,
      published_at: rel.published_at,
      url: rel.url,
    });
  }

  // Daily diff against previous archive if available
  let dailyDiff = {
    has_prev_day: false,
    prev_date: null,
    baseline_note_zh: '首日观测基线已建立；从第 2 天起自动计算跨日新增、移除、热度增速飙升与新增风险标记。',
    baseline_note_en: 'Day-1 baseline captured. Cross-day adds, removals, velocity surges, and new flags activate automatically on Day 2.',
  };
  if (prevDay && existsSync(join(archiveRoot, prevDay, 'plugins.json.gz'))) {
    const prevRaw = await readGzJson(join(archiveRoot, prevDay, 'plugins.json.gz'));
    dailyDiff = {
      prev_date: prevDay,
      ...computeDiff(Array.isArray(prevRaw?.plugins) ? prevRaw.plugins : [], plugins),
    };
  }

  const latestPayload = {
    schema_version: 1,
    meta: {
      name: 'DSH Ecosystem Observatory',
      name_zh: 'DSH 插件生态日常观测台',
      snapshot_date: latestDay,
      generated_at: formatShanghaiIso(),
      plugins_updated: pluginsUpdated,
      downloads_window: {
        start: getMode(dlStarts),
        end: getMode(dlEnds),
        days: 30,
      },
      data_sources: [
        { label: 'awesome-dsh-plugin.com', url: 'https://awesome-dsh-plugin.com/' },
        { label: 'npm Registry / dsh-plugin-catalog', url: 'https://www.npmjs.com/package/dsh-plugin-catalog' },
        { label: 'deepseek-ai/deepseek-harness', url: 'https://github.com/deepseek-ai/deepseek-harness' },
        { label: 'oxmumu3/dsh-ecosystem-feed', url: 'https://github.com/oxmumu3/dsh-ecosystem-feed' },
      ],
      disclaimer_zh: '独立第三方社区观测台 · 非 DeepSeek 官方 · 下载为 30 天滚动窗（含 npmmirror 低底噪对照）· Monorepo 已按独立 GitHub 仓去重 · 空窗期诚实虚线标注无插值',
      disclaimer_en: 'Independent community observatory · Not affiliated with DeepSeek · 30d rolling downloads (npmmirror low-noise proxy) · Monorepos deduped · Gaps dashed, zero interpolation',
    },
    funnel: {
      github_topic_raw: githubRaw?.topic_dsh_plugin_total || 0,
      community_total: plugins.length,
      has_npm_count: hasNpmCount,
      has_npm_pct: Math.round((hasNpmCount / totalPlugins) * 10000) / 100,
      github_only_count: githubOnlyCount,
      github_only_pct: Math.round((githubOnlyCount / totalPlugins) * 10000) / 100,
      market_index_count: indexPlugins.length,
      monorepo_entries: monorepoEntries,
      monorepo_pct: Math.round((monorepoEntries / totalPlugins) * 10000) / 100,
      standalone_entries: standaloneEntries,
      unique_github_repos: repoCount.size,
      host: {
        repo: githubRaw?.repo?.full_name || 'deepseek-ai/deepseek-harness',
        stars: githubRaw?.repo?.stargazers_count || 0,
        forks: githubRaw?.repo?.forks_count || 0,
        pushed_at: githubRaw?.repo?.pushed_at || null,
        latest_release: latestRelTag,
        releases: releases.slice(0, 8),
      },
    },
    stars: {
      unique_repos: {
        quantiles: computeQuantiles(uniqueStarVals),
        buckets: bucketize(uniqueStarVals, STAR_BUCKETS),
        pareto: computePareto(uniqueStarVals),
        gini: computeGini(uniqueStarVals),
        lorenz: computeLorenzCurve(uniqueStarVals, 50),
      },
      standalone_entries: {
        quantiles: computeQuantiles(standaloneStars),
        buckets: bucketize(standaloneStars, STAR_BUCKETS),
        pareto: computePareto(standaloneStars),
        gini: computeGini(standaloneStars),
        lorenz: computeLorenzCurve(standaloneStars, 50),
      },
      raw_entries: {
        quantiles: computeQuantiles(rawStars),
        buckets: bucketize(rawStars, STAR_BUCKETS),
        pareto: computePareto(rawStars),
        gini: computeGini(rawStars),
        lorenz: computeLorenzCurve(rawStars, 50),
      },
      oct22_unique_repos: oct22 ? oct22.stars_unique_repos : null,
      top5_external_repos: {
        share_pct: top5StarSharePct,
        repos: top5StarRepos,
      },
    },
    visibility: visibilitySummary,
    downloads: {
      raw_total: {
        tracked_count: dlRawVals.length,
        quantiles: computeQuantiles(dlRawVals),
        buckets: bucketize(dlRawVals, DOWNLOAD_BUCKETS),
        pareto: computePareto(dlRawVals),
        gini: computeGini(dlRawVals),
        lorenz: computeLorenzCurve(dlRawVals, 50),
      },
      npm_direct: {
        tracked_count: dlNpmVals.length,
        quantiles: computeQuantiles(dlNpmVals),
      },
      npmmirror: {
        tracked_count: dlMirrorVals.length,
        quantiles: computeQuantiles(dlMirrorVals),
        buckets: bucketize(dlMirrorVals, MIRROR_BUCKETS),
        pareto: computePareto(dlMirrorVals),
        gini: computeGini(dlMirrorVals),
        lorenz: computeLorenzCurve(dlMirrorVals, 50),
      },
      oct22_raw: oct22 ? oct22.downloads_npm : null,
    },
    categories,
    scenarios,
    blue_ocean_guide: {
      blue_categories: categories
        .filter((c) => c.ocean_tier === 'blue_gap')
        .sort((a, b) =>
          ((b.ratio_mirror_ex_top3 ?? 0) * 0.65 + Math.min(3, b.ratio_mirror) * 0.35) -
          ((a.ratio_mirror_ex_top3 ?? 0) * 0.65 + Math.min(3, a.ratio_mirror) * 0.35),
        )
        .slice(0, 5)
        .map(({ category, count, supply_pct, ratio_mirror, ratio_mirror_ex_top3, top1_mirror_share_pct, active_500_pct, median_mirror }) => ({
          category,
          count,
          supply_pct,
          ratio_mirror,
          ratio_mirror_ex_top3,
          top1_mirror_share_pct,
          active_500_pct,
          median_mirror,
        })),
      crowded_categories: categories
        .filter((c) => c.ocean_tier === 'red_crowded')
        .sort((a, b) => b.count - a.count)
        .slice(0, 4)
        .map(({ category, count, supply_pct, ratio_mirror, ratio_mirror_ex_top3 }) => ({
          category,
          count,
          supply_pct,
          ratio_mirror,
          ratio_mirror_ex_top3,
        })),
      underserved_scenarios: scenarios
        .filter((s) => s.id !== 'dev_infra' && s.id !== 'unclassified')
        .sort((a, b) => a.supply_pct - b.supply_pct)
        .slice(0, 5)
        .map(({ id, label_zh, label_en, count, supply_pct, ratio_mirror }) => ({
          id,
          label_zh,
          label_en,
          count,
          supply_pct,
          ratio_mirror,
        })),
    },
    creators: {
      unique_owners: ownerCounts.size,
      tiers: creatorTiers,
      oct22_tiers: oct22 ? oct22.creator_tiers : null,
      oct22_unique_owners: oct22 ? oct22.unique_owners : null,
      top_prolific: topProlificEnriched,
      cohort_retention: cohortRetention,
      tenure_cohorts: tenureCohorts,
    },
    compatibility: compatSummary,
    capabilities_spectrum: capabilitiesSpectrum,
    security: {
      raw_flagged_entries: rawRedlineEntries,
      denoised_flagged_entries: denoisedRedlineEntries,
      denoised_flagged_pct: Math.round((denoisedRedlineEntries / totalPlugins) * 10000) / 100,
      excluded_schema_only_entries: excludedSchemaOnlyEntries,
      excluded_schema_flag_instances: excludedSchemaFpTotal,
      groups: redlineGroupCounts,
      details: redlineDetails,
    },
    radar: {
      underwater_gems: underwaterGems,
      underwater_gems_cluster_count: underwaterGemsClusterCount,
      underwater_gems_zero_star_count: underwaterGemsZeroStarCount,
      channel_skew_watch: channelSkewWatch,
      top_by_mirror: topByMirror,
      top_by_raw: topByRaw,
      top_standalone_by_stars: topStandaloneByStars,
      short_name_collisions_total: shortNameCollisions.length,
      short_name_collisions: shortNameCollisions.slice(0, 30),
    },
    timeline: {
      points: timelinePoints,
      gaps: timelineGaps,
      cumulative_added: cumulativeAddedSeries,
      daily_added_60d: dailyAddedSeries,
      monthly_added: monthlyAddedSeries,
      events_by_date: eventsByDate,
    },
    daily_diff: dailyDiff,
    oct22_delta: oct22 ? {
      days_elapsed: daysBetween(oct22.date, pluginsUpdated),
      total_plugins_from: oct22.total_plugins,
      total_plugins_to: plugins.length,
      total_plugins_growth_pct: Math.round(((plugins.length - oct22.total_plugins) / oct22.total_plugins) * 10000) / 100,
      has_npm_from: oct22.has_npm_count,
      has_npm_to: hasNpmCount,
      unique_owners_from: oct22.unique_owners,
      unique_owners_to: ownerCounts.size,
      raw_dl_from: oct22.downloads_npm.quantiles.sum,
      raw_dl_to: Math.round(totalDlSum),
    } : null,
  };

  await atomicWriteJson(join(PROJECT_ROOT, 'data/observatory-latest.json'), latestPayload, { checkPublic: true });

  // Build rolling 14-day per-plugin history ring + full-corpus coordinate index
  const ringPath = join(PROJECT_ROOT, 'data/plugin-history-ring.json.gz');
  const existingRing = existsSync(ringPath) ? await readGzJson(ringPath).catch(() => null) : null;
  const currRingEntries = new Map();
  for (const p of plugins) {
    const owner = String(p.owner || '').trim().toLowerCase() || 'unknown';
    const name = String(p.name || '').trim().toLowerCase();
    const s = typeof p.stars === 'number' && Number.isFinite(p.stars) ? Math.max(0, Math.round(p.stars)) : 0;
    const m = typeof p.downloadsNpmmirror === 'number' && Number.isFinite(p.downloadsNpmmirror) ? Math.max(0, Math.round(p.downloadsNpmmirror)) : -1;
    const r = typeof p.downloads === 'number' && Number.isFinite(p.downloads) ? Math.max(0, Math.round(p.downloads)) : -1;
    currRingEntries.set(`${owner}/${name}`, [s, m, r]);
  }
  const nextRing = updateHistoryRing(existingRing, latestDay, currRingEntries, 14);
  const ringJson = JSON.stringify(nextRing);
  assertPublicText(ringJson, 'data/plugin-history-ring.json.gz');
  await atomicWriteBuffer(ringPath, gzipSync(Buffer.from(ringJson, 'utf8'), { level: 9 }));

  const oct22ByKey = new Map();
  for (const list of Object.values(cohortOwners)) {
    for (const item of list) {
      if (Array.isArray(item) && item.length >= 5) {
        oct22ByKey.set(item[0], [item[3], item[4]]);
      }
    }
  }
  const coordIndex = buildCoordIndex({
    plugins,
    indexMetaByNpm,
    repoCount,
    oct22ByKey,
    historyRing: nextRing,
    latestDay,
  });
  const coordJson = JSON.stringify(coordIndex);
  assertPublicText(coordJson, 'data/coord-index.json.gz');
  const coordGz = gzipSync(Buffer.from(coordJson, 'utf8'), { level: 9 });
  await atomicWriteBuffer(join(PROJECT_ROOT, 'data/coord-index.json.gz'), coordGz);

  console.log(JSON.stringify({
    ok: true,
    snapshot_date: latestDay,
    community_total: latestPayload.funnel.community_total,
    market_index_count: latestPayload.funnel.market_index_count,
    github_topic_raw: latestPayload.funnel.github_topic_raw,
    unique_repos: latestPayload.funnel.unique_github_repos,
    coord_rows: coordIndex.rows.length,
    coord_gz_bytes: coordGz.length,
    ring_dates: nextRing.dates.length,
    underwater_gems: latestPayload.radar.underwater_gems.length,
    channel_skew: latestPayload.radar.channel_skew_watch.length,
    short_name_collisions: latestPayload.radar.short_name_collisions_total,
    timeline_points: timelinePoints.length,
    timeline_gaps: timelineGaps.length,
    compat_all: compatSummary.all_installable,
    security_denoised: latestPayload.security.denoised_flagged_entries,
    security_excluded_fp: latestPayload.security.excluded_schema_only_entries,
  }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
