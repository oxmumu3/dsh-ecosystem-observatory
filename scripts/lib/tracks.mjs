// Serialized into the static dashboard using Function#toString. Keep helpers in this scope.
export function createTracks({ items, tasks, storage }) {
  const storageKey = 'dsh_obs_tracks_v1';
  const byKey = new Map(items.map((p) => [p.key, p]));
  const known = new Set(Object.keys(tasks));
  // A delivery channel such as mobile handoff is never a product's primary job.
  // Older personal edits may list a channel first. Keep their saved order intact.
  const channel = (id) => tasks[id]?.axis === 'channel';
  const primary = (ids) => ids.find((id) => !channel(id)) || null;
  const npmName = (p) => (p.npm || '').trim().toLowerCase();
  const repo = (p) => {
    const match = p.url?.match(/^(?:git\+)?(?:https?:\/\/|git@)([^:/?#]+)[/:]([^/?#]+)\/([^/?#]+)/i);
    const base = match ? match.slice(1).join('/') : 'github.com/' + p.key.split('#')[0];
    return base.toLowerCase().replace(/\.git$/, '');
  };
  const validIds = (ids) =>
    Array.isArray(ids) &&
    ids.length <= 3 &&
    new Set(ids).size === ids.length &&
    [...ids].every((id) => known.has(id));
  const exactFields = (value, names) =>
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === names.length &&
    names.every((field) => Object.hasOwn(value, field));

  // Only public identity fields and ordered task IDs ever cross the storage boundary.
  // A user can explicitly choose [] to keep an entry unclassified across model updates.
  function decode(data, strict) {
    if (!exactFields(data, ['schema', 'changes']) || data.schema !== 1 || !Array.isArray(data.changes))
      return null;
    const decoded = new Map();
    for (const row of data.changes) {
      const p = byKey.get(row?.key);
      if (
        !p ||
        !exactFields(row, ['key', 'npm', 'repo', 'tasks']) ||
        decoded.has(row.key) ||
        row.npm !== npmName(p) ||
        row.repo !== repo(p) ||
        !validIds(row.tasks)
      ) {
        // Stale local records must not block unrelated corrections. Imports are atomic.
        if (strict) return null;
        continue;
      }
      decoded.set(row.key, [...row.tasks]);
    }
    return decoded;
  }
  function read() {
    if (!storage) return null;
    try {
      const raw = storage.getItem(storageKey);
      return raw == null ? new Map() : decode(JSON.parse(raw), false) || new Map();
    } catch {
      return null;
    }
  }
  let edits = read() || new Map();
  function exportData() {
    return {
      schema: 1,
      changes: [...edits].map(([key, ids]) => {
        const p = byKey.get(key);
        return { key, npm: npmName(p), repo: repo(p), tasks: [...ids] };
      }),
    };
  }
  function project(p) {
    const auto = validIds(p.ai?.tasks) ? p.ai.tasks : [];
    p.tasks = [...(edits.get(p.key) ?? auto)];
    p.primary = primary(p.tasks);
    p.hay = [p.identity, p.desc, p.descEn, p.cat, ...p.tasks.flatMap((id) => [tasks[id].zh, tasks[id].en])]
      .join(' ')
      .toLowerCase();
  }
  items.forEach(project);

  // Re-read before writing so another tab's changes survive. Keep failed writes
  // in this session, including pending resets, and retry them with the next edit.
  const pending = new Map();
  function update(changes) {
    const saved = read();
    const touched = new Set(edits.keys());
    for (const [key, ids] of changes) pending.set(key, ids);
    if (saved) edits = saved;
    for (const [key, ids] of pending) {
      if (ids === null) edits.delete(key);
      else edits.set(key, ids);
    }
    for (const key of edits.keys()) touched.add(key);
    for (const key of touched) project(byKey.get(key));
    let persisted = false;
    if (saved) {
      try {
        const json = JSON.stringify(exportData());
        storage.setItem(storageKey, json);
        persisted = storage.getItem(storageKey) === json;
        if (persisted) pending.clear();
      } catch {
        // No durable storage in this context. Surface this to the caller.
      }
    }
    return { ok: true, persisted, count: changes.size };
  }

  // Compare literal excerpts in the chosen task. Chinese bigrams and word
  // overlap break up broad groups without relying on directory or popularity.
  function terms(text) {
    const result = new Set();
    for (const part of text.toLowerCase().match(/\p{Script=Han}+|[a-z0-9]+/gu) || []) {
      if (/^[a-z0-9]/.test(part)) {
        if (part.length > 1 && !['dsh', 'deepseek', 'harness', 'plugin'].includes(part)) result.add(part);
      } else {
        for (let i = 1; i < part.length; i++) result.add(part.slice(i - 1, i + 1));
      }
    }
    return result;
  }
  function excerpt(p, id) {
    const i = p.ai?.tasks?.indexOf(id) ?? -1;
    const quote = i >= 0 && p.ai.evidence?.[i];
    const text = typeof quote === 'string' && quote ? quote : p.desc || p.descEn || '';
    const manual = i < 0;
    return {
      text,
      reason: manual ? ['个人调整', text].filter(Boolean).join(' · ') : text,
      en: manual ? ['Personal edit', text].filter(Boolean).join(' · ') : text,
      score: manual ? null : (p.ai.scores?.[i] ?? null),
    };
  }
  function peers(key, id) {
    const source = byKey.get(key);
    if (!source?.tasks.includes(id)) return [];
    const query = terms(excerpt(source, id).text);
    const seenRepo = new Set([repo(source)]);
    const seenNpm = new Set([npmName(source)]);
    const ranked = [];
    for (const p of items) {
      const index = p.tasks.indexOf(id);
      if (index < 0 || p.key === key) continue;
      const base = repo(p);
      const npm = npmName(p);
      if (seenRepo.has(base) || (npm && seenNpm.has(npm))) continue;
      const { text, reason, en, score } = excerpt(p, id);
      const words = terms(text);
      let shared = 0;
      for (const term of words) if (query.has(term)) shared++;
      const overlap = (2 * shared) / Math.max(1, query.size + words.size);
      const others = p.tasks.filter((task) => task !== id && source.tasks.includes(task)).length;
      const relevance = overlap + 0.15 * others + (index === 0 ? 0.1 : 0);
      ranked.push({ key: p.key, reason, en, base, npm, score, relevance });
    }
    // A blind review or personal correction has no embedding score. Compare
    // scores only if every item in the tied group has a comparable value.
    const unscored = new Set(ranked.filter((r) => r.score === null).map((r) => r.relevance));
    ranked.sort(
      (a, b) =>
        b.relevance - a.relevance ||
        (unscored.has(a.relevance) ? 0 : b.score - a.score) ||
        a.key.localeCompare(b.key, 'en'),
    );
    const result = [];
    for (const { key, reason, en, base, npm } of ranked) {
      if (seenRepo.has(base) || (npm && seenNpm.has(npm))) continue;
      seenRepo.add(base);
      if (npm) seenNpm.add(npm);
      result.push({ key, reason, en });
      if (result.length === 5) break;
    }
    return result;
  }

  function audit(rows) {
    const result = { total: rows.length, analyzed: 0, readmes: 0, versioned: 0, reviewed: 0, unassigned: 0, edits: 0 };
    for (const p of rows) {
      const a = p.ai;
      if (a?.method === 'flash' || a?.method === 'pro') {
        result.analyzed++;
        if (a.method === 'pro') result.reviewed++;
      }
      if (['version', 'branch', 'root', 'npm', 'npm-version'].includes(a?.source)) result.readmes++;
      if (a?.source === 'version' || a?.source === 'npm-version') result.versioned++;
      if (!p.primary) result.unassigned++;
      if (edits.has(p.key)) result.edits++;
    }
    result.pending = rows.length - result.analyzed;
    result.noDoc = rows.length - result.readmes;
    return result;
  }

  // The denominator is the dated, deduplicated npm universe, not the directory.
  // Use exactly the same ordering and competition ranks as the full ranking.
  function sample({ source, universe, id, preference, metric }) {
    const mode = channel(id) ? 'channel'
      : preference === 'primary' || preference === 'all' ? preference
        : source.primary === id ? 'primary' : 'all';
    const inclusive = id ? universe.filter((p) => p.tasks.includes(id)) : [];
    const direct = inclusive.filter((p) => p.primary === id);
    const group = mode === 'primary' ? direct : inclusive;
    const order = [...group].sort((a, b) => b[metric] - a[metric] || a.npm.localeCompare(b.npm));
    let rank = 0;
    let current = null;
    const list = [];
    for (const [index, item] of order.entries()) {
      if (!index || order[index - 1][metric] !== item[metric]) rank = index + 1;
      if (item === source) current = { rank, total: order.length };
      else if (list.length < 5 && npmName(item) !== npmName(source)) {
        list.push({ key: item.key, item, rank, ...excerpt(item, id) });
      }
    }
    const higher = universe.includes(source) ? universe.filter((p) => p[metric] > source[metric]) : null;
    return {
      id, mode, list, rank: current, primaryCount: direct.length, allCount: inclusive.length,
      group: audit(group), pool: audit(universe), higher: higher && audit(higher),
    };
  }

  const invalid = (error) => ({ ok: false, persisted: false, count: 0, error });
  return {
    save(key, ids) {
      if (!byKey.has(key)) return invalid('unknown-plugin');
      if (!validIds(ids)) return invalid('invalid-tasks');
      return update(new Map([[key, [...ids]]]));
    },
    reset(key) {
      if (!byKey.has(key)) return invalid('unknown-plugin');
      return update(new Map([[key, null]]));
    },
    override: (key) => edits.get(key)?.slice() ?? null,
    changes: () => edits.size,
    peers,
    primary,
    channel,
    sample,
    exportData,
    importData(data) {
      // Incoming entries replace these plugins' overrides only. Omitted rows stay intact.
      const changes = decode(data, true);
      return changes ? update(changes) : invalid('invalid-import');
    },
  };
}
