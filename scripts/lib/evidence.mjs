// All three helpers run unchanged in the static site and the Agent API.
export function trackEvidence(list, end, lens) {
  const official = lens === 'npm3k';
  const key = official ? 'dlNpm' : 'dlMirror';
  const threshold = official ? 3000 : 500;
  const day = Date.parse(end + 'T00:00:00Z');
  const rows = [...list].sort((a, b) => b[key] - a[key] || b.dlNpm - a.dlNpm || a.npm.localeCompare(b.npm, 'en'));
  const sum = (a) => a.reduce((s, p) => s + p[key], 0);
  const pct = (n, d) => d > 0 ? Math.round(1000 * n / d) / 10 : null;
  const meets = (p) => p[key] >= threshold;
  const qualified = rows.filter(meets);
  const cohort = rows.filter((p) => {
    const age = (day - Date.parse(p.added + 'T00:00:00Z')) / 86400000;
    return age >= 31 && age <= 60;
  });
  const all = sum(rows), selected = sum(qualified);
  const top = rows.slice(0, 3);
  const t3 = sum(top);
  const share = rows.length >= 3 ? pct(t3, all) : null;
  const selectedShare = qualified.length >= 3 ? pct(t3, selected) : null;
  const hhi = qualified.reduce((s, p) => s + (p[key] / selected) ** 2, 0);
  // Use unrounded shares for boundaries. If only three clear the bar, a
  // 100% qualified share is an identity, never evidence of market power.
  const enough = rows.length >= 30 && qualified.length > 3;
  const high = all > 0 && 10 * t3 >= 7 * all;
  return {
    source: official ? 'npm' : 'npmmirror',
    threshold,
    through: end,
    total: rows.length,
    qualified: qualified.length,
    qualified_pct: pct(qualified.length, rows.length),
    requests: all,
    qualified_requests: selected,
    top3: top.map((p) => p.npm),
    top3_requests: rows.length >= 3 ? t3 : null,
    top3_pct: share,
    qualified_top3_pct: selectedShare,
    qualified_neff: hhi ? Math.round(10 / hhi) / 10 : null,
    small_sample: rows.length < 30,
    threshold_sensitive: enough && !high && 10 * t3 >= 7 * selected,
    top_heavy: enough && high,
    cohort_31_60: {
      anchor: 'download_end_utc',
      total: cohort.length,
      qualified: cohort.filter(meets).length,
      small_sample: cohort.length < 30,
    },
  };
}

// Unlike a rank snapshot, a weekly comparison must cover fourteen contiguous
// npm dates. Missing publish metadata never turns into a zero-release week.
export function weeklyEvidence(v, end = v?.end || v?.series?.at(-1)?.date) {
  const rows = Array.isArray(v?.series) ? v.series.slice(-14) : [];
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  const last = Date.parse(end + 'T00:00:00Z');
  if (!Number.isFinite(last) || rows.length !== 14 || (v.end && v.end !== end)) return null;
  if (rows.some((d, i) => !count(d?.n) || d.date !== new Date(last - (13 - i) * 86400000).toISOString().slice(0, 10)))
    return null;
  if (v.first && v.first > rows[0].date) return null;
  const releasesKnown = rows.every((d) => count(d.versions));
  const pairs = rows.slice(7).map((d, i) => ({
    weekday_utc: new Date(d.date).getUTCDay(),
    prior: rows[i].date,
    current: d.date,
    prior_n: rows[i].n,
    current_n: d.n,
    delta: d.n - rows[i].n,
    prior_releases: count(rows[i].versions) ? rows[i].versions : null,
    current_releases: count(d.versions) ? d.versions : null,
  }));
  const sum = (key) => pairs.reduce((s, row) => s + row[key], 0);
  const current = sum('current_n'), prior = sum('prior_n'), delta = current - prior;
  // Signed contributions can exceed 100% when other weekdays offset the change.
  const drivers = pairs.filter((d) => Math.sign(d.delta) === Math.sign(delta));
  const driver = delta ? drivers.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0] : null;
  const quiet = releasesKnown ? pairs.filter((d) => !d.prior_releases && !d.current_releases) : null;
  return {
    source: 'api.npmjs.org',
    through: end,
    prior,
    current,
    delta,
    pct_change: prior ? Math.round(1000 * delta / prior) / 10 : null,
    largest_same_direction: driver ? {
      weekday_utc: driver.weekday_utc,
      prior: driver.prior,
      current: driver.current,
      delta: driver.delta,
      pct_of_net: Math.round(1000 * driver.delta / delta) / 10,
    } : null,
    releases: releasesKnown ? {
      source: 'registry.npmjs.org',
      prior: sum('prior_releases'),
      current: sum('current_releases'),
      matched_non_release_days: quiet.length,
      matched_non_release_delta: quiet.length ? quiet.reduce((s, d) => s + d.delta, 0) : null,
    } : null,
    pairs,
  };
}

export function downloadVerification(p, v, start, end) {
  const same = v && v.start === start && v.end === end;
  const comparable = p.status === 'ok' || p.status === 'duplicate';
  const metric = (source, observed, catalog) => {
    const valid = same && Number.isSafeInteger(observed) && observed >= 0;
    return {
      source,
      checked: valid ? observed : null,
      checked_minus_catalog: valid && comparable && Number.isFinite(catalog) ? observed - catalog : null,
    };
  };
  return {
    status: same ? v.status || 'checked' : 'not_checked',
    checked_at: same ? v.checkedAt ?? null : null,
    catalog_comparable: comparable,
    npm: metric('api.npmjs.org', v?.npm, p.dlNpm),
    mirror: metric('registry.npmmirror.com', v?.mirror, p.dlMirror),
  };
}
