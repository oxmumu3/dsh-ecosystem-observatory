import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { historyDates, historyDir } from './rank-history.mjs';
import { daysBetween, isIsoDate, assertPublicText } from './utils.mjs';

// Only observed 30-day windows with exactly weekly cutoffs can establish a run.
// Multiple archive dates can contain the same download window. Keep the newest.
export async function loadGrowthWeeks(coord, window, dir = historyDir) {
  const weekly = new Map();
  const dates = (await historyDates(dir)).filter(d => d < coord.latest_date).reverse();
  for (const d of dates) {
    if (daysBetween(d, window.end) > 21) break;
    const raw = gunzipSync(await readFile(join(dir, d + '.json.gz'))).toString('utf8');
    assertPublicText(raw, 'weekly rank snapshot');
    const snap = JSON.parse(raw);
    const [start, end] = snap.window || [];
    if (snap.date !== d || snap.schema !== 1 || !isIsoDate(start) || !isIsoDate(end) ||
        daysBetween(start, end) !== 29 || end > d) continue;
    const gap = daysBetween(end, window.end);
    if (![7, 14, 21].includes(gap) || weekly.has(gap)) continue;
    const values = new Map(snap.rows.map(([name, n, m]) => [name, [n, m]]));
    if (values.size !== snap.rows.length) throw Error('Duplicate package in weekly rank archive');
    weekly.set(gap, { end, values });
  }
  if (!weekly.has(7) || !weekly.has(14)) return null;
  const weeks = (weekly.has(21) ? [21, 14, 7] : [14, 7]).map(gap => weekly.get(gap));
  const rows = Object.create(null);
  for (const [name, , npm] of coord.rows) {
    const id = (npm === '=' ? name : npm || '').trim().toLowerCase();
    if (id && weeks.every(w => w.values.has(id))) rows[id] = weeks.flatMap(w => w.values.get(id));
  }
  return { ends: weeks.map(w => w.end), rows };
}

// These three functions are serialized into the browser and the offline file.
// list comes from makeUniverse, grouped using the current track or category.
export function trackGrowth(list, rankBase, window, lens) {
  const official = lens === 'npm3k';
  const source = official ? 'npm' : 'npmmirror';
  const day = 86400000;
  const valid = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const percent = (x, base) => base > 0 ? Math.round(1000 * x / base) / 10 : null;
  const prior = rankBase?.window;
  const next = [window.start, window.end];
  const missing = status => ({ status, source, paired: 0, small_sample: true, before: null, after: null,
    delta: null, up: null, down: null, flat: null, pct: null, up_pct: null, leader: null,
    without_leader_pct: null, flips: null, streak: null });
  if (!prior) return missing('missing_baseline');
  if (![prior, next].every(x => Array.isArray(x) && x.length === 2 && x.every(valid) &&
    Date.parse(x[1]) - Date.parse(x[0]) === 29 * day)) return missing('invalid_window');
  const gap = (Date.parse(next[1]) - Date.parse(prior[1])) / day;
  if (gap <= 0) return missing('unchanged_or_older_window');

  const index = official ? 0 : 1;
  const weeks = rankBase.growthWeeks;
  const ends = [...(weeks?.ends || []), next[1]];
  const weekly = ends.length >= 3 && ends.every((s, i) => valid(s) &&
    (!i || Date.parse(s) - Date.parse(ends[i - 1]) === 7 * day));
  const totals = Array(ends.length).fill(0);
  let before = 0, after = 0, up = 0, down = 0, gains = 0, leader = null, weeklyPaired = 0;
  const pairedNames = new Set();
  for (const p of list) {
    const name = p.npm?.trim().toLowerCase();
    if (!name || pairedNames.has(name) || !Array.isArray(p.rankPoint) ||
        ![p.dlNpm, p.dlMirror, p.rankPoint[0], p.rankPoint[1]].every(count)) continue;
    pairedNames.add(name);
    const a = p.rankPoint[index], b = official ? p.dlNpm : p.dlMirror;
    before += a;
    after += b;
    const change = b - a;
    if (change > 0) {
      ++up;
      gains += change;
      if (!leader || change > leader.delta || (change === leader.delta && name < leader.npm.toLowerCase())) {
        leader = { npm: p.npm, key: p.key, before: a, after: b, delta: change };
      }
    } else if (change < 0) ++down;
    const history = weekly && weeks.rows?.[name];
    if (Array.isArray(history) && history.length === 2 * (ends.length - 1) && history.every(count)) {
      for (let i = 0; i < ends.length - 1; ++i) totals[i] += history[2 * i + index];
      totals[ends.length - 1] += b;
      ++weeklyPaired;
    }
  }
  const paired = pairedNames.size;
  if (!paired) return missing('no_paired_packages');
  const delta = after - before;
  const rest = leader && paired > 1 ? delta - leader.delta : null;
  if (leader) leader.share_of_gains_pct = percent(leader.delta, gains);
  let streak = { status: 'insufficient_history', paired: 0, ends: [], totals: [], consecutive_up: null };
  if (weekly) {
    let n = 0;
    for (let i = totals.length - 1; i > 0 && totals[i] > totals[i - 1]; --i) n++;
    streak = { status: weeklyPaired >= 30 ? 'ok' : 'insufficient_sample', paired: weeklyPaired,
      ends, totals: weeklyPaired ? totals : [], consecutive_up: weeklyPaired >= 30 ? n : null };
  }
  return {
    status: 'ok', source, windows: [prior, next], cutoff_gap_days: gap, overlap_days: Math.max(0, 30 - gap),
    paired, small_sample: paired < 30, up, down, flat: paired - up - down, up_pct: percent(up, paired),
    before, after, delta, pct: percent(delta, before), gains, leader, without_leader_delta: rest,
    without_leader_pct: rest == null ? null : percent(rest, before - leader.before),
    flips: rest != null && delta > 0 && rest < 0, streak,
  };
}

export function growthSummary(groups) {
  const eligible = groups.filter(g => g.status === 'ok' && !g.small_sample);
  const positive = eligible.filter(g => g.delta > 0);
  const sample = eligible[0] || groups.find(g => g.status === 'ok');
  const runs = eligible.filter(g => g.streak.status === 'ok');
  return {
    source: groups[0]?.source ?? null, windows: sample?.windows ?? null, overlap_days: sample?.overlap_days ?? null,
    eligible: eligible.length, growing: positive.length, flips: positive.filter(g => g.flips).length,
    minority: positive.filter(g => g.up * 2 < g.paired).length,
    steady: runs.length ? runs.filter(g => g.streak.consecutive_up >= 2).length : null,
    weekly_eligible: runs.length,
  };
}

export function renderGrowth(g, tr, esc, mode = 'detail') {
  const f = n => n.toLocaleString('en-US');
  const signed = n => (n > 0 ? '+' : '') + f(n);
  const pct = (n, delta) => n == null || (n === 0 && delta !== 0)
    ? tr(`${signed(delta)} 次`, `${signed(delta)} requests`) : (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  const source = g.source === 'npm' ? 'npm' : tr('国内镜像', 'Mirror');
  if (mode === 'summary') {
    if (!g.eligible) return `<p class="growth-summary22">${tr('暂无两期都可比且至少有 30 款的方向。', 'No groups have 30 matched packages across two distinct windows.')}</p>`;
    const [a, b] = g.windows;
    const time = esc(`${a.join(' – ')} / ${b.join(' – ')} UTC`);
    const result = g.growing
      ? tr(`样本充足的 ${g.eligible} 个方向中，${g.growing} 个方向的 ${source} 请求增加。去掉各自增量最大的一款，${g.flips} 个转为下降。`,
           `Of ${g.eligible} groups, ${g.growing} grew on ${source}. Excluding each group’s biggest gainer, ${g.flips} turned negative.`)
      : tr(`样本充足的 ${g.eligible} 个方向均未出现 ${source} 请求增长。`, `No ${source} increases across ${g.eligible} groups.`);
    return `<div class="growth-summary22"><strong>${result}</strong><p>${time} · ${tr(
      `两个 30 天窗口重叠 ${g.overlap_days} 天。按当前分类对比同一批包，每组至少 30 款，含未达标包。`,
      `Two 30-day windows overlap by ${g.overlap_days} days. Current groups with at least 30 matched packages, including those below threshold.`)}
      ${g.steady == null ? tr('逐周记录不足。','Weekly history is incomplete.') :
        tr(`可按周比较的 ${g.weekly_eligible} 组中，${g.steady} 组连续两周增长。`,
           `${g.steady} of ${g.weekly_eligible} groups with weekly coverage rose for two weeks or more.`)}</p></div>`;
  }
  if (g.status !== 'ok') return mode === 'row' ? '' :
    `<p class="growth-detail22">${tr('缺少同批包或两个不同的完整窗口，暂不计算增长。','No matching packages or distinct complete windows for growth.')}</p>`;
  const volume = pct(g.pct, g.delta);
  const breadth = tr(`${g.up}/${g.paired} 款上涨`, `${g.up}/${g.paired} up`);
  const caution = g.small_sample ? tr('样本少','Small sample') : g.flips ? tr('去掉一款转降','One package reverses trend') : '';
  if (mode === 'row') return `<span class="growth-row22">${volume} · ${breadth}${caution ? ` <span>${caution}</span>` : ''}</span>`;
  const lead = g.leader;
  const link = lead ? `<button class="link10" type="button" data-select-plugin="${esc(lead.key)}">${esc(lead.npm)}</button>` : '';
  const rest = g.without_leader_delta == null ? '' : pct(g.without_leader_pct, g.without_leader_delta);
  const run = g.streak;
  const trend = run.status === 'ok'
    ? tr(`同批 ${run.paired} 款的滚动 30 天请求量，${run.consecutive_up ? '连续增长 ' + run.consecutive_up + ' 周' : '较上周没有增长'}。`,
         `30-day requests for ${run.paired} matched packages. ${run.consecutive_up ? 'Weeks of growth in a row: ' + run.consecutive_up : 'No increase since last week'}.`) +
      ' ' + run.ends.map((s, i) => esc(s.slice(5)) + ' ' + f(run.totals[i])).join(' → ')
    : tr('判断连续增长需要至少 3 期记录，截止日每次相隔 7 天，同批可比包至少 30 款。当前不足。',
         'For a trend, 30 packages must be present in at least three windows with cutoffs exactly seven days apart. Coverage is insufficient.');
  return `<div class="growth-detail22">
    <strong>${source} ${f(g.before)} → ${f(g.after)} · ${volume}</strong>
    <p>${breadth}（${g.up_pct.toFixed(1)}%） · ${tr(`${g.down} 款下降 · ${g.flat} 款持平`, `${g.down} down · ${g.flat} flat`)}${g.small_sample ? ' · ' + caution : ''}</p>
    ${lead ? `<p>${tr('增量最大','Largest gain')} ${link} ${signed(lead.delta)}${tr(
      ` 次，占所有上涨包新增请求的 ${lead.share_of_gains_pct}%。`, ` requests, ${lead.share_of_gains_pct}% of all positive gains. `)}
    ${rest ? tr(`两期都去掉它，其余 ${g.paired - 1} 款合计 ${rest}。`, `Excluding it from both windows, the remaining ${g.paired - 1} packages changed by ${rest}.`) : ''}</p>` : ''}
    <p>${trend}</p></div>`;
}
