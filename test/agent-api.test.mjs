import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { existsSync } from 'node:fs';
import { computeSnapshotDiff } from '../scripts/lib/changes.mjs';
import { makeUniverse } from '../scripts/lib/universe.mjs';
import { createTracks } from '../scripts/lib/tracks.mjs';
import { PROJECT_ROOT, assertPublicText, readJson } from '../scripts/lib/utils.mjs';

const fmtYYMMDD = (s) => (s && s.length === 6 ? `20${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}` : '');

async function loadReal() {
  const [data, coordGz, researchGz, verified] = await Promise.all([
    readJson(join(PROJECT_ROOT, 'data/observatory-latest.json')),
    readFile(join(PROJECT_ROOT, 'data/coord-index.json.gz')),
    readFile(join(PROJECT_ROOT, 'data/research-index.json.gz')),
    readJson(join(PROJECT_ROOT, 'data/verified.json')),
  ]);
  const rawCoord = JSON.parse(gunzipSync(coordGz));
  const rawResearch = JSON.parse(gunzipSync(researchGz));
  const items = rawCoord.rows.map((r, i) => {
    const [name, owner] = r;
    const [dlNpm, status, lastDate, prof, ai] = rawResearch.extra[i];
    const npm = r[2] === '=' ? name : r[2] || '';
    const key = (owner + '/' + name).toLowerCase();
    return {
      ...prof,
      ai,
      key,
      name,
      owner,
      cat: rawCoord.cats[r[3]],
      npm,
      npmLower: npm.toLowerCase(),
      dlNpm,
      status,
      lastDate,
      display: npm || name,
      stars: r[4],
      dlMirror: r[5],
      dlRaw: r[6],
      compat: rawCoord.compats[r[7]],
      version: r[8],
      added: fmtYYMMDD(r[9]),
      engine: r[10],
      pubDate: fmtYYMMDD(r[11]),
      isMono: !!r[12],
      url: r[13] || `https://github.com/${owner}/${name}`,
      hist: r[14],
    };
  });
  const universe = makeUniverse(items);
  createTracks({ items, tasks: rawResearch.tasks, storage: null });
  return { data, rawCoord, rawResearch, verified, items, universe };
}

test('computeSnapshotDiff reproduces real DSH Dot & dsh-cheso-translate baselines', async () => {
  const { data, rawCoord, rawResearch, verified, universe } = await loadReal();
  const dot = universe.find((p) => p.key === 'oxmumu3/dsh-project-companion');
  assert.ok(dot, 'DSH Dot should exist in universe');
  const dotDiff = computeSnapshotDiff(dot, {
    universe,
    dates: rawCoord.dates,
    snapshotDate: data.meta.snapshot_date,
    tasks: rawResearch.tasks,
    metric: 'dlNpm',
    v: verified[dot.npm],
    sample: { id: 'personal', mode: 'primary' },
  });
  assert.equal(dotDiff.since, '2026-12-19');
  assert.equal(dotDiff.spanDays, 2);
  assert.equal(dotDiff.rank.prev, 291);
  assert.equal(dotDiff.rank.cur, 290);
  assert.equal(dotDiff.passedMe.length, 7);
  assert.equal(dotDiff.iPassed.length, 8);
  assert.deepEqual(dotDiff.track.lead.slice(0, 2), [148, 183]);
  assert.equal(dotDiff.downloads7d.last7, 2199);
  assert.equal(dotDiff.downloads7d.prev7, 4054);
  assert.equal(dotDiff.releases7d.last7, 5);
  assert.equal(dotDiff.releases7d.prev7, 19);
  assert.equal(dotDiff.crossSourceDivergence, false);
  assert.ok(dotDiff.track.newIn.some((x) => x.npm === 'dsh-personal-bot'));

  const cheso = universe.find((p) => p.npm === 'dsh-cheso-translate');
  assert.ok(cheso, 'dsh-cheso-translate should exist in universe');
  const chesoDiff = computeSnapshotDiff(cheso, {
    universe,
    dates: rawCoord.dates,
    snapshotDate: data.meta.snapshot_date,
    tasks: rawResearch.tasks,
    metric: 'dlNpm',
    v: null,
    sample: { id: 'translate', mode: 'primary' },
  });
  assert.equal(chesoDiff.crossSourceDivergence, true);
  assert.ok(chesoDiff.spike && chesoDiff.spike.pct >= 90, 'Expected spike >= 90%');
});

test('active-only concentration prevents low-volume noise from inflating effective players', async () => {
  const { universe } = await loadReal();
  const dataTrack = universe
    .filter((p) => p.primary === 'data' && p.dlMirror >= 500)
    .sort((a, b) => b.dlMirror - a.dlMirror);
  assert.equal(dataTrack.length, 6);
  const tot = dataTrack.reduce((s, p) => s + p.dlMirror, 0);
  const top3Pct = Math.round((100 * dataTrack.slice(0, 3).reduce((s, p) => s + p.dlMirror, 0)) / tot);
  const hhi = dataTrack.reduce((s, p) => s + (p.dlMirror / tot) ** 2, 0);
  const neff = Number((1 / hhi).toFixed(1));
  assert.equal(top3Pct, 73);
  assert.equal(neff, 4.4);
});

test('generated /v1 static Agent API files exist, parse cleanly, and pass leak checks', async () => {
  const files = [
    'docs/v1/baseline.json',
    'docs/v1/track/personal.json',
    'docs/v1/plugin/@oxmumu3/dsh-project-companion.json',
    'docs/v1/plugin/dsh-cheso-translate.json',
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
  assert.equal(base.totals.same_window_comparable, 8755);
  assert.equal(base.totals.active_mirror_500, 1031);
  const dot = JSON.parse(await readFile(join(PROJECT_ROOT, 'docs/v1/plugin/@oxmumu3/dsh-project-companion.json'), 'utf8'));
  assert.equal(dot.rank.overall, 290);
  assert.deepEqual(dot.changes.rank, [291, 290]);
  const cheso = JSON.parse(await readFile(join(PROJECT_ROOT, 'docs/v1/plugin/dsh-cheso-translate.json'), 'utf8'));
  assert.equal(cheso.downloads.cross_source_divergence, true);
  assert.ok(cheso.downloads.spike.pct >= 90);
});
