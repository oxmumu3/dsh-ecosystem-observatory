import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { PROJECT_ROOT, assertCleanBranding, assertPublicText, daysBetween, readJson } from './lib/utils.mjs';

async function main() {
  const dataPath = join(PROJECT_ROOT, 'data/observatory-latest.json');
  const data = await readJson(dataPath);

  // Structural integrity checks
  if (!data?.funnel?.community_total || !data?.funnel?.market_index_count || !data?.funnel?.github_topic_raw) {
    throw new Error('Three-tier funnel counts must be positive');
  }
  if (data.funnel.unique_github_repos > data.funnel.community_total) {
    throw new Error('unique_github_repos cannot exceed community_total');
  }
  if (!Array.isArray(data.categories) || data.categories.length !== 23) {
    throw new Error(`Expected 23 categories, got ${data.categories?.length}`);
  }
  const scenSum = (data.scenarios || []).reduce((acc, s) => acc + s.count, 0);
  if (scenSum !== data.funnel.community_total) {
    throw new Error(`Scenario counts sum (${scenSum}) !== community_total (${data.funnel.community_total})`);
  }
  const unparsed = data.compatibility?.all_installable?.other_or_unparsed || 0;
  const unparsedPct = (unparsed / data.funnel.market_index_count) * 100;
  if (unparsedPct > 5) {
    throw new Error(`Too many unparsed engines.dsh strings: ${unparsed} (${unparsedPct.toFixed(2)}%)`);
  }
  if (!Array.isArray(data.capabilities_spectrum?.items) || data.capabilities_spectrum.items.length < 8) {
    throw new Error(`Expected >= 8 capability spectrum entries, got ${data.capabilities_spectrum?.items?.length}`);
  }
  if (!Array.isArray(data.timeline?.monthly_added) || data.timeline.monthly_added.length < 5) {
    throw new Error(`Expected >= 5 monthly_added entries, got ${data.timeline?.monthly_added?.length}`);
  }
  if (!Array.isArray(data.radar?.top_standalone_by_stars) || data.radar.top_standalone_by_stars.length < 20) {
    throw new Error(`Expected >= 20 top_standalone_by_stars entries, got ${data.radar?.top_standalone_by_stars?.length}`);
  }
  if (typeof data.creators?.top_prolific?.[0]?.unique_repos !== 'number') {
    throw new Error('Expected enriched creators.top_prolific[].unique_repos');
  }

  // Verify full-corpus coordinate index gzip asset
  const coordPath = join(PROJECT_ROOT, 'data/coord-index.json.gz');
  if (!existsSync(coordPath)) throw new Error('Missing data/coord-index.json.gz');
  const coordRaw = gunzipSync(await readFile(coordPath)).toString('utf8');
  assertPublicText(coordRaw, 'data/coord-index.json.gz');
  const coord = JSON.parse(coordRaw);
  if (!Array.isArray(coord?.rows) || coord.rows.length !== data.funnel.community_total) {
    throw new Error(`coord-index rows (${coord?.rows?.length}) !== community_total (${data.funnel.community_total})`);
  }

  // Verify timeline contains zero interpolated synthetic points
  const pts = data.timeline?.points || [];
  if (pts.length < 18) throw new Error(`Expected >= 18 real timeline points, got ${pts.length}`);
  for (let i = 0; i < pts.length - 1; i += 1) {
    if (pts[i].date >= pts[i + 1].date) throw new Error('Timeline points must be strictly ascending');
  }
  // Confirm known gap (2026-12-01 -> next observation) is actually represented as a gap
  const hasDecGap = (data.timeline?.gaps || []).some((g) => g.from <= '2026-12-01' && g.to >= '2026-12-10' && daysBetween(g.from, g.to) > 2);
  if (!hasDecGap) throw new Error('Expected honest December data gap in timeline.gaps');

  // Public leakage scans across all generated artifacts and source files
  const textTargets = [
    'README.md',
    'DESIGN.md',
    'package.json',
    '.github/workflows/daily-observatory.yml',
    'scripts/lib/utils.mjs',
    'scripts/lib/semver.mjs',
    'scripts/lib/scenarios.mjs',
    'scripts/lib/redlines.mjs',
    'scripts/lib/coords.mjs',
    'scripts/seed-history.mjs',
    'scripts/collect.mjs',
    'scripts/analyze.mjs',
    'scripts/render-report.mjs',
    'scripts/build-dashboard.mjs',
    'scripts/render-og-card.mjs',
    'scripts/run-daily.mjs',
    'scripts/validate.mjs',
    'data/history-seed.json',
    'data/oct22-cohort-index.json',
    'data/observatory-latest.json',
    'reports/LATEST.md',
  ];
  const dailyFiles = (await readdir(join(PROJECT_ROOT, 'data/daily'))).filter((f) => f.endsWith('.json'));
  for (const f of dailyFiles) textTargets.push(`data/daily/${f}`);

  if (existsSync(join(PROJECT_ROOT, 'docs/index.html'))) textTargets.push('docs/index.html');
  if (existsSync(join(PROJECT_ROOT, 'dashboard-standalone.html'))) textTargets.push('dashboard-standalone.html');

  const brandTargets = ['README.md', 'DESIGN.md', 'reports/LATEST.md'];
  let checked = 0;
  for (const rel of textTargets) {
    const abs = join(PROJECT_ROOT, rel);
    if (!existsSync(abs)) continue;
    const raw = await readFile(abs, 'utf8');
    if (rel === 'docs/index.html' || rel === 'dashboard-standalone.html') {
      // Check whole HTML for private leaks, and UI chrome (outside embedded JSON payload) for branding purity
      assertPublicText(raw, rel);
      const chromeOnly = raw
        .replace(/<script id="obs-data" type="application\/json">[\s\S]*?<\/script>/i, '')
        .replace(/<script id="obs-coord-gz" type="text\/plain">[\s\S]*?<\/script>/i, '');
      assertCleanBranding(chromeOnly, `${rel} (UI chrome)`);
    } else if (brandTargets.includes(rel)) {
      assertCleanBranding(raw, rel);
    } else {
      assertPublicText(raw, rel);
    }
    checked += 1;
  }

  console.log(JSON.stringify({
    ok: true,
    checked_files: checked,
    categories: data.categories.length,
    scenarios_sum: scenSum,
    unparsed_engines: unparsed,
    unparsed_pct: Math.round(unparsedPct * 100) / 100,
    timeline_points: pts.length,
    timeline_gaps: data.timeline.gaps.length,
  }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
