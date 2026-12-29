import { parseRange } from './semver.mjs';

// The historical 0.3 coverage buckets include valid ranges for newer hosts.
export function rangeQuality(entries) {
  const other = entries.filter(p => p.compat === 'other_or_unparsed');
  const unparsed = other.filter(p => !parseRange(p.engine)).length;
  return { total: entries.length, unparsed, other_valid: other.length - unparsed };
}

export function validateRanges(compat, total) {
  // Existing snapshots contain an independent parse count per host.
  const prev = compat.hosts?.find(h => h.now?.total === total)?.now;
  const count = compat.range_quality ?? prev;
  const unparsed = count?.unparsed;
  const combined = compat.all_installable.other_or_unparsed;
  if (!total || count?.total !== total || !Number.isSafeInteger(unparsed) || unparsed < 0 ||
      !Number.isSafeInteger(combined) || combined < unparsed || combined > total ||
      (compat.range_quality && count.other_valid !== combined - unparsed)) throw Error('Invalid engine audit');
  const unparsedPct = unparsed / total * 100;
  if (unparsedPct > 5) throw Error('Too many unparsed engines.dsh strings: ' + unparsed + ' (' + unparsedPct.toFixed(2) + '%)');
  return { unparsed, unparsedPct };
}

// Round outward: a package below a milestone must never appear to hold it.
export function rankPercent(rank, total) {
  return Math.ceil(rank * 10000 / total) / 100;
}

export function windowQuality(universe, verification, start, end) {
  let checked = 0, different = 0, finalDayGap = 0;
  for (const p of universe) {
    const v = verification[p.npm];
    if (v?.start !== start || v.end !== end || !Number.isSafeInteger(v.npm) || v.series?.length !== 30 ||
        v.series[29].date !== end || v.series.some((x,i) => !Number.isSafeInteger(x.n) || x.n < 0 ||
          Date.parse(x.date) !== Date.parse(start) + i * 86400000) || v.series.reduce((t,r)=>t+r.n,0) !== v.npm) continue;
    checked++;
    const delta = v.npm - p.dlNpm;
    if (delta !== 0) different++;
    if (delta > 0 && delta === v.series[29].n) finalDayGap++;
  }
  return { checked, different, final_day_gap:finalDayGap, through:end,
    status: !checked ? 'unknown' : finalDayGap ? 'possible_backfill' : different ? 'differs' : 'sample_agrees',
    basis: 'same_window_catalog_no_partial_replacement' };
}
