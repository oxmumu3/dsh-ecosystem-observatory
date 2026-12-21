import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createTracks } from './lib/tracks.mjs';
import { makeUniverse } from './lib/universe.mjs';
import { computeSnapshotDiff, buildAgentPayload } from './lib/changes.mjs';
import { PROJECT_ROOT, assertPublicText, readJson } from './lib/utils.mjs';

const BASE_URL = 'https://oxmumu3.github.io/dsh-ecosystem-observatory/v1';
const SAFE_NPM_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;

const fmtYYMMDD = (s) => (s && s.length === 6 ? `20${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}` : '');
const parseDay = (s) => (s && s.length >= 10 ? Date.parse(s.slice(0, 10) + 'T00:00:00Z') : NaN);
const cleanNote = (s) =>
  String(s ?? '')
    .replace(/\s*它的 HTTP 路由没有 DSH 的访问检查[，,][^。]*。?/g, '')
    .replace(/^(?:[-*+•]|\d+\.)\s+/, '')
    .trim();

function rankStats(val, sortedDesc) {
  const total = sortedDesc.length;
  if (!total || !Number.isFinite(val) || val < 0) return null;
  let lo = 0;
  let hi = total;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedDesc[mid] > val) lo = mid + 1;
    else hi = mid;
  }
  const rank = lo + 1;
  return { rank, total, topPct: Math.min(100, Math.max(0.1, Math.round((rank / total) * 1000) / 10)) };
}

function pickNextTier(val, sortedDesc) {
  const n = sortedDesc.length;
  if (!n || !Number.isFinite(val)) return null;
  const rk = rankStats(val, sortedDesc);
  if (!rk || rk.rank <= 1) return null;
  const rungs = [
    ['前 50%', Math.floor(0.5 * n)],
    ['前 25%', Math.floor(0.25 * n)],
    ['前 10%', Math.floor(0.1 * n)],
    ['前 5%', Math.floor(0.05 * n)],
    ['前 3%', Math.floor(0.03 * n)],
    ['前 1%', Math.floor(0.01 * n)],
    ['前 20 名', 20],
    ['前 10 名', 10],
    ['前 3 名', 3],
    ['第 1 名', 1],
  ];
  for (const [label, targetRank] of rungs) {
    const idx = Math.max(1, targetRank);
    if (idx <= n && idx < rk.rank && sortedDesc[idx - 1] > val) {
      return [label, sortedDesc[idx - 1], idx];
    }
  }
  const prevVal = sortedDesc[Math.max(0, rk.rank - 2)];
  return prevVal > val ? [`#${rk.rank - 1}`, prevVal, rk.rank - 1] : null;
}

function percentile(sortedAsc, p) {
  if (!sortedAsc.length) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.floor(sortedAsc.length * p)));
  return sortedAsc[idx];
}

export function buildPrecomputedDiffContext(universe, dates, snapshotDate, tasks, metric = 'dlNpm') {
  const dayMs = 86400000;
  const firstDailyIdx = dates.findIndex((d) => typeof d === 'string' && d >= '2026-12-19');
  const latestIdxRaw = dates.indexOf(snapshotDate);
  const latestIdx = latestIdxRaw >= 0 ? latestIdxRaw : dates.length - 1;
  let prevIdx = -1;
  if (firstDailyIdx >= 0 && latestIdx > firstDailyIdx) {
    const snapMs = parseDay(snapshotDate || dates[latestIdx]);
    const targetMs = snapMs - 7 * dayMs;
    let bestScore = Infinity;
    for (let i = firstDailyIdx; i < latestIdx; i++) {
      const ms = parseDay(dates[i]);
      if (!Number.isFinite(ms)) continue;
      const span = Math.round((snapMs - ms) / dayMs);
      if (span <= 0 || span > 10) continue;
      const score = Math.abs(ms - targetMs) + (span > 7 ? 3 * dayMs : 0);
      if (score < bestScore) {
        bestScore = score;
        prevIdx = i;
      }
    }
  }

  const prevByKey = new Map();
  const prevEntries = [];
  for (const item of universe) {
    let chosen = null;
    if (prevIdx >= 0 && Array.isArray(item.hist)) {
      for (const pt of item.hist) {
        if (!Array.isArray(pt) || pt.length < 4) continue;
        const idx = pt[0];
        if (idx < firstDailyIdx || idx > prevIdx) continue;
        const dlMirror = pt[2];
        const dlRaw = pt[3];
        if (!Number.isFinite(dlMirror) || !Number.isFinite(dlRaw) || dlMirror < 0 || dlRaw < dlMirror) continue;
        if (!chosen || idx >= chosen.idx) {
          chosen = { idx, stars: pt[1], dlMirror, dlRaw, dlNpm: dlRaw - dlMirror };
        }
      }
    }
    if (chosen) {
      prevByKey.set(item.key, chosen);
      prevEntries.push({ item, prev: chosen });
    }
  }

  const curSorted = [...universe].sort((a, b) => b[metric] - a[metric] || a.npm.localeCompare(b.npm));
  const curRankByKey = new Map();
  let rk = 0;
  for (let i = 0; i < curSorted.length; i++) {
    if (!i || curSorted[i - 1][metric] !== curSorted[i][metric]) rk = i + 1;
    curRankByKey.set(curSorted[i].key, rk);
  }

  const prevSorted = [...prevEntries].sort((a, b) => b.prev[metric] - a.prev[metric] || a.item.npm.localeCompare(b.item.npm));
  const prevRankByKey = new Map();
  rk = 0;
  for (let i = 0; i < prevSorted.length; i++) {
    if (!i || prevSorted[i - 1].prev[metric] !== prevSorted[i].prev[metric]) rk = i + 1;
    prevRankByKey.set(prevSorted[i].item.key, rk);
  }

  const trackGroups = new Map();
  for (const item of universe) {
    if (item.primary && tasks[item.primary]) {
      const k = 'primary:' + item.primary;
      if (!trackGroups.has(k)) trackGroups.set(k, []);
      trackGroups.get(k).push(item);
    }
    for (const tid of new Set(item.tasks || [])) {
      if (!tasks[tid]) continue;
      const prefix = tasks[tid].axis === 'channel' ? 'channel:' : 'all:';
      const k = prefix + tid;
      if (!trackGroups.has(k)) trackGroups.set(k, []);
      trackGroups.get(k).push(item);
    }
  }
  for (const list of trackGroups.values()) {
    list.sort((a, b) => b[metric] - a[metric] || a.npm.localeCompare(b.npm));
  }

  // Flat typed arrays sorted by current metric descending for sub-second cross-rank diffing
  const nPaired = prevEntries.length;
  const pairedCurSorted = [...prevEntries].sort(
    (a, b) => b.item[metric] - a.item[metric] || a.item.npm.localeCompare(b.item.npm),
  );
  const curVals = new Int32Array(nPaired);
  const prevVals = new Int32Array(nPaired);
  for (let i = 0; i < nPaired; i++) {
    curVals[i] = pairedCurSorted[i].item[metric];
    prevVals[i] = pairedCurSorted[i].prev[metric];
  }

  return {
    firstDailyIdx,
    latestIdx,
    prevIdx,
    prevDate: prevIdx >= 0 ? dates[prevIdx] : null,
    prevByKey,
    prevRankByKey,
    curRankByKey,
    prevTotal: nPaired,
    paired: prevEntries,
    pairedCurSorted,
    curVals,
    prevVals,
    trackGroups,
  };
}

function fastRankCrossings(p, pre, tasks, metric = 'dlNpm') {
  const pPrevPt = pre.prevByKey.get(p.key);
  if (!pPrevPt) return { passedMe: [], iPassed: [] };
  const pPrev = pPrevPt[metric];
  const pCur = p[metric];
  const { curVals, prevVals, pairedCurSorted } = pre;
  const n = pairedCurSorted.length;

  const pack = (idx) => {
    const q = pairedCurSorted[idx].item;
    const qp = pairedCurSorted[idx].prev;
    const tid = q.primary ?? q.tasks?.find((t) => tasks[t]?.axis !== 'channel') ?? '';
    return {
      key: q.key,
      name: q.name,
      npm: q.npm,
      title: q.title || '',
      prev: qp[metric],
      cur: q[metric],
      trackId: tid,
      trackLabel: tid && tasks[tid] ? tasks[tid].zh || tid : q.cat || '',
    };
  };

  // passedMe: curVal > pCur (contiguous prefix of curVals sorted desc) AND prevVal <= pPrev
  const passedMe = [];
  let i = 0;
  while (i < n && curVals[i] > pCur) {
    if (prevVals[i] <= pPrev && pairedCurSorted[i].item.key !== p.key) {
      passedMe.push(pack(i));
    }
    i++;
  }
  // iPassed: curVal <= pCur (remaining suffix) AND prevVal > pPrev
  const iPassed = [];
  while (i < n) {
    if (prevVals[i] > pPrev && pairedCurSorted[i].item.key !== p.key) {
      iPassed.push(pack(i));
    }
    i++;
  }
  return { passedMe, iPassed };
}

function computeTrackConcentration(list) {
  const active = list
    .filter((x) => x.dlMirror >= 500)
    .sort((a, b) => b.dlMirror - a.dlMirror || b.dlNpm - a.dlNpm);
  const actTotal = active.reduce((s, x) => s + x.dlMirror, 0);
  const top3Sum = active.slice(0, 3).reduce((s, x) => s + x.dlMirror, 0);
  const activeTop3Pct = active.length >= 3 && actTotal > 0 ? Math.round((1000 * top3Sum) / actTotal) / 10 : null;
  const hhiFrac = actTotal > 0 ? active.reduce((s, x) => s + (x.dlMirror / actTotal) ** 2, 0) : 0;
  const activeNeff = active.length > 0 && hhiFrac > 0 ? Math.round((1 / hhiFrac) * 10) / 10 : 0;
  return {
    activeCount: active.length,
    activeTop3Pct,
    activeNeff,
    isTopHeavy: activeTop3Pct !== null && activeTop3Pct >= 70,
    activeSorted: active,
  };
}

async function writePool(tasks, concurrency = 32) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    while (cursor < tasks.length) {
      const idx = cursor++;
      await tasks[idx]();
    }
  });
  await Promise.all(workers);
}

async function main() {
  const t0 = Date.now();
  const [data, coordGz, researchGz, verification] = await Promise.all([
    readJson(join(PROJECT_ROOT, 'data/observatory-latest.json')),
    readFile(join(PROJECT_ROOT, 'data/coord-index.json.gz')),
    readFile(join(PROJECT_ROOT, 'data/research-index.json.gz')),
    readJson(join(PROJECT_ROOT, 'data/verified.json')),
  ]);
  const rawCoord = JSON.parse(gunzipSync(coordGz));
  const rawResearch = JSON.parse(gunzipSync(researchGz));
  const tasks = rawResearch.tasks;
  const { start, end } = data.meta.downloads_window;
  const snapshotDate = data.meta.snapshot_date;

  const items = rawCoord.rows.map((r, i) => {
    const [name, owner] = r;
    const [dlNpm, status, lastDate, prof, ai] = rawResearch.extra[i];
    const npm = r[2] === '=' ? name : r[2] || '';
    const key = (owner + '/' + name).toLowerCase();
    const p = {
      ...prof,
      ai,
      key,
      name,
      owner,
      cat: rawCoord.cats[r[3]],
      npm,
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
    p.titleLower = (p.title || '').toLowerCase();
    p.npmLower = npm.toLowerCase();
    p.ownerLower = owner.toLowerCase();
    p.nameLower = name.toLowerCase();
    p.identity = [p.titleLower, p.npmLower, p.nameLower, p.ownerLower].join(' ');
    return p;
  });

  const universe = makeUniverse(items);
  createTracks({ items, tasks, storage: null });
  const universeByKey = new Map(universe.map((p) => [p.key, p]));
  const universeByNpmLower = new Map(universe.map((p) => [p.npmLower, p]));

  const sortedNpmDesc = universe.map((p) => p.dlNpm).sort((a, b) => b - a);
  const sortedNpmAsc = [...sortedNpmDesc].reverse();
  const sortedMirrorAsc = universe.map((p) => p.dlMirror).sort((a, b) => a - b);
  const typicalMedian = Math.round((sortedNpmDesc[Math.floor(sortedNpmDesc.length / 2)] + sortedNpmDesc[Math.floor((sortedNpmDesc.length - 1) / 2)]) / 2);
  const activeMirror500 = universe.filter((p) => p.dlMirror >= 500).length;

  const pre = buildPrecomputedDiffContext(universe, rawCoord.dates, snapshotDate, tasks, 'dlNpm');
  const parseSnap = parseDay(snapshotDate);
  const spanDays = pre.prevDate ? Math.max(1, Math.round((parseSnap - parseDay(pre.prevDate)) / 86400000)) : null;

  const trackStatsById = new Map();
  const tracksSummary = [];
  for (const [tid, def] of Object.entries(tasks)) {
    const mode = def.axis === 'channel' ? 'channel' : 'primary';
    const list = pre.trackGroups.get(mode + ':' + tid) || [];
    const conc = computeTrackConcentration(list);
    const rankMap = new Map();
    let rk = 0;
    for (let i = 0; i < list.length; i++) {
      if (!i || list[i - 1].dlNpm !== list[i].dlNpm) rk = i + 1;
      rankMap.set(list[i].key, rk);
    }
    const stat = {
      id: tid,
      label: def.zh,
      en: def.en,
      axis: def.axis,
      plugins: list.length,
      active_plugins: conc.activeCount,
      viability_pct: list.length ? Math.round((1000 * conc.activeCount) / list.length) / 10 : 0,
      active_top3_pct: conc.activeTop3Pct,
      active_neff: conc.activeNeff,
      is_top_heavy: conc.isTopHeavy,
      top1: list[0]?.npm || list[0]?.name || null,
      top1_npm_30d: list[0]?.dlNpm ?? null,
      top1_mirror_30d: list[0]?.dlMirror ?? null,
    };
    trackStatsById.set(tid, { stat, list, rankMap });
    if (def.axis !== 'channel') tracksSummary.push(stat);
  }
  tracksSummary.sort((a, b) => b.viability_pct - a.viability_pct || b.active_plugins - a.active_plugins);

  // Deduplicate unique npm packages (prefer comparable universe row)
  const npmEntries = new Map();
  let skippedInvalidNpm = 0;
  for (const p of items) {
    if (!p.npm) continue;
    if (!SAFE_NPM_RE.test(p.npm)) {
      skippedInvalidNpm++;
      continue;
    }
    if (npmEntries.has(p.npmLower)) continue;
    const canonical = universeByNpmLower.get(p.npmLower) || p;
    npmEntries.set(p.npmLower, canonical);
  }

  const outRoot = join(PROJECT_ROOT, 'docs/v1');
  await rm(outRoot, { recursive: true, force: true });
  await mkdir(join(outRoot, 'track'), { recursive: true });
  await mkdir(join(outRoot, 'plugin'), { recursive: true });

  // 1. baseline.json
  const tierAt = (pct) => sortedNpmDesc[Math.max(0, Math.floor((pct / 100) * sortedNpmDesc.length) - 1)] || 0;
  const baseline = {
    schema: 1,
    snapshot: snapshotDate,
    window: `${start}/${end}`,
    totals: {
      catalog_total: data.funnel.community_total,
      catalog_with_npm_rows: data.funnel.has_npm_count,
      unique_npm_packages: npmEntries.size,
      same_window_comparable: universe.length,
      active_mirror_500: activeMirror500,
    },
    npm_30d_percentiles: {
      p10: percentile(sortedNpmAsc, 0.1),
      p25: percentile(sortedNpmAsc, 0.25),
      p50: typicalMedian,
      p75: percentile(sortedNpmAsc, 0.75),
      p90: percentile(sortedNpmAsc, 0.9),
      p99: percentile(sortedNpmAsc, 0.99),
    },
    mirror_30d_percentiles: {
      p10: percentile(sortedMirrorAsc, 0.1),
      p25: percentile(sortedMirrorAsc, 0.25),
      p50: percentile(sortedMirrorAsc, 0.5),
      p75: percentile(sortedMirrorAsc, 0.75),
      p90: percentile(sortedMirrorAsc, 0.9),
      p99: percentile(sortedMirrorAsc, 0.99),
    },
    tier_thresholds: {
      top_1pct: tierAt(1),
      top_3pct: tierAt(3),
      top_5pct: tierAt(5),
      top_10pct: tierAt(10),
      top_25pct: tierAt(25),
      top_50pct: tierAt(50),
    },
    tracks: tracksSummary,
    endpoints: {
      baseline: `${BASE_URL}/baseline.json`,
      ecosystem: `${BASE_URL}/ecosystem.json`,
      catalog: `${BASE_URL}/catalog.json.gz`,
      track_template: `${BASE_URL}/track/{id}.json`,
      plugin_template: `${BASE_URL}/plugin/{npm}.json`,
    },
  };
  const baselineJson = JSON.stringify(baseline);
  await writeFile(join(outRoot, 'baseline.json'), baselineJson, 'utf8');

  // 1b. ecosystem.json (macro, timeline, winners, latecomers, creators, compat, security)
  const snapMs = parseDay(snapshotDate);
  const daysAgo = (iso) => (iso ? Math.floor((snapMs - parseDay(iso)) / 86400000) : 9999);
  const universeSortedByNpm = [...universe].sort((a, b) => b.dlNpm - a.dlNpm || b.stars - a.stars);
  const totalDlNpm = sortedNpmDesc.reduce((s, v) => s + v, 0);
  const top1PctCount = Math.max(1, Math.round(universe.length * 0.01));
  const top1PctSum = sortedNpmDesc.slice(0, top1PctCount).reduce((s, v) => s + v, 0);
  const top1PctShare = totalDlNpm > 0 ? Math.round((top1PctSum / totalDlNpm) * 1000) / 10 : 0;

  const top100 = universeSortedByNpm.slice(0, 100);
  const late100 = top100.filter((p) => daysAgo(p.added) <= 50).length;
  const upd14Top = top100.filter((p) => daysAgo(p.pubDate) <= 15).length;
  const preDec = universe.filter((p) => p.added && p.added < '2026-12-01');
  const preUpd = preDec.filter((p) => daysAgo(p.pubDate) <= 15);
  const preStale = preDec.filter((p) => daysAgo(p.pubDate) > 15);
  const preUpdRate = preUpd.length ? Math.round((1000 * preUpd.filter((p) => p.dlMirror >= 500).length) / preUpd.length) / 10 : 0;
  const preStaleRate = preStale.length ? Math.round((1000 * preStale.filter((p) => p.dlMirror >= 500).length) / preStale.length) / 10 : 0;
  const updateMult = preStaleRate > 0 ? Math.round((preUpdRate / preStaleRate) * 10) / 10 : null;
  const c03 = universe.filter((p) => p.compat === 'explicit_03x');
  const cNon = universe.filter((p) => p.compat !== 'explicit_03x');
  const compat03Rate = c03.length ? Math.round((1000 * c03.filter((p) => p.dlMirror >= 500).length) / c03.length) / 10 : 0;
  const compatNon03Rate = cNon.length ? Math.round((1000 * cNon.filter((p) => p.dlMirror >= 500).length) / cNon.length) / 10 : 0;
  const compatMult = compatNon03Rate > 0 ? Math.round((compat03Rate / compatNon03Rate) * 10) / 10 : null;

  const ownerCounts = new Map();
  for (const p of items) {
    ownerCounts.set(p.ownerLower, (ownerCounts.get(p.ownerLower) || 0) + 1);
  }
  const byTrackDl = new Map();
  for (const p of universe) {
    const pt = p.primary ?? p.tasks?.find((t) => tasks[t]?.axis !== 'channel');
    if (!pt) continue;
    if (!byTrackDl.has(pt)) byTrackDl.set(pt, []);
    byTrackDl.get(pt).push(p.dlNpm);
  }
  const trackTop20 = new Map();
  for (const [tid, vals] of byTrackDl.entries()) {
    vals.sort((x, y) => y - x);
    trackTop20.set(tid, vals[Math.max(0, Math.floor(vals.length * 0.2) - 1)] || 0);
  }
  const global100 = universeSortedByNpm[99]?.dlNpm || 0;
  const packLatecomer = (p) => {
    const pt = p.primary ?? p.tasks?.find((t) => tasks[t]?.axis !== 'channel') ?? '';
    return {
      key: p.key,
      npm: p.npm || '',
      name: p.name,
      title: p.title || '',
      owner: p.owner,
      url: p.url || `https://github.com/${p.owner}/${p.name}`,
      added: p.added || '',
      dlNpm: p.dlNpm,
      dlMirror: p.dlMirror,
      stars: p.stars || 0,
      trackId: pt,
      trackLabel: pt && tasks[pt] ? tasks[pt].zh : p.cat || '',
      pitch: cleanNote(p.ai?.reason || p.desc || '').slice(0, 96),
    };
  };
  const pickLatecomers = (excludeMono) =>
    universeSortedByNpm
      .filter((p) => {
        const age = daysAgo(p.added);
        if (age < 0 || age > 45) return false;
        if (excludeMono) {
          const ownerCnt = ownerCounts.get(p.ownerLower) || 0;
          if (p.isMono || p.stars >= 500 || ownerCnt >= 8) return false;
        }
        const pt = p.primary ?? p.tasks?.find((t) => tasks[t]?.axis !== 'channel');
        return p.dlNpm >= global100 || (pt && p.dlNpm >= (trackTop20.get(pt) || Infinity));
      })
      .slice(0, 6)
      .map(packLatecomer);

  const computeCompatBreakdown = (list) => {
    const counts = { explicit_03x: 0, open_legacy: 0, capped_below_03: 0, undeclared: 0, other_or_unparsed: 0 };
    for (const p of list) {
      if (p.compat in counts) counts[p.compat]++;
      else counts.other_or_unparsed++;
    }
    const tot = list.length || 1;
    const pcts = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Math.round((1000 * v) / tot) / 10]));
    return { total: list.length, ...counts, pcts };
  };

  const securitySamples = Object.fromEntries(
    Object.entries(data.security?.details || {}).map(([k, arr]) => [
      k,
      (Array.isArray(arr) ? arr : []).slice(0, 12).map((row) => ({
        name: row.name || '',
        npm: row.npm || '',
        owner: row.owner || '',
        stars: row.stars || 0,
        downloads: row.downloads ?? 0,
        downloads_mirror: row.downloads_mirror ?? 0,
        url: row.url || '',
      })),
    ]),
  );

  const CAT_LABELS = {
    ui: { zh: '界面与工作台', en: 'UI & Workbench' },
    tools: { zh: '工具集成', en: 'Tools & Integrations' },
    session: { zh: '会话管理', en: 'Sessions' },
    workflow: { zh: '工作流编排', en: 'Workflows' },
    dev: { zh: '开发辅助', en: 'Dev Tools' },
    usage: { zh: '用量计费', en: 'Usage & Billing' },
    model: { zh: '模型接入', en: 'Models & Providers' },
    memory: { zh: '记忆系统', en: 'Memory' },
    skill: { zh: '技能扩展', en: 'Skills' },
    theme: { zh: '主题美化', en: 'Themes' },
    fun: { zh: '趣味娱乐', en: 'Fun & Pets' },
    notify: { zh: '通知提醒', en: 'Notifications' },
    remote: { zh: '远程协作', en: 'Remote Access' },
    security: { zh: '安全管控', en: 'Security' },
    docs: { zh: '文档知识', en: 'Docs & Knowledge' },
    browser: { zh: '浏览器控制', en: 'Browser' },
    vision: { zh: '视觉多模态', en: 'Vision' },
    git: { zh: 'Git 与评审', en: 'Git & Review' },
    voice: { zh: '语音交互', en: 'Voice' },
    identity: { zh: '身份与角色', en: 'Persona & Identity' },
    market: { zh: '插件市场', en: 'Marketplace' },
    agi: { zh: '通用智能体', en: 'General Agents' },
    wsl: { zh: 'WSL 与终端', en: 'WSL & Shell' },
  };
  const catPair = (k) => (k === '~' ? { zh: '多类目', en: 'Conflicting' } : Object.hasOwn(CAT_LABELS, k) ? CAT_LABELS[k] : { zh: k, en: k });
  const buildSupplyGroup = (id, label, en, list) => {
    const n = list.length;
    const byNpm = [...list].sort((a, b) => b.dlNpm - a.dlNpm);
    const byMir = [...list].sort((a, b) => b.dlMirror - a.dlMirror);
    const dlNpm = byNpm.reduce((s, p) => s + p.dlNpm, 0);
    const dlMirror = byMir.reduce((s, p) => s + p.dlMirror, 0);
    const top3Npm = byNpm.slice(0, 3).reduce((s, p) => s + p.dlNpm, 0);
    const top3Mirror = byMir.slice(0, 3).reduce((s, p) => s + p.dlMirror, 0);
    const med = (arr, k) => (n ? Math.round(((arr[Math.floor(n / 2)][k] + arr[Math.floor((n - 1) / 2)][k]) / 2) * 10) / 10 : 0);
    return {
      id,
      label,
      en,
      n,
      dlNpm,
      dlMirror,
      top3Npm,
      top3Mirror,
      medianNpm: med(byNpm, 'dlNpm'),
      medianMirror: med(byMir, 'dlMirror'),
      meanNpm: n ? Math.round((dlNpm / n) * 10) / 10 : 0,
      meanMirror: n ? Math.round((dlMirror / n) * 10) / 10 : 0,
      tailNpm: n > 3 ? Math.round(((dlNpm - top3Npm) / (n - 3)) * 10) / 10 : null,
      tailMirror: n > 3 ? Math.round(((dlMirror - top3Mirror) / (n - 3)) * 10) / 10 : null,
    };
  };
  const catBuckets = new Map();
  const trackBuckets = new Map();
  const ownerBuckets = new Map();
  for (const p of universe) {
    const ck = p.ambiguous ? '~' : p.cat;
    if (!catBuckets.has(ck)) catBuckets.set(ck, []);
    catBuckets.get(ck).push(p);
    const pt = p.primary ?? p.tasks?.find((t) => tasks[t]?.axis !== 'channel');
    if (pt && Object.hasOwn(tasks, pt)) {
      if (!trackBuckets.has(pt)) trackBuckets.set(pt, []);
      trackBuckets.get(pt).push(p);
    }
    if (p.owner) {
      const ok = p.ownerLower;
      if (!ownerBuckets.has(ok)) ownerBuckets.set(ok, []);
      ownerBuckets.get(ok).push(p);
    }
  }
  const supplyCategories = [...catBuckets.entries()]
    .map(([ck, list]) => {
      const cp = catPair(ck);
      return buildSupplyGroup(ck, cp.zh, cp.en, list);
    })
    .sort((a, b) => b.dlNpm - a.dlNpm);
  const supplyTracks = [...trackBuckets.entries()]
    .map(([tid, list]) => buildSupplyGroup(tid, tasks[tid].zh, tasks[tid].en, list))
    .sort((a, b) => b.dlNpm - a.dlNpm);
  const totalDlMirror = universe.reduce((s, p) => s + p.dlMirror, 0);

  const buildConcentration = (list, key) => {
    const ordered = [...list].sort((a, b) => b[key] - a[key]);
    const n = ordered.length;
    const prefix = [0];
    for (let i = n - 1; i >= 0; i--) prefix.push(prefix[prefix.length - 1] + ordered[i][key]);
    const tot = prefix[n] || 0;
    const gini = tot && n ? Math.round((1 - (2 * prefix.reduce((a, b) => a + b, 0) - tot) / (n * tot)) * 1000) / 1000 : 0;
    const topPct = (p) => {
      const c = Math.ceil((n * p) / 100);
      const s = ordered.slice(0, c).reduce((acc, x) => acc + x[key], 0);
      return tot ? Math.round((1000 * s) / tot) / 10 : 0;
    };
    const lorenzIdx = new Set();
    for (let p = 0; p <= 94; p += 2) lorenzIdx.add(Math.round((n * p) / 100));
    for (let p = 95; p <= 100; p++) lorenzIdx.add(Math.round((n * p) / 100));
    lorenzIdx.add(0);
    lorenzIdx.add(n);
    const lorenz = [...lorenzIdx]
      .sort((a, b) => a - b)
      .map((i) => [Math.round((1000 * i) / (n || 1)) / 10, tot ? Math.round((1000 * prefix[i]) / tot) / 10 : 0]);
    const median = n ? Math.round(((ordered[Math.floor(n / 2)][key] + ordered[Math.floor((n - 1) / 2)][key]) / 2) * 10) / 10 : 0;
    return {
      total: tot,
      count: n,
      median,
      gini,
      top1_count: Math.ceil(n / 100),
      top1_pct: topPct(1),
      top5_pct: topPct(5),
      top10_pct: topPct(10),
      bottom50_pct: tot ? Math.round((1000 * prefix[Math.floor(n / 2)]) / tot) / 10 : 0,
      lorenz,
    };
  };

  const creatorProfiles = [...ownerBuckets.values()].map((list) => {
    const sorted = [...list].sort((a, b) => b.dlNpm - a.dlNpm);
    const dlNpm = sorted.reduce((s, p) => s + p.dlNpm, 0);
    const dlMirror = sorted.reduce((s, p) => s + p.dlMirror, 0);
    const cr1 = dlNpm > 0 ? sorted[0].dlNpm / dlNpm : 0;
    const archetype = sorted.length === 1 ? 'solo' : cr1 >= 0.75 ? 'flagship' : sorted.length >= 3 && cr1 < 0.55 ? 'portfolio' : 'multi';
    return {
      owner: sorted[0].owner,
      n: sorted.length,
      dlNpm,
      dlMirror,
      shareNpm: totalDlNpm > 0 ? Math.round((1000 * dlNpm) / totalDlNpm) / 10 : 0,
      shareMirror: totalDlMirror > 0 ? Math.round((1000 * dlMirror) / totalDlMirror) / 10 : 0,
      cr1: Math.round(cr1 * 1000) / 1000,
      archetype,
      topPkg: sorted[0].npm || sorted[0].name,
    };
  });
  const topCreatorsByDl = [...creatorProfiles].sort((a, b) => b.dlNpm - a.dlNpm || b.n - a.n).slice(0, 20);
  const topCreatorsByCount = [...creatorProfiles].sort((a, b) => b.n - a.n || b.dlNpm - a.dlNpm).slice(0, 20);

  const hostRaw = data.funnel.host || {};
  const ecosystem = {
    schema: 1,
    snapshot: snapshotDate,
    window: `${start}/${end}`,
    host: {
      repo: hostRaw.repo || 'deepseek-ai/deepseek-harness',
      stars: hostRaw.stars || 0,
      forks: hostRaw.forks || 0,
      latest_release: hostRaw.latest_release || '',
      pushed_at: hostRaw.pushed_at || '',
    },
    funnel: {
      github_topic_raw: data.funnel.github_topic_raw,
      community_total: data.funnel.community_total,
      has_npm_count: data.funnel.has_npm_count,
      github_only_count: data.funnel.github_only_count,
      market_index_count: data.funnel.market_index_count,
      unique_github_repos: data.funnel.unique_github_repos,
      monorepo_entries: data.funnel.monorepo_entries,
      same_window_comparable: universe.length,
      active_mirror_500: activeMirror500,
      top_1pct_share: top1PctShare,
      top_1pct_count: top1PctCount,
    },
    stars: {
      unique_repos: {
        quantiles: data.stars.unique_repos.quantiles,
        buckets: data.stars.unique_repos.buckets,
        top_1pct: data.stars.unique_repos.pareto.top_1pct,
      },
    },
    visibility: data.visibility,
    timeline: {
      cumulative_added: data.timeline.cumulative_added,
      points: data.timeline.points,
      gaps: data.timeline.gaps,
    },
    winners: {
      ranked_total: universe.length,
      latecomers_in_top100: late100,
      updated_14d_in_top100_pct: upd14Top,
      pre_dec_updated_rate: preUpdRate,
      pre_dec_stale_rate: preStaleRate,
      update_multiplier: updateMult,
      compat_03x_rate: compat03Rate,
      compat_non03x_rate: compatNon03Rate,
      compat_multiplier: compatMult,
    },
    latecomers: {
      independent: pickLatecomers(true),
      all: pickLatecomers(false),
    },
    creators: {
      unique_owners: data.creators.unique_owners,
      tiers: data.creators.tiers,
      cohort_retention: data.creators.cohort_retention || null,
      top_prolific: (data.creators.top_prolific || []).slice(0, 15),
      top_by_downloads: topCreatorsByDl,
      top_by_count: topCreatorsByCount,
    },
    supply: {
      totals: { count: universe.length, dlNpm: totalDlNpm, dlMirror: totalDlMirror },
      categories: supplyCategories,
      tracks: supplyTracks,
    },
    concentration: {
      dlNpm: buildConcentration(universe, 'dlNpm'),
      dlMirror: buildConcentration(universe, 'dlMirror'),
    },
    compatibility: {
      target_rc: data.compatibility.target_rc,
      all_installable: data.compatibility.all_installable,
      top_200_mirror: data.compatibility.top_200_mirror,
      top_200_npm: computeCompatBreakdown(universeSortedByNpm.slice(0, 200)),
      freshness: data.compatibility.freshness,
      top_engine_declarations: (data.compatibility.top_engine_declarations || []).slice(0, 10),
    },
    capabilities_spectrum: data.capabilities_spectrum,
    security: {
      raw_flagged_entries: data.security.raw_flagged_entries,
      denoised_flagged_entries: data.security.denoised_flagged_entries,
      denoised_flagged_pct: data.security.denoised_flagged_pct,
      excluded_schema_only_entries: data.security.excluded_schema_only_entries,
      groups: data.security.groups,
      samples: securitySamples,
    },
  };
  const ecosystemJson = JSON.stringify(ecosystem);
  assertPublicText(ecosystemJson, 'docs/v1/ecosystem.json');
  await writeFile(join(outRoot, 'ecosystem.json'), ecosystemJson, 'utf8');

  // 1c. catalog.json.gz (compact search + full leaderboard index for all community entries)
  const catalogRows = [...items]
    .sort((a, b) => (b.dlNpm ?? -1) - (a.dlNpm ?? -1) || (b.stars || 0) - (a.stars || 0))
    .map((p) => {
      const primaryTrack = p.primary ?? p.tasks?.find((t) => tasks[t]?.axis !== 'channel') ?? '';
      return [
        p.key,
        p.name,
        p.owner,
        p.npm || '',
        p.title || '',
        Number.isFinite(p.dlNpm) ? p.dlNpm : -1,
        Number.isFinite(p.dlMirror) ? p.dlMirror : -1,
        p.stars || 0,
        p.compat || 'undeclared',
        primaryTrack,
        p.cat || '',
        p.version || '',
        p.added || '',
        p.pubDate || '',
        p.url || `https://github.com/${p.owner}/${p.name}`,
        universeByKey.has(p.key) ? 1 : 0,
      ];
    });
  const catalogObj = {
    schema: 1,
    snapshot: snapshotDate,
    window: `${start}/${end}`,
    tracks: Object.fromEntries(Object.entries(tasks).map(([id, t]) => [id, { zh: t.zh, en: t.en, axis: t.axis }])),
    rows: catalogRows,
  };
  const catalogJson = JSON.stringify(catalogObj);
  assertPublicText(catalogJson, 'docs/v1/catalog.json.gz');
  const catalogGz = gzipSync(Buffer.from(catalogJson, 'utf8'), { level: 9 });
  await writeFile(join(outRoot, 'catalog.json.gz'), catalogGz);

  // 2. track/{id}.json
  const writeTasks = [];
  for (const [tid, { stat, list, rankMap }] of trackStatsById.entries()) {
    const payload = {
      schema: 1,
      snapshot: snapshotDate,
      window: `${start}/${end}`,
      ...stat,
      plugins_list: list.map((p) => {
        const idxT = p.ai?.tasks?.indexOf(tid) ?? -1;
        const summary = cleanNote((idxT >= 0 && p.ai?.evidence?.[idxT]) || p.ai?.reason || p.desc || '');
        return {
          rank: rankMap.get(p.key),
          plugin: p.npm,
          title: p.title || null,
          owner: p.owner,
          npm_30d: p.dlNpm,
          mirror_30d: p.dlMirror,
          mirror_active_500: p.dlMirror >= 500,
          stars: p.stars,
          compat: p.compat,
          version: p.version || null,
          summary,
        };
      }),
    };
    const body = JSON.stringify(payload);
    writeTasks.push(() => writeFile(join(outRoot, 'track', `${tid}.json`), body, 'utf8'));
  }

  // 3. plugin/{npm}.json (create scoped subdirectories once upfront)
  const scopedDirs = new Set();
  for (const p of npmEntries.values()) {
    if (p.npm.startsWith('@')) {
      scopedDirs.add(join(outRoot, 'plugin', dirname(p.npm)));
    }
  }
  await Promise.all([...scopedDirs].map((d) => mkdir(d, { recursive: true })));

  // Fast helper using precomputed rankings & typed crossing scan, sharing exact semantics with computeSnapshotDiff
  const preSlim = {
    firstDailyIdx: pre.firstDailyIdx,
    latestIdx: pre.latestIdx,
    prevIdx: pre.prevIdx,
    prevByKey: pre.prevByKey,
    prevRankByKey: pre.prevRankByKey,
    curRankByKey: pre.curRankByKey,
    prevTotal: pre.prevTotal,
    trackGroups: pre.trackGroups,
    paired: [], // skip O(N) loop inside computeSnapshotDiff; fill passedMe/iPassed via fastRankCrossings
  };

  for (const p of npmEntries.values()) {
    const outPath = join(outRoot, 'plugin', `${p.npm}.json`);
    const vRaw = verification[p.npm];
    const v = vRaw && vRaw.start === start && vRaw.end === end ? vRaw : null;

    if (!universeByKey.has(p.key)) {
      const stub = JSON.stringify({
        schema: 1,
        plugin: p.npm,
        key: p.key,
        title: p.title || null,
        version: p.version || null,
        compat: p.compat || 'undeclared',
        snapshot: snapshotDate,
        window: `${start}/${end}`,
        status: p.status || 'none',
        note: 'Outside same-window comparable cohort',
        stars: p.stars,
        downloads: {
          npm_30d: Number.isFinite(p.dlNpm) && p.dlNpm >= 0 ? p.dlNpm : v?.npm ?? null,
          mirror_30d: Number.isFinite(p.dlMirror) && p.dlMirror >= 0 ? p.dlMirror : v?.mirror ?? null,
          mirror_active_500: Number.isFinite(p.dlMirror) ? p.dlMirror >= 500 : false,
        },
        daily: v?.series?.length ? v.series.map((d) => ({ date: d.date, n: d.n, releases: d.versions ?? 0 })) : null,
        endpoints: {
          self: `${BASE_URL}/plugin/${p.npm}.json`,
          track: p.primary ? `${BASE_URL}/track/${p.primary}.json` : null,
          baseline: `${BASE_URL}/baseline.json`,
        },
      });
      writeTasks.push(() => writeFile(outPath, stub, 'utf8'));
      continue;
    }

    const diff = computeSnapshotDiff(
      p,
      { universe, dates: rawCoord.dates, snapshotDate, tasks, metric: 'dlNpm', v },
      preSlim,
    );
    const { passedMe, iPassed } = fastRankCrossings(p, pre, tasks, 'dlNpm');
    diff.passedMe = passedMe;
    diff.iPassed = iPassed;
    if (!diff.spanDays && spanDays) diff.spanDays = spanDays;

    const tid = p.primary || p.tasks?.[0] || null;
    const tInfo = tid ? trackStatsById.get(tid) : null;
    const peers = tInfo
      ? tInfo.list
          .filter((q) => q.key !== p.key && q.npmLower !== p.npmLower)
          .slice(0, 5)
          .map((q) => {
            const idxT = q.ai?.tasks?.indexOf(tid) ?? -1;
            return {
              rank: tInfo.rankMap.get(q.key),
              name: q.npm,
              npm_30d: q.dlNpm,
              mirror_30d: q.dlMirror,
              summary: cleanNote((idxT >= 0 && q.ai?.evidence?.[idxT]) || q.ai?.reason || q.desc || ''),
            };
          })
      : [];

    const payload = buildAgentPayload(p, {
      windowStart: start,
      windowEnd: end,
      snapshotDate,
      diff,
      rankGlobal: rankStats(p.dlNpm, sortedNpmDesc),
      nextTier: pickNextTier(p.dlNpm, sortedNpmDesc),
      typicalMedian,
      trackMeta: tInfo
        ? {
            id: tid,
            label: tInfo.stat.label,
            plugins: tInfo.stat.plugins,
            active_plugins: tInfo.stat.active_plugins,
            rank: tInfo.rankMap.get(p.key),
          }
        : null,
      peers,
      tasks,
      v,
      baseUrl: BASE_URL,
    });
    const body = JSON.stringify(payload);
    writeTasks.push(() => writeFile(outPath, body, 'utf8'));
  }

  await writePool(writeTasks, 48);

  // Spot-check public leak guards on representative outputs
  const checks = [
    join(outRoot, 'baseline.json'),
    join(outRoot, 'track/personal.json'),
    join(outRoot, 'plugin/@oxmumu3/dsh-project-companion.json'),
    join(outRoot, 'plugin/dsh-cheso-translate.json'),
  ];
  for (const abs of checks) {
    const raw = await readFile(abs, 'utf8');
    assertPublicText(raw, abs.replace(PROJECT_ROOT + '/', ''));
  }

  console.log(
    JSON.stringify({
      ok: true,
      plugins_written: npmEntries.size,
      tracks_written: trackStatsById.size,
      skipped_invalid_npm: skippedInvalidNpm,
      ecosystem_kb: Math.round((Buffer.byteLength(ecosystemJson, 'utf8') / 1024) * 10) / 10,
      catalog_gz_kb: Math.round((catalogGz.length / 1024) * 10) / 10,
      catalog_rows: catalogRows.length,
      elapsed_ms: Date.now() - t0,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
