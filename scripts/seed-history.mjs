import { readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  PROJECT_ROOT,
  atomicWriteJson,
  bucketize,
  clip,
  computeGini,
  computeLorenzCurve,
  computePareto,
  computeQuantiles,
  isIsoDate,
  normalizeRepoBase,
  readJson,
  safeUrl,
} from './lib/utils.mjs';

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

function parseArgs(argv) {
  const out = { oct22: '', statsDir: '', feed: '' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--oct22') out.oct22 = argv[++i] || '';
    else if (argv[i] === '--stats-dir') out.statsDir = argv[++i] || '';
    else if (argv[i] === '--feed') out.feed = argv[++i] || '';
  }
  return out;
}

function extractOct22(payload) {
  const plugins = Array.isArray(payload?.plugins) ? payload.plugins : [];
  const repoStars = new Map();
  const repoCount = new Map();
  const ownerMap = new Map();
  const catCounts = new Map();
  const downloads = [];
  let hasNpm = 0;
  let ghOnly = 0;

  const cohortOwners = {};

  for (const p of plugins) {
    if (!p || typeof p !== 'object') continue;
    const owner = String(p.owner || '').trim().toLowerCase() || 'unknown';
    const name = String(p.name || '').trim();
    const npm = typeof p.npm === 'string' && p.npm.trim() ? p.npm.trim() : null;
    const version = typeof p.version === 'string' && p.version.trim() ? p.version.trim() : null;
    const category = String(p.category || 'other').trim() || 'other';
    const stars = typeof p.stars === 'number' && Number.isFinite(p.stars) ? p.stars : null;
    const dl = typeof p.downloads === 'number' && Number.isFinite(p.downloads) ? p.downloads : null;
    const repoBase = normalizeRepoBase(p.url, owner, name);

    repoCount.set(repoBase, (repoCount.get(repoBase) || 0) + 1);
    if (stars !== null) {
      const prev = repoStars.get(repoBase);
      if (prev === undefined || stars > prev) repoStars.set(repoBase, stars);
    }

    if (npm) hasNpm += 1;
    else ghOnly += 1;
    if (dl !== null) downloads.push(dl);

    catCounts.set(category, (catCounts.get(category) || 0) + 1);
    ownerMap.set(owner, (ownerMap.get(owner) || 0) + 1);

    if (!cohortOwners[owner]) cohortOwners[owner] = [];
    // Compact entry: [key, npmOrEmpty, versionOrEmpty, starsOrNeg1, downloadsOrNeg1]
    cohortOwners[owner].push([
      `${owner}/${name}`.toLowerCase(),
      npm || '',
      version || '',
      stars !== null ? Math.max(0, Math.round(stars)) : -1,
      dl !== null ? Math.max(0, Math.round(dl)) : -1,
    ]);
  }

  let monorepoEntries = 0;
  for (const p of plugins) {
    const owner = String(p.owner || '').trim().toLowerCase() || 'unknown';
    const name = String(p.name || '').trim();
    const repoBase = normalizeRepoBase(p.url, owner, name);
    if (name.includes('#') || (repoCount.get(repoBase) || 0) > 1) monorepoEntries += 1;
  }

  const ownerCounts = [...ownerMap.values()];
  const tiers = [
    { tier: '1_plugin_only', min: 1, max: 1 },
    { tier: '2-4_plugins', min: 2, max: 4 },
    { tier: '5-19_plugins', min: 5, max: 19 },
    { tier: '20+_plugins', min: 20, max: Infinity },
  ].map((t) => {
    const matched = ownerCounts.filter((c) => c >= t.min && c <= t.max);
    const supplied = matched.reduce((a, b) => a + b, 0);
    return {
      tier: t.tier,
      authors: matched.length,
      authors_pct: Math.round((matched.length / (ownerCounts.length || 1)) * 10000) / 100,
      plugins_supplied: supplied,
      plugins_pct: Math.round((supplied / (plugins.length || 1)) * 10000) / 100,
    };
  });

  const uniqueStarVals = [...repoStars.values()];
  const categories = [...catCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  return {
    summary: {
      date: String(payload?.updated || '2026-10-22').slice(0, 10),
      source: 'awesome-dsh-plugin.com/plugins.json (historical snapshot)',
      total_plugins: plugins.length,
      has_npm_count: hasNpm,
      has_npm_pct: Math.round((hasNpm / (plugins.length || 1)) * 10000) / 100,
      github_only_count: ghOnly,
      monorepo_entries: monorepoEntries,
      standalone_entries: plugins.length - monorepoEntries,
      unique_github_repos: repoCount.size,
      unique_owners: ownerMap.size,
      creator_tiers: tiers,
      stars_unique_repos: {
        quantiles: computeQuantiles(uniqueStarVals),
        buckets: bucketize(uniqueStarVals, STAR_BUCKETS),
        pareto: computePareto(uniqueStarVals),
        gini: computeGini(uniqueStarVals),
        lorenz: computeLorenzCurve(uniqueStarVals, 50),
      },
      downloads_npm: {
        tracked_count: downloads.length,
        quantiles: computeQuantiles(downloads),
        buckets: bucketize(downloads, DOWNLOAD_BUCKETS),
        pareto: computePareto(downloads),
        gini: computeGini(downloads),
        lorenz: computeLorenzCurve(downloads, 50),
      },
      categories,
    },
    cohort: {
      date: String(payload?.updated || '2026-10-22').slice(0, 10),
      owners_count: Object.keys(cohortOwners).length,
      plugins_count: plugins.length,
      owners: cohortOwners,
    },
  };
}

function findFirstPrefixedNumber(obj, prefix) {
  for (const [k, v] of Object.entries(obj || {})) {
    if (k.startsWith(prefix) && typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

async function extractMarketSeries(statsDir) {
  const entries = (await readdir(statsDir))
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort();

  const series = [];
  for (const file of entries) {
    const d = await readJson(join(statsDir, file));
    const date = String(d?.snapshot_date_shanghai || d?.date || file.slice(0, 10)).slice(0, 10);
    if (!isIsoDate(date)) continue;
    const gh = d?.github && typeof d.github === 'object' ? d.github : {};
    const official = d?.official_repo && typeof d.official_repo === 'object' ? d.official_repo : {};
    const catHist = d?.category_histogram && typeof d.category_histogram === 'object' && Object.keys(d.category_histogram).length > 0
      ? d.category_histogram
      : null;

    const addedCount = findFirstPrefixedNumber(d, 'added_since_') ?? (Array.isArray(d?.added_names) ? d.added_names.length : null);
    const removedCount = findFirstPrefixedNumber(d, 'removed_since_') ?? (Array.isArray(d?.removed_names) ? d.removed_names.length : null);
    const ghTopic = typeof gh.topic_dsh_plugin_total === 'number'
      ? gh.topic_dsh_plugin_total
      : typeof gh.topic_raw_count === 'number'
        ? gh.topic_raw_count
        : null;

    series.push({
      date,
      market_index_count: typeof d?.market_plugin_count === 'number' ? d.market_plugin_count : null,
      market_delta: typeof d?.market_plugin_delta === 'number' ? d.market_plugin_delta : null,
      added_count: addedCount,
      removed_count: removedCount,
      github_topic_raw: ghTopic,
      host_stars: typeof official.stargazers_count === 'number' ? official.stargazers_count : null,
      host_release_tag: typeof official.latest_release_tag === 'string' ? official.latest_release_tag : null,
      category_histogram: catHist,
      source: 'market_index_snapshot',
    });
  }
  return series;
}

function extractFeedEvents(feed) {
  const items = Array.isArray(feed?.items) ? feed.items : [];
  const byDate = new Map();
  for (const item of items) {
    const date = String(item?.date || '').slice(0, 10);
    if (!isIsoDate(date)) continue;
    const url = safeUrl(item?.url);
    if (!url) continue;
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push({
      id: String(item.id || ''),
      title: clip(item.title || '', 120),
      why: clip(item.why || '', 180),
      url,
      tags: Array.isArray(item.tags) ? item.tags.slice(0, 5).map((t) => String(t)) : [],
    });
  }

  const out = {};
  for (const date of [...byDate.keys()].sort()) {
    const list = byDate.get(date);
    out[date] = {
      count: list.length,
      items: list.slice(0, 4),
    };
  }
  return {
    total_items: items.length,
    days_count: Object.keys(out).length,
    range: Object.keys(out).length ? [Object.keys(out).sort()[0], Object.keys(out).sort().at(-1)] : [],
    by_date: out,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.oct22 || !args.statsDir || !args.feed) {
    console.error('Usage: node scripts/seed-history.mjs --oct22 <plugins.json> --stats-dir <snapshots_dir> --feed <feed.json>');
    process.exit(2);
  }

  const [oct22Raw, marketSeries, feedRaw] = await Promise.all([
    readJson(resolve(args.oct22)),
    extractMarketSeries(resolve(args.statsDir)),
    readJson(resolve(args.feed)),
  ]);

  const oct22 = extractOct22(oct22Raw);
  const feedEvents = extractFeedEvents(feedRaw);

  const historySeed = {
    schema_version: 1,
    note: 'Real historical observations only. Missing dates are intentionally omitted (never interpolated).',
    oct22_plugins_anchor: oct22.summary,
    market_index_history: marketSeries,
    feed_events: feedEvents,
  };

  await atomicWriteJson(join(PROJECT_ROOT, 'data/history-seed.json'), historySeed, { checkPublic: true });
  await atomicWriteJson(join(PROJECT_ROOT, 'data/oct22-cohort-index.json'), oct22.cohort, { checkPublic: true });

  console.log(JSON.stringify({
    ok: true,
    oct22_plugins: oct22.summary.total_plugins,
    oct22_owners: oct22.summary.unique_owners,
    market_series_days: marketSeries.length,
    feed_days: feedEvents.days_count,
    feed_items: feedEvents.total_items,
  }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
