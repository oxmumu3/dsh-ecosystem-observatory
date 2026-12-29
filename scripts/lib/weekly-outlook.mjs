import { trackGrowth, growthSummary } from './track-growth.mjs';
import { weeklyEvidence } from './evidence.mjs';
import { isIsoDate } from './utils.mjs';

// Keep catalog dates, rolling totals and daily registry evidence separate.
// Input packages have passed makeUniverse. Use the snapshot's primary jobs
// so that a private reclassification cannot alter another reader's briefing.
export function weeklyOutlook(universe, rankBase, data, tasks, verification = {}) {
  const { snapshot_date: snapshot, plugins_updated: catalog, downloads_window: window } = data.meta;
  const add = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
  const ordered = [...universe].sort((a, b) => b.dlNpm - a.dlNpm || b.stars - a.stars || a.npm.localeCompare(b.npm, 'en'));
  const ref = p => p ? { key: p.key, npm: p.npm } : null;
  const old = rankBase?.catalogDate;
  let new_listings = null;
  if (isIsoDate(catalog) && isIsoDate(old) && old < catalog) {
    // Never call an old package with recovered metrics newly listed.
    const from = old < add(catalog, -6) ? add(catalog, -6) : add(old, 1);
    const rows = ordered.filter(p => p.rankPoint === 'new' && isIsoDate(p.added) && p.added >= from && p.added <= catalog);
    const top = rows[0];
    new_listings = { from, through: catalog, baseline_catalog: old, count: rows.length,
      example: top ? { ...ref(top), added: top.added, npm_30d: top.dlNpm } : null };
  }

  const matched = trackGrowth(ordered, rankBase, window, 'npm3k');
  const classified = ordered.filter(p => p.primary && Object.hasOwn(tasks, p.primary) &&
    tasks[p.primary].axis !== 'channel' && p.ai?.method !== 'pending');
  const groups = Object.entries(Object.groupBy(classified, p => p.primary));
  const title = id => ({ id, zh: tasks[id].zh || id, en: tasks[id].en || id });
  const moves = groups.map(([id, pkgs]) => ({ ...title(id), ...trackGrowth(pkgs, rankBase, window, 'npm3k') }));
  const widespread = moves.filter(g => !g.small_sample && g.delta > 0)
    .sort((a, b) => b.up / b.paired - a.up / a.paired || b.paired - a.paired || a.id.localeCompare(b.id, 'en'));
  const breadth = { ...growthSummary(moves), classified: classified.length, example: widespread[0] ?? null };

  const top = ordered.slice(0, 100);
  const releases = { top: top.length, checked: 0, repeated: null, example: null,
    from: add(window.end, -13), split: add(window.end, -6), through: window.end };
  for (const p of top) {
    const v = verification[p.npm];
    if (v?.start !== window.start || v.end !== window.end) continue;
    const pair = weeklyEvidence(v, window.end)?.releases;
    if (!pair) continue;
    ++releases.checked;
    releases.repeated ??= 0;
    if (pair.prior > 0 && pair.current > 0) {
      ++releases.repeated;
      releases.example ??= { ...ref(p), prior: pair.prior, current: pair.current };
    }
  }

  const target = data.compatibility?.hosts?.find(h => h.version && h.channel !== 'alpha');
  const missing = new Set(data.compatibility?.missing_index || []);
  let coverage = null;
  if (target && groups.length) {
    const counts = groups.map(([id, list]) => {
      const owners = new Map();
      for (const p of list) {
        const owner = p.owner?.trim().toLowerCase();
        if (!owner || owner === 'unknown' || owners.has(owner) || missing.has(p.npm.toLowerCase())) continue;
        if (p.host_declarations?.some(h => h.version === target.version && h.declaration === 'matches'))
          owners.set(owner, ref(p));
      }
      return { ...title(id), owners: owners.size, total: list.length, packages: [...owners.values()].slice(0, 2) };
    }).sort((a, b) => a.owners - b.owners || b.total - a.total || a.id.localeCompare(b.id, 'en'));
    coverage = { version: target.version, channel: target.channel, tracks: groups.length,
      alternatives: counts.filter(t => t.owners >= 2).length, example: counts[0], runtime_verified: null };
  }
  return { snapshot, catalog, window, total: universe.length, new_listings, matched, breadth, releases, coverage };
}

// Inlined verbatim on web and offline. Escape catalog text, including link keys.
export function renderOutlook(report, tr, esc) {
  if (!report) return '';
  const { matched: m, new_listings: n, breadth: b, releases: r, coverage: c } = report;
  const f = n => n.toLocaleString('en-US');
  const link = p => p ? `<button type="button" class="link10" data-select-plugin="${esc(p.key)}">${esc(p.npm)}</button>` : '';
  const track = t => `<button type="button" class="link10" data-outlook-track="${esc(t.id)}">${esc(tr(t.zh, t.en))}</button>`;
  const line = (label, title, note) => `<li><span>${label}</span><div><strong>${title}</strong><p>${note}</p></div></li>`;
  const gap = (label, note) => line(label, tr('证据不足', 'Insufficient evidence'), note);
  const dates = (x, y) => esc(x + ' – ' + y);
  const listing = tr('新收录', 'New listings');
  const change = tr('同批变化', 'Matched trend');
  const focus = tr('上涨范围', 'Breadth');
  const publish = tr('连续发版', 'Releases');
  const host = tr('版本声明', 'Host range');
  const g = b.example;
  const t = c?.example;
  const total = f(report.total);
  const v = c && esc(c.version);
  const traffic = m.pct == null || (m.pct === 0 && m.delta !== 0)
    ? (m.delta > 0 ? '+' : '') + f(m.delta ?? 0) + tr(' 次', ' requests')
    : (m.pct > 0 ? '+' : '') + m.pct.toFixed(1) + '%';
  return `<section class="card outlook23">
    <header><h3>${tr('生态周报', 'Ecosystem weekly')}</h3>
      <span>${tr('快照','Snapshot')} ${esc(report.snapshot)} · ${tr('目录请求含更新与自动任务','Requests include updates and automation')}</span></header>
    <ol>
      ${n ? line(listing,
        tr(`${total} 款可比包中，${f(n.count)} 款新收录`, `${f(n.count)} newly listed among ${total} comparable packages`),
        dates(n.from, n.through) + ' · ' + tr('按目录收录日，对照上期排除恢复可比的旧包。', 'Listing dates exclude previously listed packages with restored data. ') +
          (n.example ? tr('其中本期 npm 请求最多的是 ', 'Most npm requests in this set: ') + link(n.example) : ''))
        : gap(listing, tr('缺少不同日期的目录对照。', 'Distinct catalog dates are unavailable.'))}
      ${m.status === 'ok' ? line(change,
        tr(`npm 请求 ${traffic}，${f(m.up)}/${f(m.paired)} 款上涨，${f(m.down)} 款下降`,
          `npm requests ${traffic}, ${f(m.up)}/${f(m.paired)} up, ${f(m.down)} down`),
        m.windows.map(w => dates(...w)).join(' / ') + ' UTC · ' +
        tr(`两个 30 天窗口重叠 ${m.overlap_days} 天。下方方向对照沿用同一窗口。`,
          `30-day windows overlap by ${m.overlap_days} days. The comparison below uses the same windows.`))
        : gap(change, tr('需两期不同的完整窗口和同一批可比包。','Two distinct windows and matched packages are required.'))}
      ${b.eligible ? line(focus,
        tr(`${b.eligible} 个方向中 ${b.growing} 个 npm 请求上涨，去掉各自增量最大的一款后 ${b.flips} 个转跌`,
          `${b.growing}/${b.eligible} groups grew on npm, ${b.flips} fell after removing their biggest gainer`),
        tr(`已分类 ${f(b.classified)}/${total} 款。每组同批至少 30 款。`,
          `${f(b.classified)}/${total} classified. At least 30 matched packages per group. `) +
        (g ? tr('增长方向中上涨占比最高的一个为 ', 'A group with the widest gains: ') + track(g) +
           tr(`，${g.up}/${g.paired} 款上涨。`, ` · ${g.up}/${g.paired} up.`) : ''))
        : gap(focus, tr('暂无同批至少 30 款且有对照期的方向。','No group has 30 or more matched observations.'))}
      ${r.checked ? line(publish,
        tr(`npm 前 ${r.top} 款中，${r.checked} 款记录完整，${r.repeated} 款连续两周有发版`,
           `Of the top ${r.top} on npm, ${r.checked} had complete records and ${r.repeated} released in both weeks`),
        dates(r.from, r.through) + ' UTC · ' + (r.example ? link(r.example) +
          tr(` 前后两周分别发布 ${r.example.prior}、${r.example.current} 版。`,
             ` released ${r.example.prior} then ${r.example.current} versions.`) : tr('仅计有逐日记录的包。','Verified packages only.')))
        : gap(publish, tr('头部包缺少两周连续的逐日发版记录。','Two complete weeks of release records are missing.'))}
      ${t ? line(host,
        tr(`${c.alternatives}/${c.tracks} 个已分类方向有至少两个账号声明覆盖 ${v}`,
           `${c.alternatives}/${c.tracks} classified groups have two or more accounts declaring support for ${v}`),
        tr('按快照日期，覆盖账号最少的方向之一是 ', 'At snapshot time, one of the least covered groups was ') +
        track(t) + tr(`，${t.total} 款中有 ${t.owners} 个账号声明覆盖。运行情况未测。`,
          ` · ${t.owners} matching accounts across ${t.total} packages. Runtime untested. `) + t.packages.map(link).join(' · '))
        : gap(host, tr('缺少非实验版目标或已分类的主任务。','No non-alpha target or classified tasks.'))}
    </ol></section>`;
}
