export function renderMacro({
  root,
  items,
  tr,
  esc,
  fmt,
  metric,
  start,
  end,
  activeKey,
  state = {},
  tasks = {},
  creators,
}) {
  // All three panels use the same published snapshot. A single rechecked package
  // must never be compared with several thousand still-unchecked totals.
  if (!root) return;
  const sources = {
    dlNpm: tr('npm 官方源', 'npm registry'),
    dlMirror: tr('镜像站', 'Mirror'),
    dlRaw: tr('两站合计', 'Both sources'),
  };
  if (!Object.hasOwn(sources, metric)) metric = 'dlNpm';
  const label = sources[metric];
  root.dataset.source = metric;

  const pct = (n, total = 1) => {
    if (!total || !Number.isFinite(n)) return '—';
    const value = (100 * n) / total;
    return value > 0 && value < 0.1 ? '&lt;0.1%' : value.toFixed(1) + '%';
  };
  const div = (n, d) => (d ? n / d : null);
  const number = (n) => (Number.isFinite(n) ? fmt(Math.round(n * 10) / 10) : '—');
  const lower = (x) =>
    String(x ?? '')
      .trim()
      .toLowerCase();
  const sum = (list) => list.reduce((s, item) => s + item[metric], 0);
  const ordered = [...items].sort((a, b) => b[metric] - a[metric] || a.npm.localeCompare(b.npm));
  const total = sum(ordered);
  const count = ordered.length;
  const active = ordered.find((p) => p.key === activeKey);
  const byCategory = new Map(),
    byOwner = new Map(),
    shortCounts = new Map(),
    taskCounts = new Map();
  const category = (p) => (p.ambiguous ? '~' : p.cat);
  const catName = (key) => (key === '~' ? tr('多类目', 'Conflicting') : key);
  const shortName = (p) => lower(p.npm).split('/').at(-1);
  function group(map, key, p) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(p);
  }
  for (const p of ordered) {
    group(byCategory, category(p), p);
    if (p.owner) group(byOwner, lower(p.owner), p);
    const short = shortName(p);
    shortCounts.set(short, (shortCounts.get(short) || 0) + 1);
    for (const task of new Set(p.tasks || [])) {
      if (Object.hasOwn(tasks, task)) taskCounts.set(task, (taskCounts.get(task) || 0) + 1);
    }
  }
  const oceanTier = (r) => {
    if (!r || !r.n || !total || !count) return { id: 'balanced', zh: '供需均衡', en: 'Balanced', cls: 'is-bal' };
    const globalMean = total / count;
    const ratio = (r.value / total) / (r.n / count);
    const exRatio = r.tail != null && globalMean > 0 ? r.tail / globalMean : null;
    if (ratio >= 1.35 && (exRatio === null || exRatio < 0.70))
      return { id: 'head_monopoly', zh: '巨头主导', en: 'Head-led', cls: 'is-head' };
    if ((exRatio !== null && exRatio >= 0.70) || (ratio >= 1.15 && r.n < 700 && (exRatio === null || exRatio >= 0.55)))
      return { id: 'blue_gap', zh: '蓝海机会', en: 'Blue ocean', cls: 'is-blue' };
    if (r.n < 30)
      return { id: 'early_niche', zh: '早期细分', en: 'Early niche', cls: 'is-bal' };
    if ((r.n >= 650 && (ratio < 0.85 || (exRatio ?? 0) < 0.50)) || (ratio < 0.65 && (exRatio ?? 0) < 0.45))
      return { id: 'red_crowded', zh: '红海拥挤', en: 'Crowded', cls: 'is-red' };
    return { id: 'balanced', zh: '供需均衡', en: 'Balanced', cls: 'is-bal' };
  };
  const buildGroup = (cat, list, labelText = catName(cat)) => {
    const n = list.length;
    const value = sum(list),
      top = sum(list.slice(0, 3));
    const tail = n > 3 ? (value - top) / (n - 3) : null;
    const g = {
      cat,
      label: labelText,
      n,
      value,
      top,
      mean: value / n,
      median: (list[Math.floor(n / 2)][metric] + list[Math.floor((n - 1) / 2)][metric]) / 2,
      tail,
    };
    g.ocean = cat === '~' ? null : oceanTier(g);
    return g;
  };
  // The source order within each group is descending, just like ordered.
  const categories = [...byCategory].map(([cat, list]) => buildGroup(cat, list, catName(cat)));
  const byPrimaryTask = new Map();
  for (const p of ordered) {
    const pt = p.primary ?? p.tasks?.find((k) => tasks[k]?.axis !== 'channel');
    if (pt && Object.hasOwn(tasks, pt)) group(byPrimaryTask, pt, p);
  }
  const taskGroups = [...byPrimaryTask].map(([tid, list]) =>
    buildGroup(tid, list, tr(tasks[tid].zh, tasks[tid].en)),
  );
  let activeDim = state.supplyDim === 'task' && taskGroups.length >= 2 ? 'task' : 'cat';
  let activeGroups = activeDim === 'task' ? taskGroups : categories;
  const activePrimaryTask = active
    ? (active.primary ?? active.tasks?.find((k) => tasks[k]?.axis !== 'channel'))
    : null;
  const owners = [...byOwner].map(([id, list]) => ({
    id,
    display: list[0].owner,
    n: list.length,
    value: sum(list),
  }));
  function ranked(list, sortKey) {
    let rank = 0;
    return list.map((item, i) => {
      if (!i || list[i - 1][sortKey] !== item[sortKey]) rank = i + 1;
      return { item, rank };
    });
  }
  const titleOf = (p) => p.title || p.display || p.npm;
  const period = `<span class="mx-time">${esc(start)} – ${esc(end)} UTC</span>`;
  const meta = `<div class="mx-context"><strong>${label}</strong>${period}<span>${tr(`${fmt(count)} 个包`, `${fmt(count)} packages`)}</span></div>`;
  const groupTitle = tr('切换全站下载口径', 'Change download source across the dashboard');
  function sourceSwitcher() {
    return `<div class="seg mx-switch" role="group" aria-label="${groupTitle}">${Object.entries(sources)
      .map(
        ([id, name]) =>
          `<button type="button" data-v9-metric="${id}" aria-pressed="${id === metric}" class="${id === metric ? 'active' : ''}">${name}</button>`,
      )
      .join('')}</div>`;
  }
  const options = (list, value) =>
    list
      .map(([k, text]) => `<option value="${esc(k)}"${k === value ? ' selected' : ''}>${esc(text)}</option>`)
      .join('');
  const headings = {
    value: tr('下载次数', 'Downloads'),
    n: tr('包数', 'Packages'),
    median: tr('中位数', 'Median'),
    tail: tr('去前三均值', 'Mean excl. top 3'),
  };
  function renderQuadrant15(groupList, isTask) {
    const pts = groupList.filter((g) => g.cat !== '~' && g.n > 0 && Math.max(g.tail ?? 0, g.median ?? 0) > 0);
    if (pts.length < 4 || !total || !count) return '';
    const yOf = (g) => Math.max(1, g.tail ?? g.median);
    const lxMin = Math.log10(Math.max(1, Math.min(...pts.map((g) => g.n)))) - 0.14;
    const lxMax = Math.log10(Math.max(2, Math.max(...pts.map((g) => g.n)))) + 0.14;
    const lyVals = pts.map((g) => Math.log10(yOf(g)));
    const lyMin = Math.min(...lyVals) - 0.16;
    const lyMax = Math.max(...lyVals) + 0.16;
    const left = 68,
      right = 856,
      top = 28,
      bottom = 256;
    const px = (n) => left + ((Math.log10(Math.max(1, n)) - lxMin) / Math.max(0.1, lxMax - lxMin)) * (right - left);
    const py = (v) => bottom - ((Math.log10(Math.max(1, v)) - lyMin) / Math.max(0.1, lyMax - lyMin)) * (bottom - top);
    const sortedNs = [...pts].map((g) => g.n).sort((a, b) => a - b);
    const midN = sortedNs[Math.floor(sortedNs.length / 2)];
    const globalMean = total / count;
    const refYVal = Math.max(10 ** lyMin, Math.min(10 ** lyMax, globalMean * 0.70));
    const cxMid = px(midN);
    const cyMid = py(refYVal);
    const maxVal = Math.max(...pts.map((g) => g.value), 1);
    const colOf = (id) =>
      id === 'blue_gap'
        ? 'var(--signal-teal)'
        : id === 'red_crowded'
          ? 'var(--signal-amber)'
          : id === 'head_monopoly'
            ? 'var(--muted)'
            : 'var(--signal-blue)';
    const curKey = isTask ? activePrimaryTask : active ? category(active) : null;
    const bubbles = [...pts]
      .sort((a, b) => b.value - a.value)
      .map((g) => {
        const cx = px(g.n);
        const cy = py(yOf(g));
        const r = 6 + 16 * Math.sqrt(g.value / maxVal);
        const isCurrent = curKey && g.cat === curKey;
        const fillCol = colOf(g.ocean?.id);
        const oceanLabel = g.ocean ? tr(g.ocean.zh, g.ocean.en) : '';
        const info = `${g.label} (${oceanLabel})\n${tr('包数', 'Packages')} ${fmt(g.n)} · ${tr('下载', 'Pulls')} ${fmt(g.value)}\n${g.tail != null ? tr('去前三均值', 'Mean ex-top3') : tr('中位数', 'Median')} ${number(yOf(g))}`;
        const attr = isTask ? `data-mx-task="${esc(g.cat)}"` : `data-mx-cat="${esc(g.cat)}"`;
        return { g, cx, cy, r, isCurrent, svg: `<circle class="bub-pt${isCurrent ? ' is-current15' : ''}" ${attr} cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${fillCol}" fill-opacity="${isCurrent ? '0.92' : '0.68'}" stroke="${isCurrent ? 'var(--ink)' : 'var(--sheet)'}" stroke-width="${isCurrent ? '2.2' : '1.4'}" tabindex="0" role="button" data-tip="${esc(info)}" aria-label="${esc(info)}"/>` };
      });
    // Pick high-signal labels and avoid overlaps
    const labelSet = new Set();
    const want = [
      ...bubbles.filter((b) => b.isCurrent),
      ...bubbles.slice(0, 4),
      ...bubbles.filter((b) => b.g.ocean?.id === 'blue_gap').slice(0, 3),
      ...[...bubbles].sort((a, b) => b.g.n - a.g.n).slice(0, 2),
    ];
    for (const b of want) if (labelSet.size < 10) labelSet.add(b.g.cat);
    const placed = [];
    const labelsSvg = [];
    for (const b of bubbles) {
      if (!labelSet.has(b.g.cat)) continue;
      const anchor = b.cx > right - 95 ? 'end' : 'start';
      const lx = anchor === 'end' ? b.cx - b.r - 5 : b.cx + b.r + 5;
      const ly = Math.max(top + 12, Math.min(bottom - 6, b.cy + 4));
      const boxLeft = anchor === 'end' ? lx - 72 : lx;
      if (placed.some((p) => Math.abs(p.x - boxLeft) < 72 && Math.abs(p.y - ly) < 15)) continue;
      placed.push({ x: boxLeft, y: ly });
      const short = Array.from(b.g.label).length > 10 ? Array.from(b.g.label).slice(0, 9).join('') + '…' : b.g.label;
      labelsSvg.push(`<text class="mx-bub-lbl15${b.isCurrent ? ' is-cur' : ''}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${esc(short)}</text>`);
    }
    const xTicks = [...new Set([Math.min(...sortedNs), midN, Math.max(...sortedNs)])];
    const yMinV = Math.min(...pts.map(yOf));
    const yMaxV = Math.max(...pts.map(yOf));
    const yTicks = [yMinV, yMaxV];
    if (Math.abs(py(refYVal) - py(yMinV)) >= 24 && Math.abs(py(refYVal) - py(yMaxV)) >= 24) {
      yTicks.splice(1, 0, refYVal);
    }
    return `<div class="mx-quad-wrap15">
      <div class="mx-quad-head15">
        <span>${tr('红蓝海四象限（横轴：供给包数 · 纵轴：去前三单包均值 · 气泡面积：总下载）', 'Red/Blue Ocean quadrant (X: packages · Y: mean ex-top3 · size: pulls)')}</span>
        <div class="mx-quad-legend15">
          <span><i style="background:var(--signal-teal)"></i>${tr('蓝海机会', 'Blue ocean')}</span>
          <span><i style="background:var(--signal-blue)"></i>${tr('供需均衡 / 早期细分', 'Balanced / Niche')}</span>
          <span><i style="background:var(--muted)"></i>${tr('巨头主导', 'Head-led')}</span>
          <span><i style="background:var(--signal-amber)"></i>${tr('红海拥挤', 'Crowded')}</span>
        </div>
      </div>
      <svg class="mx-quad-svg15" viewBox="0 0 880 306" width="100%" role="img" aria-label="${esc(tr('赛道供需四象限气泡图', 'Supply and demand quadrant chart'))}">
        <rect x="${left}" y="${top}" width="${(cxMid - left).toFixed(1)}" height="${(cyMid - top).toFixed(1)}" fill="var(--tint-teal)" fill-opacity="0.45"/>
        <rect x="${cxMid.toFixed(1)}" y="${cyMid.toFixed(1)}" width="${(right - cxMid).toFixed(1)}" height="${(bottom - cyMid).toFixed(1)}" fill="var(--tint-amber)" fill-opacity="0.38"/>
        <rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" fill="none" stroke="var(--line)" stroke-width="1"/>
        <line x1="${cxMid.toFixed(1)}" y1="${top}" x2="${cxMid.toFixed(1)}" y2="${bottom}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="4 4" stroke-opacity="0.6"/>
        <line x1="${left}" y1="${cyMid.toFixed(1)}" x2="${right}" y2="${cyMid.toFixed(1)}" stroke="var(--muted)" stroke-width="1" stroke-dasharray="4 4" stroke-opacity="0.6"/>
        <text x="${left + 10}" y="${top + 16}" class="mx-q-tag is-teal">${tr('蓝海机会区 · 供给少 / 去头部均值高', 'Blue Ocean · Low supply / high tail mean')}</text>
        <text x="${right - 10}" y="${top + 16}" text-anchor="end" class="mx-q-tag">${tr('高景气主航道', 'High-demand main lane')}</text>
        <text x="${left + 10}" y="${bottom - 8}" class="mx-q-tag">${tr('早期细分利基', 'Early niche')}</text>
        <text x="${right - 10}" y="${bottom - 8}" text-anchor="end" class="mx-q-tag is-amber">${tr('红海拥挤区 · 供给扎堆 / 均值偏低', 'Crowded Red Ocean · High supply / low tail')}</text>
        ${xTicks.map((xv) => `<text x="${px(xv).toFixed(1)}" y="${bottom + 18}" text-anchor="middle" class="axis">${fmt(xv)}</text>`).join('')}
        ${yTicks.map((yv) => `<text x="${left - 8}" y="${(py(yv) + 4).toFixed(1)}" text-anchor="end" class="axis">${fmt(Math.round(yv))}</text>`).join('')}
        <text x="${(left + right) / 2}" y="299" text-anchor="middle" class="axis">${tr('赛道内可比包数量（越靠右越拥挤 · 对数刻度）', 'Comparable packages in track (log scale)')}</text>
        ${bubbles.map((b) => b.svg).join('')}
        ${labelsSvg.join('')}
      </svg>
    </div>`;
  }
  function categoryRows() {
    const sort = state.sort || 'value';
    const isTask = activeDim === 'task';
    const sorted = [...activeGroups].sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1) || a.cat.localeCompare(b.cat));
    const rows = ranked(sorted, sort);
    const shown = state.expanded ? rows : rows.slice(0, 6);
    const pinnedKey = isTask ? activePrimaryTask : active ? category(active) : null;
    const pinned = rows.find((x) => pinnedKey && x.item.cat === pinnedKey);
    if (pinned && !shown.includes(pinned)) shown.push(pinned);
    const maxShare = Math.max(...activeGroups.map((c) => Math.max(div(c.value, total) || 0, c.n / count)), 0.01);
    const pair = (n, d, kind) =>
      `<span class="mx-pair ${kind}" aria-label="${kind === 'mx-dl' ? tr('下载次数占比', 'Share of downloads') : tr('包数占比', 'Share of packages')} ${pct(n, d)}"><i style="width:${((100 * (div(n, d) || 0)) / maxShare).toFixed(3)}%"></i><b>${pct(n, d)}</b></span>`;
    const col = (text, v, cls = '') => `<span class="mx-value ${cls}"><small>${text}</small>${v}</span>`;
    const top3 = tr('前三占比', 'Top 3 share'),
      mean = tr('单包均值', 'Mean');
    const colLabel = isTask ? tr('AI 真实任务赛道', 'Task track') : tr('目录类目', 'Category');
    return `<div class="mx-cat-grid mx-labels"><span>${colLabel}</span><span>${headings.n}</span><span>${headings.value}</span>
      <span class="mx-key">${tr('下载占比 / 包数占比', 'Download / package share')}</span><span>${headings.median}</span><span>${top3}</span><span>${mean}</span><span>${headings.tail}</span></div>
      ${shown
        .map(({ item: r, rank }) => {
          const oceanPill = r.ocean
            ? `<span class="ocean-pill ${r.ocean.cls}">${tr(r.ocean.zh, r.ocean.en)}</span>`
            : '';
          const drillAttr = isTask ? `data-mx-task="${esc(r.cat)}"` : `data-mx-cat="${esc(r.cat)}"`;
          return `<button type="button" class="mx-cat-grid mx-cat${pinned?.item === r ? ' mx-picked' : ''}" ${drillAttr} title="${tr('查看该赛道插件排名', 'See packages in group')}">
        <span class="mx-name"><span class="mx-pos">${r[sort] == null ? '—' : rank}</span><b>${esc(r.label)} ↘</b>${oceanPill}${pinned?.item === r ? `<small>${tr('当前', 'Selected')}</small>` : ''}</span>
        ${col(headings.n, fmt(r.n), 'mx-n')}${col(headings.value, fmt(r.value), 'mx-strong')}
        <span class="mx-pairs">${pair(r.value, total, 'mx-dl')}${pair(r.n, count, 'mx-pkg')}</span>
        ${col(headings.median, number(r.median))}${col(top3, r.n >= 3 ? pct(r.top, r.value) : '—')}${col(mean, number(r.mean))}${col(headings.tail, number(r.tail))}
      </button>`;
        })
        .join('')}
      ${rows.length > 6 ? `<button type="button" class="mx-more" data-mx-action="categories" aria-expanded="${!!state.expanded}">${state.expanded ? tr('收起 ↑', 'Show fewer ↑') : tr(`展开全部 ${fmt(rows.length)} 组 ↓`, `All ${fmt(rows.length)} groups ↓`)}</button>` : ''}`;
  }
  function supply() {
    const statement =
      metric === 'dlRaw'
        ? tr(
            '官方源与镜像站相加，同一用户可能重复下载。',
            'The two registries are added. A user may appear more than once.',
          )
        : metric === 'dlNpm'
          ? tr('只计 npm 官方源，不含镜像站记录。', 'Only npm registry downloads are counted.')
          : tr(
              '只计 npmmirror 镜像站，未扣除自动下载。',
              'Only npmmirror downloads are counted, including automated requests.',
            );
    const dimSeg =
      taskGroups.length >= 2
        ? `<div class="seg mx-dim-seg15" id="mx-dim-seg" role="group" aria-label="${tr('供需分组维度', 'Grouping dimension')}">
            <button type="button" data-mx-dim="cat" aria-pressed="${activeDim === 'cat'}" class="${activeDim === 'cat' ? 'active' : ''}">${tr('目录类目', 'Categories')}</button>
            <button type="button" data-mx-dim="task" aria-pressed="${activeDim === 'task'}" class="${activeDim === 'task' ? 'active' : ''}">${tr('AI 真实任务赛道', 'Task tracks')}</button>
          </div>`
        : '';
    return `<section class="card panel" id="supply">
      <div class="head"><div><h2>${tr('赛道供需与红蓝海定位', 'Category supply vs. demand')}</h2>${meta}${active ? `<p class="mx-anchor"><b>${esc(titleOf(active))}</b> <span>${tr('在本次快照中计入', 'contributes')} <strong>${fmt(active[metric])}</strong> ${tr('次下载', 'downloads')}</span></p>` : ''}</div>${sourceSwitcher()}</div>
      <p class="guide15"><span class="guide-tag15">${tr('怎么看', 'How to read')}</span>${tr('先看气泡位置：左上角是「供给少 + 去前三均值高」的蓝海机会区，右下角是红海拥挤区；点击任意气泡或表格行即可直钻淘金榜。', 'Top-left bubbles mark blue oceans (low supply, strong ex-top-3 mean); bottom-right marks crowded red oceans. Click any bubble or row to filter the explorer below.')}</p>
      <div class="mx-toolbar"><div class="row">${dimSeg}<span class="mx-legend"><span class="mx-dl">${tr('下载占比', 'Download share')}</span><span class="mx-pkg">${tr('包数占比', 'Package share')}</span></span></div>
        <label>${tr('排序', 'Sort')} <select id="mx-cat-sort">${options(Object.entries(headings), state.sort || 'value')}</select></label>
      </div>
      <div id="mx-quadrant">${renderQuadrant15(activeGroups, activeDim === 'task')}</div>
      <div id="mx-category-rows">${categoryRows()}</div>
      <p class="mx-note mx-foot-note15">${statement} ${tr('仅比较两站日期一致的包，按 npm 包名去重。去前三均值剔除该类下载最多的三个包；目录类目来自 catalog，真实任务赛道按主任务归组。', 'One row per npm package observed on both registries over the same period. Adjusted mean excludes the top 3 packages. Click any row to view its leaderboard.')}</p>
    </section>`;
  }
  function concentration() {
    const topN = Math.ceil(count / 100);
    const topShare = (n) => pct(sum(ordered.slice(0, n)), total);
    const prefix = [0];
    for (let i = count - 1; i >= 0; i--) prefix.push(prefix.at(-1) + ordered[i][metric]);
    // Exact Gini on all observed downloads, including zeroes. The path is
    // decimated in the middle only, retaining both tails at full resolution.
    const gini = total ? 1 - (2 * prefix.reduce((a, b) => a + b, 0) - total) / (count * total) : null;
    const xs = new Set();
    for (let i = 0; i <= 100; i++) {
      xs.add(Math.round((count * i) / 100));
      if (i <= count) {
        xs.add(i);
        xs.add(count - i);
      }
    }
    const x = (t) => 40 + 382 * t;
    const y = (t) => 196 - 177 * t;
    const path = [...xs]
      .sort((a, b) => a - b)
      .map((i) => `${x(i / count).toFixed(2)},${y(prefix[i] / total).toFixed(2)}`)
      .join(' ');
    const ticks = [0, 0.25, 0.5, 0.75, 1]
      .map(
        (t) => `<path d="M40 ${y(t)} H422 M${x(t)} 19 V196" stroke="var(--line)" stroke-width="0.8"/>
      <text x="32" y="${y(t) + 4}" text-anchor="end">${t * 100}%</text><text x="${x(t)}" y="218" text-anchor="middle">${t * 100}%</text>`,
      )
      .join('');
    const explanation = tr(
      '包按下载量从低到高排列。横轴为累计包数占比，纵轴为累计下载占比。虚线代表均分。',
      'Packages go from least to most downloaded. X shows cumulative packages and Y cumulative downloads. The dashed line marks equality.',
    );
    const median = (ordered[Math.floor(count / 2)][metric] + ordered[Math.floor((count - 1) / 2)][metric]) / 2;
    return `<div class="mx-curve"><h2>${tr('流量集中度（头部效应有多强？）', 'Download concentration')}</h2>${meta}
      <p class="mx-fact">${tr(`前 1% 的包（${fmt(topN)} 个）拿走了全网 <b>${topShare(topN)}</b> 的下载量，而普通单包中位数仅 <b>${number(median)}</b> 次。`, `The top 1% (${fmt(topN)} packages) account for <b>${topShare(topN)}</b> of downloads. Median per package is <b>${number(median)}</b>.`)}</p>
      ${
        total
          ? `<svg class="mx-lorenz" role="img" viewBox="0 0 446 226" aria-label="${explanation} Gini ${gini.toFixed(3)}">${ticks}
        <path d="M40 196 L422 19" stroke="var(--muted)" stroke-width="1.3" stroke-dasharray="4 5" fill="none"/>
        <polyline points="${path}" stroke="var(--mx-signal)" stroke-width="2.6" fill="none"/>
        <text x="57" y="50" class="mx-gini">Gini ${gini.toFixed(3)}</text></svg>`
          : `<p class="mx-note">${tr('下载总数为零，无法计算集中度。', 'No downloads to measure concentration.')}</p>`
      }
      <p class="mx-note">${explanation}</p>
      <div class="mx-summary">${[1, 5, 10].map((p) => `<span>${tr(`前 ${p}%`, `Top ${p}%`)}<b>${topShare(Math.ceil((count * p) / 100))}</b></span>`).join('')}
        <span>${tr('后 50%', 'Bottom 50%')}<b>${pct(prefix[Math.floor(count / 2)], total)}</b></span></div>
      </div>`;
  }
  function authorRows() {
    const sort = state.authors || 'value';
    const rankedOwners = ranked(
      [...owners].sort((a, b) => b[sort] - a[sort] || a.id.localeCompare(b.id)),
      sort,
    );
    const rows = rankedOwners.slice(0, state.moreAuthors ? 15 : 6);
    const pinned = active && rankedOwners.find((r) => r.item.id === lower(active.owner));
    if (pinned && !rows.includes(pinned)) rows.push(pinned);
    return `<div class="mx-owner-grid mx-labels"><span>#</span><span>${tr('作者', 'Owner')}</span><span>${headings.n}</span><span>${headings.value}</span><span>${tr('占比', 'Share')}</span></div>
      ${rows
        .map(
          ({
            item: r,
            rank,
          }) => `<button type="button" class="mx-owner-grid mx-owner${pinned?.item === r ? ' mx-picked' : ''}" data-mx-owner="${esc(r.id)}" title="${tr('查看作者名下的可比插件', 'See packages by this owner')}">
        <span class="mx-pos">${fmt(rank)}</span><b>@${esc(r.display)} ↘</b><span>${fmt(r.n)}</span><strong>${fmt(r.value)}</strong><span>${pct(r.value, total)}</span></button>`,
        )
        .join('')}
      ${rankedOwners.length > 6 ? `<button type="button" data-mx-action="authors" class="mx-more" aria-expanded="${!!state.moreAuthors}">${state.moreAuthors ? tr('收起 ↑', 'Show fewer ↑') : tr(`查看前 ${Math.min(15, rankedOwners.length)} 位 ↓`, `Top ${Math.min(15, rankedOwners.length)} ↓`)}</button>` : ''}`;
  }
  function authorPanel() {
    const c = creators?.cohort_retention;
    return `<div id="creators"><div class="head"><h2>${tr('高产与头部创作者', 'Creator rankings')}</h2>
      <label>${tr('按', 'By')} <select id="mx-owner-sort">${options(
        [
          ['value', headings.value],
          ['n', headings.n],
        ],
        state.authors || 'value',
      )}</select></label></div>
      <div class="mx-context"><strong>${label}</strong>${period}<span>${tr(`${fmt(owners.length)} 个作者账号`, `${fmt(owners.length)} owner accounts`)}</span></div>
      <p class="mx-note">${tr('点任意作者可筛选其名下全部可比插件；全目录超七成作者目前仅发布过 1 款作品。', 'Select any owner to inspect all their comparable packages; over 70% of catalog authors have published a single plugin.')}</p>
      <div id="mx-owner-rows">${authorRows()}</div>
      ${
        c?.oct22_owners_total
          ? `<details><summary><b>${tr('全目录作者留存', 'Catalog owner retention')}</b><small>${esc(c.baseline_date)} – ${esc(c.current_date)}</small></summary>
        <p class="mx-note">${tr(`这个观察使用整个目录。原有 ${fmt(c.oct22_owners_total)} 个账号中，${fmt(c.still_present_owners)} 个仍在目录，${fmt(c.active_retained_owners)} 个新增了插件或更新了版本，与下载口径无关。`, `Of ${fmt(c.oct22_owners_total)} original catalog accounts, ${fmt(c.still_present_owners)} remained and ${fmt(c.active_retained_owners)} added a plugin or updated one. This uses the whole catalog independently of downloads.`)}</p></details>`
          : ''
      }
    </div>`;
  }
  const pageSize = 10;
  const filters = {
    all: tr('全部插件', 'All packages'),
    threshold: tr('至少 500 次', '500+ downloads'),
    lowStars: tr('下载 ≥1,500 且星标 <100', '1,500+ downloads and <100 stars'),
    names: tr('去掉组织前缀后同名', 'Shared short names'),
    skew: tr('两站合计 ≥30,000 且镜像占比 <4%', '30,000+ combined and <4% mirror share'),
  };
  const reset = () => Object.assign(state, { owner: '', category: '', task: '', scope: 'primary', filter: 'all', query: '', page: 0 });
  function radarHeader() {
    const tasksAvailable = [...taskCounts.keys()].sort((a, b) => taskCounts.get(b) - taskCounts.get(a));
    const name = tr('搜索插件、包名或作者', 'Search plugins, packages or owners');
    return `<div class="head"><div><h2>${tr('全量可比插件淘金榜', 'Plugin explorer & rankings')}</h2>${meta}</div></div>
      <p class="guide15"><span class="guide-tag15">${tr('怎么用', 'How to use')}</span>${tr('按「产品赛道」找同行，或在筛选框选「下载 ≥1,500 且星标 <100」捕捉水下刚需黑马；点任意插件即可送回顶部体检台深度对标。', 'Filter by product track or choose "1,500+ downloads & <100 stars" to spot quiet high-utility dark horses. Click any row to load it into the top workbench.')}</p>
      <div class="mx-filters">
        <input id="mx-search" type="search" value="${esc(state.query)}" placeholder="${name}" aria-label="${name}" />
        <select id="mx-cat" aria-label="${tr('目录类目', 'Directory category')}">${options([['', tr('全部类目', 'All categories')], ...[...byCategory.keys()].sort().map((k) => [k, catName(k)])], state.category)}</select>
        ${tasksAvailable.length ? `<select id="mx-task" aria-label="${tr('产品赛道', 'Product track')}">${options([['', tr('全部赛道', 'All tracks')], ...tasksAvailable.map((id) => [id, tr(tasks[id].zh, tasks[id].en)])], state.task)}</select>` : ''}
        <select id="mx-filter" aria-label="${tr('筛选条件', 'Filter')}">${options(Object.entries(filters), state.filter || 'all')}</select>
        ${state.owner ? `<button type="button" data-mx-action="clearOwner">@${esc(state.owner)} ×</button>` : ''}
        <button type="button" class="mx-link" data-mx-action="reset">${tr('重置', 'Reset')}</button>
      </div>
      <div id="mx-results"></div>`;
  }
  function radarRows() {
    const filter = state.filter;
    const channel = tasks[state.task]?.axis === 'channel';
    const primaryOnly = !channel && state.scope !== 'all';
    const isPrimary = p => (p.primary ?? p.tasks?.find(key => tasks[key]?.axis !== 'channel')) === state.task;
    const scope = ordered.filter((p) => {
      if (state.category && state.category !== category(p)) return false;
      if (state.owner && state.owner !== lower(p.owner)) return false;
      if (state.task && (!p.tasks?.includes(state.task) || (primaryOnly && !isPrimary(p)))) return false;
      if (filter === 'threshold') return p[metric] >= 500;
      if (filter === 'lowStars') return p[metric] >= 1500 && Number.isFinite(p.stars) && p.stars >= 0 && p.stars < 100;
      if (filter === 'names') return shortCounts.get(shortName(p)) > 1;
      if (filter === 'skew') return p.dlRaw >= 30000 && p.dlMirror / p.dlRaw < 0.04;
      return true;
    });
    const query = lower(state.query).split(/\s+/).filter(Boolean);
    const matches = ranked(scope, metric).filter(({ item: p }) => {
      if (!query.length) return true;
      const hay = lower([p.npm, p.name, p.title, '@' + p.owner, p.desc, p.descEn, p.hay].join(' '));
      return query.every((term) => hay.includes(term));
    });
    const pages = Math.ceil(matches.length / pageSize);
    state.page = Math.max(0, Math.min(state.page || 0, pages - 1));
    const targetIndex = active && matches.findIndex(({ item: p }) => p.key === active.key);
    const targetPage = targetIndex >= 0 ? Math.floor(targetIndex / pageSize) : null;
    const pageRows = matches.slice(state.page * pageSize, (state.page + 1) * pageSize);
    const selected = (key) => (metric === key ? ' mx-primary' : '');
    const info = tr(
      `按 ${label} 下载量排名，搜索保留筛选范围内的名次。`,
      `Ranked by ${label} downloads. Search keeps ranks within the selected filters.`,
    );
    const msg = state.task
      ? tr('仅统计已识别样本，含本机纠偏，可能遗漏其他包。','Only matched packages, including personal edits. Others may be missed.')
      : '';
    const scopeSelector = !state.task ? '' : channel ? tr('同使用方式', 'Shared channel')
      : `<div class="seg scope11" role="group" aria-label="${tr('榜单范围', 'Ranking scope')}">${['primary','all'].map((mode) => {
        const selected = (mode === 'primary') === primaryOnly;
        return `<button type="button" data-mx-scope="${mode}" aria-pressed="${selected}" class="${selected ? 'active' : ''}">${mode === 'primary' ? tr('仅主赛道', 'Primary only') : tr('含次赛道', 'Include secondary')}</button>`;
      }).join('')}</div>`;
    const counts = query.length
      ? tr(
          `匹配 ${fmt(matches.length)} / ${fmt(scope.length)} 个包`,
          `${fmt(matches.length)} of ${fmt(scope.length)} packages`,
        )
      : tr(`范围内 ${fmt(scope.length)} 个包`, `${fmt(scope.length)} packages in scope`);
    const row = ({
      item: p,
      rank,
    }) => `<button type="button" data-open-coord="${esc(p.key)}" class="mx-ranking-grid mx-row${p.key === activeKey ? ' mx-picked' : ''}" title="${tr('在工作台查看', 'View in workbench')}">
        <span class="mx-pos">${fmt(rank)}</span>
        <span class="mx-product"><b>${esc(titleOf(p))} ↗</b>
        <small>${state.task && !channel && !isPrimary(p) ? tr('次赛道 · ', 'Secondary · ') : ''}${p.title ? `${esc(p.npm)} · ` : ''}@${esc(p.owner)} · ${esc(catName(category(p)))}${p.version ? ' · v' + esc(p.version) : ''}</small></span>
        ${Object.entries(sources)
          .map(([key, name]) => `<span class="mx-num${selected(key)}"><small>${name}</small>${fmt(p[key])}</span>`)
          .join('')}
        <span class="mx-num mx-stars"><small>★</small>${fmt(p.stars)}</span></button>`;
    return `<div class="mx-rank-note">
      ${scopeSelector}<span class="mx-note">${info} ${msg}</span>
      <span class="mx-count" aria-live="polite">${counts}</span>
      ${targetPage !== null && targetPage !== state.page ? `<button type="button" class="mx-link" data-mx-page="${targetPage}">${tr('定位当前插件', 'Locate selected plugin')}</button>` : ''}
      </div><div class="mx-ranking-grid mx-labels"><span>#</span><span>${tr('插件与作者', 'Plugin and owner')}</span>${Object.entries(
        sources,
      )
        .map(([key, name]) => `<span class="${selected(key)}">${name}${key === metric ? ' ↓' : ''}</span>`)
        .join('')}<span>${tr('仓库星标', 'Repo stars')}</span></div>
      ${pageRows.map(row).join('') || `<div class="mx-empty">${tr('没有匹配项，试试减少筛选条件。', 'No matches. Try removing a filter.')}</div>`}
      ${
        pages > 1
          ? `<div class="mx-pagination"><button type="button" data-mx-page="0" ${!state.page ? 'disabled' : ''}>${tr('首页', 'First')}</button>
        <button type="button" data-mx-page="${state.page - 1}" ${!state.page ? 'disabled' : ''}>${tr('上一页', 'Prev')}</button>
        <label><input type="number" min="1" max="${pages}" id="mx-goto" value="${state.page + 1}" aria-label="${tr('页码', 'Page number')}"> / ${pages}</label>
        <button type="button" data-mx-page="${state.page + 1}" ${state.page === pages - 1 ? 'disabled' : ''}>${tr('下一页', 'Next')}</button>
        <button type="button" data-mx-page="${pages - 1}" ${state.page === pages - 1 ? 'disabled' : ''}>${tr('末页', 'Last')}</button></div>`
          : ''
      }`;
  }
  if (!count) {
    root.innerHTML = `<div class="card panel">${tr('暂无同一时期的双渠道数据。', 'No packages with comparable data from both sources.')}</div>`;
    root.onclick = root.oninput = root.onchange = root.onkeydown = null;
    return;
  }
  root.innerHTML =
    supply() +
    `<section id="lorenz" class="card mx-panel">${concentration()}${authorPanel()}</section>` +
    `<section id="radar" class="card panel">${radarHeader()}</section>`;
  const get = (id) => root.querySelector('#' + id);
  const updateRadar = () => {
    get('mx-results').innerHTML = radarRows();
  };
  const jump = () => {
    get('radar').innerHTML = radarHeader();
    updateRadar();
    get('radar').scrollIntoView({ block: 'start' });
    get('radar').focus({ preventScroll: true });
  };
  function gotoPage(index) {
    state.page = Number.isInteger(index) ? index : 0;
    updateRadar();
    get('radar').scrollIntoView({ block: 'start' });
    const row = get('mx-results').querySelector('.mx-picked') || get('mx-results').querySelector('.mx-row');
    row?.focus({ preventScroll: true });
  }
  updateRadar();
  root.onclick = (e) => {
    const button = e.target.closest('button,[data-mx-cat],[data-mx-task]');
    if (!button) return;
    const d = button.dataset;
    if (d.mxDim === 'cat' || d.mxDim === 'task') {
      state.supplyDim = d.mxDim;
      state.expanded = false;
      const supplyEl = get('supply');
      if (supplyEl) {
        supplyEl.querySelectorAll('[data-mx-dim]').forEach((b) => {
          const on = b.dataset.mxDim === d.mxDim;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        });
      }
      const isTask = d.mxDim === 'task' && taskGroups.length >= 2;
      activeDim = isTask ? 'task' : 'cat';
      activeGroups = isTask ? taskGroups : categories;
      const qNode = get('mx-quadrant');
      if (qNode) qNode.innerHTML = renderQuadrant15(activeGroups, isTask);
      const rNode = get('mx-category-rows');
      if (rNode) rNode.innerHTML = categoryRows();
      button.focus({ preventScroll: true });
      return;
    }
    if (d.mxScope === 'primary' || d.mxScope === 'all') {
      state.scope = d.mxScope;
      state.page = 0;
      updateRadar();
      get('mx-results').querySelector('[data-mx-scope][aria-pressed="true"]')?.focus({preventScroll:true});
    } else if (d.mxCat || d.mxOwner || d.mxTask) {
      reset();
      if (d.mxCat) state.category = d.mxCat;
      if (d.mxOwner) state.owner = d.mxOwner;
      if (d.mxTask) {
        state.task = d.mxTask;
        state.scope = 'primary';
      }
      jump();
    } else if (d.mxPage != null) {
      gotoPage(Number(d.mxPage));
    } else if (d.mxAction === 'reset' || d.mxAction === 'clearOwner') {
      if (d.mxAction === 'reset') reset();
      else {
        state.owner = '';
        state.page = 0;
      }
      jump();
    } else if (d.mxAction === 'categories' || d.mxAction === 'authors') {
      const byCat = d.mxAction === 'categories';
      const key = byCat ? 'expanded' : 'moreAuthors';
      state[key] = !state[key];
      const node = get(byCat ? 'mx-category-rows' : 'mx-owner-rows');
      node.innerHTML = byCat ? categoryRows() : authorRows();
      node.querySelector('.mx-more')?.focus({ preventScroll: true });
      if (!state[key]) node.closest('section').scrollIntoView({ block: 'start' });
    }
  };
  root.oninput = (e) => {
    if (e.target.id !== 'mx-search') return;
    state.query = e.target.value;
    state.page = 0;
    updateRadar();
  };
  root.onchange = (e) => {
    const field = {
      'mx-cat-sort': 'sort',
      'mx-owner-sort': 'authors',
      'mx-cat': 'category',
      'mx-task': 'task',
      'mx-filter': 'filter',
    }[e.target.id];
    if (!field) return;
    state[field] = e.target.value;
    if (field === 'task') state.scope = 'primary';
    if (field === 'sort') get('mx-category-rows').innerHTML = categoryRows();
    else if (field === 'authors') get('mx-owner-rows').innerHTML = authorRows();
    else {
      state.page = 0;
      updateRadar();
    }
  };
  root.onkeydown = (e) => {
    if (e.target.id === 'mx-goto' && e.key === 'Enter') {
      e.preventDefault();
      gotoPage(Math.floor(Number(e.target.value)) - 1);
      return;
    }
    if (e.target.matches?.('.bub-pt') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  };
}
