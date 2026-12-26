import { parseSemver, parseRange, satisfiesRange } from './semver.mjs';

const day = 86400000;
const lower = v => String(v || '').trim().toLowerCase();
const dateMs = s => /^\d{4}-\d\d-\d\d$/.test(s) ? Date.parse(s + 'T00:00:00Z') : NaN;
const share = (n, d) => d ? Math.round(n * 10000 / d) / 100 : null;
const ownerId = s => lower(s) === 'unknown' ? '' : lower(s);

// A catalog key can change on rename. A version comparison requires the
// same catalog owner AND the same fully scoped npm name at both endpoints.
export function compareOwners(baseline, plugins, currentDate) {
  const owners = new Map();
  for (const p of plugins) {
    const id = ownerId(p.owner);
    if (!id) continue;
    if (!owners.has(id)) owners.set(id, { keys: new Set(), versions: new Map() });
    const { keys, versions } = owners.get(id);
    keys.add(id + '/' + lower(p.name));
    const pkg = lower(p.npm), v = String(p.version || '').trim();
    if (pkg && v) versions.set(pkg, versions.has(pkg) && versions.get(pkg) !== v ? null : v);
  }
  const cohort = Object.entries(baseline?.owners || {}).filter(([id]) => ownerId(id));
  let present = 0, net = 0, newKey = 0, comparable = 0, changed = 0, either = 0, total = 0, survived = 0;
  for (const [id, rows] of cohort) {
    const before = new Set(rows.map(r => lower(r[0])));
    total += before.size;
    const curr = owners.get(ownerId(id));
    if (!curr) continue;
    present++;
    survived += [...before].filter(key => curr.keys.has(key)).length;
    const more = curr.keys.size > before.size;
    if (more) net++;
    if ([...curr.keys].some(k => !before.has(k))) newKey++;
    const previous = new Map();
    for (const [, name, version] of rows) {
      const pkg = lower(name), v = String(version || '').trim();
      if (pkg && v) previous.set(pkg, previous.has(pkg) && previous.get(pkg) !== v ? null : v);
    }
    const pairs = [...previous].filter(([pkg, old]) => old && curr.versions.get(pkg));
    if (pairs.length) comparable++;
    const diff = pairs.some(([pkg, old]) => old !== curr.versions.get(pkg));
    if (diff) changed++;
    if (more || diff) either++;
  }
  const n = cohort.length;
  return {
    baseline_date: baseline?.date || null, current_date: currentDate, oct22_owners_total: n,
    still_present_owners: present, still_present_pct: share(present, n),
    net_growth_owners: net, new_key_owners: newKey,
    comparable_version_owners: comparable, changed_version_pct_of_comparable: share(changed, comparable),
    // Retained v1 aliases. Percentages on these fields use all baseline accounts.
    shipped_new_plugin_owners: net, shipped_new_plugin_pct: share(net, n),
    bumped_version_owners: changed, bumped_version_pct: share(changed, n),
    active_retained_owners: either, active_retained_pct: share(either, n),
    oct22_plugins_total: total, oct22_plugins_survived: survived, plugin_survival_pct: share(survived, total),
    definitions: {
      shipped_new_plugin_owners: 'Net increase in number of distinct catalog keys',
      new_key_owners: 'At least one new owner/name key, including possible renames',
      bumped_version_owners: 'Version differs for the same owner and npm name with two known versions',
      active_retained_owners: 'Union of net increase and observed version change. Activity outside the catalog is unknown.',
    },
  };
}

export function hostTargets(releases) {
  const chosen = new Map();
  for (const r of [...releases].sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))) {
    if (!Number.isFinite(Date.parse(r.published_at))) continue;
    const version = String(r.tag_name || '').replace(/^dsh-v?/, '');
    const v = parseSemver(version);
    if (!v) continue;
    const channel = v.prerelease.length ? String(v.prerelease[0]).toLowerCase() : 'stable';
    if (!['stable', 'rc', 'alpha'].includes(channel) || chosen.has(channel)) continue;
    chosen.set(channel, { channel, version, tag: r.tag_name, published_at: r.published_at });
  }
  // Keep experimental hosts separate even when their release is newer.
  return [...chosen.values()].sort((a, b) => Number(a.channel === 'alpha') - Number(b.channel === 'alpha'));
}

export function declaration(engine, version) {
  if (engine == null || engine === '') return 'undeclared';
  const range = parseRange(engine);
  if (!range || !parseSemver(version)) return 'unparsed';
  return satisfiesRange(version, range, { includePrerelease: true }) ? 'matches' : 'excludes';
}

// Sparse index snapshots. An empty row after the day index marks a removal.
// A same-date rerun replaces the prior observation, including removed rows.
export function updateContinuity(history, date, entries, kind = 'index') {
  if (!Number.isFinite(dateMs(date))) throw new Error('Invalid observation date');
  const h = history ?? { schema_version: 1, dates: [], kinds: [], changes: [] };
  if (h.schema_version !== 1 || h.dates.at(-1) > date) throw new Error('Unexpected continuity archive or date order');
  if (h.dates.at(-1) === date) {
    h.dates.pop();
    h.kinds.pop();
    for (const [, events] of h.changes) if (events.at(-1)?.[0] === h.dates.length) events.pop();
  }
  const idx = h.dates.length;
  h.dates.push(date);
  h.kinds.push(kind);
  const changes = new Map(h.changes), seen = new Set();
  for (const p of entries) {
    const pkg = lower(p.name);
    if (!pkg || seen.has(pkg)) continue;
    seen.add(pkg);
    const list = changes.get(pkg) || [];
    const row = [idx, ownerId(p.owner), p.version || '', p.engine || '', p.pubDate || ''];
    const last = list.at(-1);
    if (!last || row.slice(1).some((v, i) => v !== last[i + 1])) list.push(row);
    changes.set(pkg, list);
  }
  for (const [pkg, list] of changes) {
    if (!list.length) changes.delete(pkg);
    else if (!seen.has(pkg) && list.at(-1).length > 1) list.push([idx]);
  }
  h.changes = [...changes].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return h;
}

// A historical directory snapshot can seed a pre-upgrade baseline. Only
// packages with affirmative index evidence are included and labelled as such.
export function priorEntries(coords) {
  return coords.rows.filter(r => r[2] && (r[10] || r[11])).map(r => ({
    name: r[2] === '=' ? r[0] : r[2], owner: r[1], version: r[8], engine: r[10],
    pubDate: r[11]?.length === 6 ? '20' + r[11].slice(0, 2) + '-' + r[11].slice(2, 4) + '-' + r[11].slice(4) : '',
  }));
}

export function summarizeHosts(history, releases) {
  const { dates, kinds, changes } = history;
  const targets = hostTargets(releases);
  return targets.map(target => {
    const base = dates.findLastIndex(d => d < target.published_at.slice(0, 10));
    const lookup = new Map();
    const count = () => ({ total: 0, matches: 0, excludes: 0, undeclared: 0, unparsed: 0, missing: 0, runtime_passed: null });
    const now = count();
    const points = base < 0 ? [] : dates.slice(base).map(date => ({ date, ...count() }));
    function add(group, row) {
      group.total++;
      if (!row || row.length < 2) { group.missing++; return; }
      const engine = row[3];
      if (!lookup.has(engine)) lookup.set(engine, declaration(engine, target.version));
      group[lookup.get(engine)]++;
    }
    for (const [, events] of changes) {
      const latest = events.at(-1);
      if (latest.length > 1) add(now, latest);
      if (base < 0) continue;
      let idx = events.findLastIndex(r => r[0] <= base);
      if (idx < 0 || events[idx].length < 2) continue;
      for (let i = 0; i < points.length; i++) {
        if (events[idx + 1]?.[0] === base + i) idx++;
        add(points[i], events[idx]);
      }
    }
    return {
      ...target, now, baseline: dates[base] || null, baseline_source: kinds[base] || null,
      frozen: points, runtime_evidence: 'unknown',
    };
  });
}

// Only count publication dates actually seen on an index snapshot. D0 is
// the first observed publication since tracking began, not lifetime debut.
// Fully observed D8–30 windows are disjoint from pending and missing windows.
export function repeatPublishers(history) {
  const { dates, changes, kinds } = history;
  const observed = new Set(dates.filter((d, i) => kinds[i] === 'index'));
  const start = [...observed][0], end = dates.at(-1);
  const byOwner = new Map();
  for (const [, rows] of changes) {
    for (const [idx, owner, version, , pub] of rows) {
      if (!owner || !version || !start || !Number.isFinite(dateMs(pub)) || pub < start || pub > dates[idx]) continue;
      if (!byOwner.has(owner)) byOwner.set(owner, new Set());
      byOwner.get(owner).add(pub);
    }
  }
  const groups = new Map();
  for (const events of byOwner.values()) {
    const first = [...events].sort()[0], key = first.slice(0, 7);
    if (!groups.has(key)) groups.set(key, { month: key, eligible: 0, repeated: 0, pending: 0, incomplete: 0 });
    const group = groups.get(key);
    const dt = offset => new Date(dateMs(first) + day * offset).toISOString().slice(0, 10);
    if (dt(30) >= end) { group.pending++; continue; }
    // Require day-close observations (the following day's snapshot) for all 23 days.
    if (Array.from({ length: 23 }, (_, n) => n + 9).some(n => !observed.has(dt(n)))) {
      group.incomplete++;
      continue;
    }
    group.eligible++;
    if ([...events].some(date => date >= dt(8) && date <= dt(30))) group.repeated++;
  }
  return {
    start: start || null, as_of: end, observation_days: observed.size,
    basis: 'First observed npm publication per catalog owner since tracking began (D0). Another observed publication on D8–30. Daily snapshots can miss intervening releases.',
    months: [...groups.values()].sort((a, b) => b.month.localeCompare(a.month)).map(g => ({
      ...g, repeated_pct: share(g.repeated, g.eligible),
    })),
  };
}

export function halfRequests(items, metric) {
  const owners = new Map();
  let total = 0, unknown = 0;
  for (const p of items) {
    const id = ownerId(p.owner);
    total += p[metric];
    if (!id) { unknown += p[metric]; continue; }
    owners.set(id, (owners.get(id) || 0) + p[metric]);
  }
  const sorted = [...owners.values()].sort((a, b) => b - a);
  let sum = 0, n = 0;
  while (sum * 2 < total && n < sorted.length) sum += sorted[n++];
  const valid = total > 0 && sum * 2 >= total;
  return { owners: owners.size, minimum: valid ? n : null, requests: valid ? sum : null, total, unknown_owner_requests: unknown };
}

export function rankedVisibility(items, end) {
  const groups = [
    ['0-7d', '收录 0–7 天', '0–7d'], ['8-30d', '收录 8–30 天', '8–30d'],
    ['31-60d', '收录 31–60 天', '31–60d'], ['60d+', '收录超过 60 天', '>60d'],
  ];
  const buckets = groups.map(() => []);
  const anchor = dateMs(end), threshold = 500;
  for (const p of items) {
    const age = (anchor - dateMs(p.added)) / day;
    if (age >= 0) buckets[age <= 7 ? 0 : age <= 30 ? 1 : age <= 60 ? 2 : 3].push(p.dlMirror);
  }
  const over = list => list.filter(v => v >= threshold).length;
  const count = over(items.map(p => p.dlMirror));
  return {
    threshold, tracked_npm: items.length, effective_plugins_count: count, effective_plugins_pct: share(count, items.length),
    age_as_of: end, age_unknown_or_future: items.length - buckets.reduce((s, b) => s + b.length, 0),
    cohorts: groups.map(([id, label_zh, label_en], i) => {
      const a = buckets[i].sort((a, b) => a - b), n = a.length;
      return { id, label_zh, label_en, total: n, median_mirror: n ? (a[Math.floor((n - 1) / 2)] + a[Math.floor(n / 2)]) / 2 : null,
        over_threshold: over(a), over_threshold_pct: share(over(a), n) };
    }),
  };
}

// Reused in the offline browser. Unknown / future publication dates do not
// enter either group; a 14-day inclusive window covers offsets 0 through 13.
export function releaseWindow(items, asOf) {
  const ms = Date.parse(asOf + 'T00:00:00Z');
  const recent = [], older = [], unknown = [];
  for (const p of items) {
    const age = (ms - Date.parse((p.pubDate || '') + 'T00:00:00Z')) / 86400000;
    if (!p.pubDate || !Number.isFinite(age) || age < 0) unknown.push(p);
    else if (age < 14) recent.push(p);
    else older.push(p);
  }
  return { recent, older, unknown, known: recent.length + older.length };
}

export function ecosystemInsights(universe, data, tasks) {
  const end = data.meta.downloads_window.end;
  const snapshot = data.meta.snapshot_date;
  const byCat = new Map();
  const both = rows => ({ dlNpm: halfRequests(rows, 'dlNpm'), dlMirror: halfRequests(rows, 'dlMirror') });
  for (const p of universe) {
    const k = p.ambiguous ? '~' : p.cat;
    if (!byCat.has(k)) byCat.set(k, []);
    byCat.get(k).push(p);
  }
  const concentration = { ...both(universe), categories: [...byCat].filter(([id]) => id !== '~')
    .map(([id, rows]) => ({ id, packages: rows.length, ...both(rows) })).sort((a, b) => b.packages - a.packages) };

  const hosts = data.compatibility.hosts || [];
  const selected = hosts.find(h => h.channel !== 'alpha');
  const group = new Map(), ranges = new Map();
  const missing = new Set(data.compatibility.missing_index || []);
  function status(p) {
    if (!selected || missing.has(p.npmLower)) return 'missing';
    if (!ranges.has(p.engine)) ranges.set(p.engine, declaration(p.engine, selected.version));
    return ranges.get(p.engine);
  }
  const candidates = new Map();
  for (const p of universe) {
    if (!p.primary || !Object.hasOwn(tasks, p.primary) || tasks[p.primary].axis === 'channel' || p.ai?.method === 'pending') continue;
    const id = p.primary;
    if (!group.has(id)) group.set(id, []);
    group.get(id).push(p);
    if (status(p) !== 'matches' || !ownerId(p.owner)) continue;
    if (!candidates.has(id)) candidates.set(id, new Map());
    candidates.get(id).set(ownerId(p.owner), p.npm);
  }
  const tracks = [...group.entries()].map(([id, pkgs]) => ({
    id, packages: pkgs.length, matched_owners: selected ? candidates.get(id)?.size || 0 : null,
    examples: [...(candidates.get(id)?.values() || [])].slice(0, 2), runtime_verified_owners: null,
  })).sort((a, b) => a.matched_owners - b.matched_owners || b.packages - a.packages);
  const alternatives = {
    target: selected?.version || null, tracks, total_tracks: tracks.length,
    with_alternatives: selected ? tracks.filter(t => t.matched_owners >= 2).length : null,
    classified_packages: tracks.reduce((n, t) => n + t.packages, 0), universe: universe.length,
    runtime_verified_tracks: null,
  };
  const ordered = [...universe].sort((a, b) => b.dlNpm - a.dlNpm || b.stars - a.stars || a.npm.localeCompare(b.npm));
  const top = ordered.slice(0, 100);
  const age = p => (dateMs(end) - dateMs(p.added)) / day;
  const topWindow = releaseWindow(top, snapshot);
  const mature = universe.filter(p => age(p) >= 30), window = releaseWindow(mature, snapshot);
  const reached = rows => {
    const hits = rows.filter(p => p.dlMirror >= 500).length;
    return { n: rows.length, over: hits, pct: share(hits, rows.length) };
  };
  const ratio = (a, b) => a.n && b.over ? Math.round(10 * (a.over / a.n) / (b.over / b.n)) / 10 : null;
  const recent = reached(window.recent), older = reached(window.older);
  const explicit = reached(universe.filter(p => p.compat === 'explicit_03x'));
  const nonexplicit = reached(universe.filter(p => p.compat !== 'explicit_03x'));
  const undeclared = reached(universe.filter(p => !p.engine && !missing.has(p.npmLower)));
  const matches = reached(universe.filter(p => status(p) === 'matches'));
  const winners = {
    ranked_total: universe.length, age_as_of: end, publication_as_of: snapshot,
    top_count: top.length, latecomers_in_top100: top.filter(p => age(p) >= 0 && age(p) < 50).length,
    updated_14d_in_top100_pct: share(topWindow.recent.length, topWindow.known),
    top_updated: topWindow.recent.length, top_publication_known: topWindow.known,
    mature_30d: { recent, older, unknown: window.unknown.length, total: mature.length },
    update_multiplier: ratio(recent, older), declared_match: matches, undeclared,
    compat_03x_rate: explicit.pct, compat_non03x_rate: nonexplicit.pct,
    compat_multiplier: ratio(explicit, nonexplicit),
    compat_non03x_definition: 'All packages outside the explicit 0.3 family, including other declarations',
  };
  return { concentration, alternatives, winners, visibility: rankedVisibility(universe, end) };
}

// One character per directory row and target. Do the semver work at build
// time and reuse the result before and after the search index is hydrated.
export function hostMatrix(rows, hosts=[]) {
  return hosts.map(({version,channel}) => {
    const symbols = {matches:'+',excludes:'-',undeclared:'?',unparsed:'!'};
    const memo=new Map();
    const codes=rows.map(row=>{
      const engine=row[10];
      if(!memo.has(engine)) memo.set(engine,symbols[declaration(engine,version)]);
      return memo.get(engine);
    }).join('');
    return {version,channel,codes};
  });
}
export function packageDeclarations(matrix, index) {
  const states={'+':'matches','-':'excludes','?':'undeclared','!':'unparsed'};
  return matrix.map(({version,channel,codes})=>({
    version, channel, declaration:states[codes[index]] || 'unparsed', runtime_passed:null
  }));
}
