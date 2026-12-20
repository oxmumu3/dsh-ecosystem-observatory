import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { PROJECT_ROOT, atomicWriteJson, daysBetween, isIsoDate, readJson } from './lib/utils.mjs';
import { verifyPackage, preferVerified } from './lib/verified.mjs';

// Public examples only. The visitor's watchlist never leaves the browser.
const examples = [
  '@oxmumu3/dsh-project-companion', '@oxmumu3/dot-dsh-management',
  '@oxmumu3/dsh-plugin-finder', '@oxmumu3/dsh-family-assistant',
  '@oxmumu3/dsh-agent-twin', '@oxmumu3/dsh-incidental-learn',
  '@oxmumu3/dsh-evidence-ledger', '@oxmumu3/dsh-delivery-receipts',
  '@kenz1117/dsh-ui-usage-billing', '@michengai/dsh-pua', 'dsh-mobile-plugin',
  'dsh-m', 'dshmarket', '@dsh-mobile/mobile-remote', 'dsh-bao', 'dsh-plugin-yolo',
  'dsh-botgroup', 'dsh-plugin-mobile-gateway', 'dsh-web-mobile-pmsfh',
  'dsh-work-assistant', 'dsh-personal-bot', '@starpickerr/dsh-alcor-secretary', '@chenacc/dsh-agentbridge',
];
const base = join(PROJECT_ROOT, 'data');
const target = join(base, 'verified.json');
const { meta } = await readJson(join(base, 'observatory-latest.json'));
const { start, end } = meta.downloads_window;
if (!isIsoDate(start) || !isIsoDate(end) || daysBetween(start, end) !== 29) {
  throw new Error('Cannot verify an invalid 30-day window');
}
const catalog = JSON.parse(gunzipSync(await readFile(join(base, 'coord-index.json.gz'))));
if (catalog.latest_date !== meta.snapshot_date) throw new Error('Catalog and dashboard snapshot dates differ');
const known = new Set(catalog.rows.map(([name, , npm]) => npm === '=' ? name : npm));
const previous = await readJson(target).catch((error) => {
  if (error.code === 'ENOENT') return {};
  throw error;
});

// One control request per feed per build. Keep package requests sequential
// and stop querying each rate-limited host for the remainder of this run.
const controls = new Map();
const limited = new Set();
async function publicFetch(url, init) {
  const host = new URL(url).hostname;
  if (limited.has(host)) return new Response(null, { status: 429 });
  const control = url.endsWith('/' + end + ':' + end + '/npm');
  if (control && controls.has(url)) return controls.get(url).clone();
  const response = await fetch(url, init);
  if (response.status === 429) limited.add(host);
  if (control) controls.set(url, response.clone());
  return response;
}

const records = {};
const fillMissing = process.argv.includes('--missing-only');
for (const name of examples.filter((item) => known.has(item))) {
  const prior = previous[name];
  if (fillMissing && prior?.start === start && prior.end === end && prior.status === 'ok' && !prior.cached) {
    records[name] = prior;
    continue;
  }
  const fresh = await verifyPackage(name, start, end, { fetch: publicFetch });
  records[name] = preferVerified(fresh, prior);
  if (fresh.status !== 'ok') console.warn(name, fresh.issues, records[name].cached ? 'kept same-window cache' : '');
  await new Promise((resolve) => setTimeout(resolve, 300));
}
await atomicWriteJson(target, records);
const values = Object.values(records);
console.log(JSON.stringify({
  start, end, examples: values.length, cached: values.filter((v) => v.cached).length,
  complete: values.filter((v) => v.status === 'ok' && !v.cached).length,
}));
