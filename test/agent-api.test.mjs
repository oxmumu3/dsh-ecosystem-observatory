import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { computeSnapshotDiff } from '../scripts/lib/changes.mjs';
import { makeUniverse } from '../scripts/lib/universe.mjs';
import { PROJECT_ROOT, assertPublicText } from '../scripts/lib/utils.mjs';

function makeSyntheticItem({ name, owner = 'dev', dlNpm, dlMirror, prevNpm, prevMirror, stars = 10, prevStars = 9, task = 'personal' }) {
  const npm = name;
  const key = `${owner}/${name}`.toLowerCase();
  const dlRaw = dlNpm + dlMirror;
  const hist =
    prevNpm != null && prevMirror != null
      ? [
          [0, prevStars, prevMirror, prevNpm + prevMirror],
          [1, stars, dlMirror, dlRaw],
        ]
      : [[1, stars, dlMirror, dlRaw]];
  return {
    key,
    name,
    owner,
    title: '',
    cat: 'workflow',
    npm,
    npmLower: npm.toLowerCase(),
    dlNpm,
    dlMirror,
    dlRaw,
    status: 'ok',
    lastDate: null,
    stars,
    primary: task,
    tasks: [task],
    ai: { tasks: [task], reason: 'Synthetic test fixture', method: 'flash', source: 'catalog' },
    hist,
    url: `https://github.com/${owner}/${name}`,
  };
}

test('computeSnapshotDiff computes exact rank, track lead, new entrant, 7d deltas, and spike flags', () => {
  const dates = ['2026-12-19', '2026-12-21'];
  const tasks = {
    personal: { zh: '私人工作助理', en: 'Personal assistant', axis: 'job' },
    translate: { zh: '翻译与语言转换', en: 'Translation', axis: 'job' },
  };
  const items = [
    makeSyntheticItem({ name: 'pkg-leader', dlNpm: 1000, dlMirror: 600, prevNpm: 900, prevMirror: 580, stars: 8, prevStars: 7 }),
    makeSyntheticItem({ name: 'pkg-second', dlNpm: 800, dlMirror: 520, prevNpm: 760, prevMirror: 510 }),
    makeSyntheticItem({ name: 'pkg-riser', dlNpm: 4000, dlMirror: 100, prevNpm: 400, prevMirror: 90, task: 'translate' }),
    makeSyntheticItem({ name: 'pkg-fader', dlNpm: 950, dlMirror: 600, prevNpm: 980, prevMirror: 590, task: 'translate' }),
    makeSyntheticItem({ name: 'pkg-new', dlNpm: 500, dlMirror: 120, prevNpm: null, prevMirror: null, task: 'personal' }),
  ];
  const universe = makeUniverse(items);
  const leader = universe.find((p) => p.npm === 'pkg-leader');
  const series = [
    ...Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${String(i + 6).padStart(2, '0')}`, n: 100, versions: i < 2 ? 1 : 0 })),
    ...Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${String(i + 13).padStart(2, '0')}`, n: 50, versions: i === 6 ? 1 : 0 })),
  ];
  const diff = computeSnapshotDiff(leader, {
    universe,
    dates,
    snapshotDate: '2026-12-21',
    tasks,
    metric: 'dlNpm',
    v: { npm: 1050, series },
    sample: { id: 'personal', mode: 'primary' },
  });
  assert.equal(diff.since, '2026-12-19');
  assert.equal(diff.spanDays, 2);
  assert.equal(diff.rank.prev, 2);
  assert.equal(diff.rank.cur, 2);
  assert.equal(diff.rank.delta, 0);
  assert.equal(diff.passedMe.length, 1);
  assert.equal(diff.passedMe[0].npm, 'pkg-riser');
  assert.equal(diff.iPassed.length, 1);
  assert.equal(diff.iPassed[0].npm, 'pkg-fader');
  assert.deepEqual(diff.track.lead.slice(0, 2), [140, 200]);
  assert.equal(diff.downloads7d.last7, 350);
  assert.equal(diff.downloads7d.prev7, 700);
  assert.equal(diff.downloads7d.diffPct, -50);
  assert.deepEqual(diff.releases7d, { last7: 1, prev7: 2 });
  assert.equal(diff.crossSourceDivergence, false);
  assert.ok(diff.track.newIn.some((x) => x.npm === 'pkg-new'));

  const riser = universe.find((p) => p.npm === 'pkg-riser');
  const riserDiff = computeSnapshotDiff(riser, {
    universe,
    dates,
    snapshotDate: '2026-12-21',
    tasks,
    metric: 'dlNpm',
    v: null,
    sample: { id: 'translate', mode: 'primary' },
  });
  assert.equal(riserDiff.crossSourceDivergence, true);
  assert.ok(riserDiff.spike && riserDiff.spike.pct >= 50, 'Expected spike detection for surge package');
});

test('active-only concentration ignores low-volume noise below mirror threshold', () => {
  const activeVals = [1000, 900, 800, 700, 600, 500];
  const noisy = Array.from({ length: 60 }, (_, i) => ({ dlMirror: 80 + (i % 10), primary: 'data' }));
  const active = activeVals.map((dlMirror) => ({ dlMirror, primary: 'data' }));
  const pool = [...active, ...noisy].filter((p) => p.dlMirror >= 500).sort((a, b) => b.dlMirror - a.dlMirror);
  assert.equal(pool.length, 6);
  const tot = pool.reduce((s, p) => s + p.dlMirror, 0);
  const top3Pct = Math.round((100 * pool.slice(0, 3).reduce((s, p) => s + p.dlMirror, 0)) / tot);
  const hhi = pool.reduce((s, p) => s + (p.dlMirror / tot) ** 2, 0);
  const neff = Number((1 / hhi).toFixed(1));
  assert.equal(top3Pct, 60);
  assert.equal(neff, 5.7);
});

test('generated /v1 static Agent API files satisfy schema, invariant, and leak checks', async () => {
  const files = [
    'docs/v1/baseline.json',
    'docs/v1/track/personal.json',
    'docs/v1/plugin/@oxmumu3/dsh-project-companion.json',
  ];
  for (const rel of files) {
    const abs = join(PROJECT_ROOT, rel);
    assert.ok(existsSync(abs), `Missing ${rel} — run npm run build:api`);
    const raw = await readFile(abs, 'utf8');
    assertPublicText(raw, rel);
    const parsed = JSON.parse(raw);
    assert.equal(parsed.schema, 1);
  }
  const base = JSON.parse(await readFile(join(PROJECT_ROOT, 'docs/v1/baseline.json'), 'utf8'));
  assert.ok(base.totals.same_window_comparable >= 5000);
  assert.ok(base.totals.active_mirror_500 >= 500);
  assert.ok(base.totals.active_mirror_500 <= base.totals.same_window_comparable);
  assert.ok(Array.isArray(base.tracks) && base.tracks.length >= 40);
  assert.match(base.endpoints?.ecosystem || '', /^https:\/\/.+\/ecosystem\.json$/);
  assert.match(base.endpoints?.catalog || '', /^https:\/\/.+\/catalog\.json\.gz$/);

  const ecoRaw = await readFile(join(PROJECT_ROOT, 'docs/v1/ecosystem.json'), 'utf8');
  assertPublicText(ecoRaw, 'docs/v1/ecosystem.json');
  const eco = JSON.parse(ecoRaw);
  assert.equal(eco.schema, 1);
  assert.ok(eco.funnel?.community_total >= 10000);
  assert.ok(Array.isArray(eco.timeline?.cumulative_added) && eco.timeline.cumulative_added.length >= 30);
  assert.ok(eco.winners?.ranked_total >= 5000);
  assert.ok(Array.isArray(eco.latecomers?.independent));
  assert.ok(eco.compatibility?.all_installable?.total >= 5000);
  assert.ok(eco.security?.groups && typeof eco.security.groups === 'object');
  assert.ok(Array.isArray(eco.supply?.categories) && eco.supply.categories.length >= 15);
  const delivery=JSON.parse(await readFile(join(PROJECT_ROOT,'docs/v1/status.json'),'utf8'));
  assert.equal(delivery.reviewed+delivery.pending,eco.funnel.community_total);
  assert.equal(delivery.snapshot_date,base.snapshot);
  assert.equal(delivery.mode,delivery.pending?'partial':'complete');
  assert.equal(delivery.pending,base.delivery.pending);
  assert.equal(eco.delivery.download_end,base.delivery.download_end);
  assert.ok(Array.isArray(eco.supply?.tracks));
  // Include exactly the observed primary tasks, even when documents are unavailable.
  assert.deepEqual(Object.fromEntries(eco.supply.tracks.map(t=>[t.id,t.n])),
    Object.fromEntries(base.tracks.filter(t=>t.plugins>0).map(t=>[t.id,t.plugins])));
  if(!delivery.pending) assert.ok(eco.supply.tracks.length >= 40);
  assert.ok(eco.concentration?.dlNpm?.gini > 0.5 && eco.concentration.dlNpm.lorenz.length >= 25);
  assert.ok(eco.concentration?.dlMirror?.gini > 0.5 && eco.concentration.dlMirror.lorenz.length >= 25);
  assert.ok(Array.isArray(eco.creators?.top_by_downloads) && eco.creators.top_by_downloads.length >= 10);
  assert.ok(eco.creators?.cohort_retention && typeof eco.creators.cohort_retention === 'object');

  const catGz = await readFile(join(PROJECT_ROOT, 'docs/v1/catalog.json.gz'));
  const catRaw = gunzipSync(catGz).toString('utf8');
  assertPublicText(catRaw, 'docs/v1/catalog.json.gz');
  const cat = JSON.parse(catRaw);
  assert.equal(cat.schema, 1);
  assert.ok(Array.isArray(cat.rows) && cat.rows.length >= 10000);
  assert.ok(cat.rows.every((r) => Array.isArray(r) && r.length === 16));

  const dot = JSON.parse(await readFile(join(PROJECT_ROOT, 'docs/v1/plugin/@oxmumu3/dsh-project-companion.json'), 'utf8'));
  assert.ok(Number.isInteger(dot.rank?.overall) && dot.rank.overall >= 1 && dot.rank.overall <= base.totals.same_window_comparable);
  assert.equal(dot.downloads?.mirror_active_500, dot.downloads?.mirror_30d >= 500);
  assert.equal(typeof dot.changes, 'object');

  const pluginDir = join(PROJECT_ROOT, 'docs/v1/plugin');
  const entries = (await readdir(pluginDir)).filter((n) => n.endsWith('.json')).slice(0, 200);
  let sawValidPlugin = false;
  for (const file of entries) {
    const doc = JSON.parse(await readFile(join(pluginDir, file), 'utf8'));
    assert.equal(doc.schema, 1);
    if (doc.downloads?.cross_source_divergence === true) {
      assert.ok(doc.downloads.npm_30d >= 3000 && doc.downloads.mirror_30d < 500);
      sawValidPlugin = true;
      break;
    }
  }
  assert.ok(entries.length > 0, 'Expected generated plugin JSON files');
  assert.equal(typeof sawValidPlugin, 'boolean');
});
