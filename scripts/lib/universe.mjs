// Normalize a download observation before using it in any cross-package comparison.
export function observations(plugins, window) {
  const result = new Map();
  const valid = (n) => Number.isSafeInteger(n) && n >= 0;
  for (const p of plugins) {
    const key = ((p.owner?.trim() || 'unknown') + '/' + p.name.trim()).toLowerCase();
    const npm = p.downloadsNpm,
      mirror = p.downloadsNpmmirror;
    const dated = p.downloadsStart === window.start && p.downloadsEnd === window.end;
    const sumOk = valid(npm) && valid(mirror) && p.downloads === npm + mirror;
    const status = !p.npm
      ? 'none'
      : !valid(npm) || !valid(mirror)
        ? 'missing'
        : !dated
          ? 'stale'
          : !sumOk
            ? 'invalid'
            : 'ok';
    result.set(key, [valid(npm) ? npm : null, status, dated ? null : p.downloadsEnd || null]);
  }
  return result;
}

// Rows with conflicting category assignments are kept once globally, outside category ranks.
export function makeUniverse(items) {
  const groups = new Map();
  for (const p of items) {
    if (p.status !== 'ok') continue;
    if (!groups.has(p.npmLower)) groups.set(p.npmLower, []);
    groups.get(p.npmLower).push(p);
  }
  const universe = [];
  for (const group of groups.values()) {
    const first = group[0];
    if (group.length > 1) {
      if (group.some((p) => first.dlNpm !== p.dlNpm || first.dlMirror !== p.dlMirror)) {
        for (const row of group) row.status = 'conflict';
        continue;
      }
      const ambiguous = group.some((p) => first.cat !== p.cat);
      for (const row of group) {
        if (ambiguous) row.ambiguous = true;
        if (row !== first) row.status = 'duplicate';
      }
    }
    universe.push(first);
  }
  return universe;
}

export function findPlugins(items, query, limit = 12) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const author = q.startsWith('@') && !q.split(/\s/)[0].includes('/');
  const parts = q.split(/\s+/);
  const owner = author ? parts.shift().slice(1) : '';
  const hits = [];
  for (const p of items) {
    let w = 0;
    if (author) {
      if (!owner || !p.ownerLower.startsWith(owner)) continue;
      w = p.ownerLower === owner ? 1800 : 1000;
    }
    if (q === p.npmLower || q === p.key) w = 5000;
    else if (p.titleLower && (p.titleLower === q || p.titleLower.startsWith(q + ' '))) w = 4400;
    else if (q === p.nameLower) w = 4200;
    else if (p.npmLower.startsWith(q) || p.nameLower.startsWith(q)) w = 3600;
    else {
      if (!parts.every((k) => p.hay.includes(k))) continue;
      if (parts.length) w += parts.every((k) => p.identity.includes(k)) ? 1600 : 400;
      if (p.titleLower?.includes(q)) w += 600;
    }
    hits.push([w, p]);
  }
  hits.sort((a, b) => b[0] - a[0] || (b[1].dlNpm ?? -1) - (a[1].dlNpm ?? -1) || b[1].stars - a[1].stars);
  return hits.slice(0, limit).map((a) => a[1]);
}
