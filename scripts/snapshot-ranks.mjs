import { join } from 'node:path';
import { readFile, unlink } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
import { PROJECT_ROOT, assertPublicText, atomicWriteBuffer, getArchiveRoot, isIsoDate, readJson } from './lib/utils.mjs';
import { historyDir, historyDates, snapshotFromArchive, snapshotFromIndexes } from './lib/rank-history.mjs';

const data = join(PROJECT_ROOT, 'data');
const compressed = async (path) => JSON.parse(gunzipSync(await readFile(path)));
const args = process.argv.slice(2);
let snapshot;
if (args.length === 2 && args[0] === '--archive' && isIsoDate(args[1])) {
  const [daily, catalog] = await Promise.all([
    readJson(join(data, 'daily', args[1] + '.json')),
    compressed(join(getArchiveRoot(), args[1], 'plugins.json.gz')),
  ]);
  if (daily.date !== args[1]) throw Error('Daily snapshot date mismatch');
  snapshot = snapshotFromArchive(daily, catalog);
} else if (!args.length) {
  const [coord, research, { meta }] = await Promise.all([
    compressed(join(data, 'coord-index.json.gz')),
    compressed(join(data, 'research-index.json.gz')),
    readJson(join(data, 'observatory-latest.json')),
  ]);
  snapshot = snapshotFromIndexes(coord, research, meta);
} else {
  throw Error('Usage: node scripts/snapshot-ranks.mjs [--archive YYYY-MM-DD]');
}
const raw = JSON.stringify(snapshot);
assertPublicText(raw, 'rank snapshot');
const bytes = gzipSync(raw, { level: 9 });
await atomicWriteBuffer(join(historyDir, snapshot.date + '.json.gz'), bytes);
const dates = await historyDates();
for (const day of dates.slice(0, -21)) await unlink(join(historyDir, day + '.json.gz'));
console.log(JSON.stringify({ date: snapshot.date, packages: snapshot.rows.length, gzip: bytes.length }));
