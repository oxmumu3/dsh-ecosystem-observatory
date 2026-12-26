// Serialized for the standalone site. Counts come from the same build-time
// computation as the static API, without depending on network or user edits.
export function renderContinuity({ insights, creators, tr, esc, fmt, catLabel, taskName, items, start, end }) {
  const { concentration: c, alternatives: a, winners: w } = insights;
  const owner = creators.cohort_retention, series = creators.repeat_publishers;
  const ratio = (n, d) => n == null || !d ? '—' : fmt(n) + ' / ' + fmt(d);
  const table = (titles, rows, cl = '') => `<table class="e20-grid ${cl}"><thead><tr>${titles.map(title => `<th scope="col">${title}</th>`).join('')}</tr></thead><tbody>${rows.map(([name, ...cells]) =>
    `<tr><th scope="row">${name}</th>${cells.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const details = (key, title, html) => `<details data-observe="${key}"><summary>${title}</summary>${html}</details>`;
  const note = s => `<p class="e20-note">${s}</p>`;
  const box = (title, value, desc, more) => `<section class="card e20-box"><h3>${title}</h3><strong>${value}</strong><p>${desc}</p>${more}</section>`;
  const published = series?.months || [];
  const windows = published.length ? table([tr('首见月份', 'First seen'), tr('再发 / 可比', 'Repeat / known'), tr('未满期', 'Pending'), tr('缺天', 'Gaps')],
    published.map(g => [esc(g.month), ratio(g.repeated, g.eligible), fmt(g.pending), fmt(g.incomplete)])) : '';
  const changes = owner?.comparable_version_owners != null ? box(
    tr('多少账号的旧包换了版本？', 'How many accounts updated a package?'),
    ratio(owner.bumped_version_owners, owner.comparable_version_owners),
    tr(`${esc(owner.baseline_date)} 至 ${esc(owner.current_date)}，同一账号的同一 npm 包在两期都有版号，其中至少一款版号有变化。`,
       `Between ${esc(owner.baseline_date)} and ${esc(owner.current_date)}, accounts with a changed version among those with comparable owner/package pairs.`),
    details('publishers', tr('看目录变化与再次发版', 'Catalog changes and repeat releases'),
      table([tr('基期账号', 'Baseline accounts'), fmt(owner.oct22_owners_total)], [
        [tr('仍在目录', 'Still listed'), fmt(owner.still_present_owners)],
        [tr('条目数量净增', 'Net increase in entries'), fmt(owner.net_growth_owners)],
        [tr('出现新条目名，可能有改名', 'New keys, including renames'), fmt(owner.new_key_owners)],
      ]) + note(tr('以上各组可重叠。没有可比版号的账号，维护情况未知。', 'Groups overlap. Accounts without paired versions have unknown maintenance status.')) +
      `<h4>${tr('首次观察到发版后的第 8–30 天', 'Another release on days 8–30')}</h4>` +
      note(tr(`从 ${esc(series?.start || '—')} 开始逐日记录索引。首次观察到发版记为第 0 天，期间多次发布可能漏记。`,
              `Tracking since ${esc(series?.start || '—')}. Day 0 is the first observed release. Daily index snapshots can miss releases.`)) +
      (published.some(g => g.eligible) ? '' : note(tr('尚无完整观察期，暂不计算再发率。', 'No complete observation window yet.'))) + windows)
  ) : '';
  const concentration = box(
    tr('多少账号占了一半下载？', 'Who gets half of all requests?'),
    `npm ${fmt(c.dlNpm.minimum)} <span>·</span> ${tr('镜像', 'Mirror')} ${fmt(c.dlMirror.minimum)}`,
    tr(`按作者账号合并名下可比包，分别从高到低累加到 50%。共 ${fmt(c.dlNpm.owners)} 个账号，含组织账号。`,
       `Minimum account count for 50% of requests in each source, across ${fmt(c.dlNpm.owners)} accounts including organizations.`),
    details('half', tr('按目录类目对照两站', 'Compare sources by category'),
      note(tr(`${esc(start)} 至 ${esc(end)}。数字越小，请求越集中。多类目冲突的包只计入全站。`,
              `${esc(start)} – ${esc(end)}. Fewer accounts mean more concentration. Conflicting categories only count globally.`)) +
      table([tr('类目', 'Category'), tr('账号', 'Accounts'), 'npm', tr('镜像', 'Mirror')],
        [ [tr('全站', 'Overall'), fmt(c.dlNpm.owners), fmt(c.dlNpm.minimum), fmt(c.dlMirror.minimum)],
          ...c.categories.map(row => [esc(catLabel(row.id)), fmt(row.dlNpm.owners), fmt(row.dlNpm.minimum), fmt(row.dlMirror.minimum)]) ]))
  );
  const names = new Map(items.map(p => [p.npm, p]));
  const alt = box(
    tr('哪些任务还有替代选项？', 'Which tasks have alternatives?'),
    ratio(a.with_alternatives, a.total_tracks),
    a.target ? tr(`在已分类的主任务中，至少两个账号有插件声明覆盖 ${esc(a.target)}。运行实测未知。`,
      `Primary tasks with packages from at least two accounts declaring coverage for ${esc(a.target)}. Runtime unverified.`) : tr('本期缺少正式版或 RC 标签。', 'No stable or RC tag available.'),
    details('alternatives', tr('查看任务和候选包', 'Tasks and matching packages'),
      note(tr(`已归类 ${ratio(a.classified_packages, a.universe)} 款可比包。按公开主任务统计，未归类的包不计入。每个任务最多列两款来自不同账号的例子。`,
      `Classified ${ratio(a.classified_packages, a.universe)} comparable packages. Public primary jobs only, with up to two examples from distinct owners.`)) +
      table([tr('主任务', 'Task'), tr('账号', 'Owners'), tr('示例包', 'Examples')],
        a.tracks.map(t => [esc(taskName(t.id)), fmt(t.matched_owners), t.examples.map(n => {
          const p = names.get(n);
          return p ? `<button type="button" data-select-plugin="${esc(p.key)}">${esc(n)}</button>` : esc(n);
        }).join(' ') || '—']), 'e20-task'))
  );
  const reached = g => `${ratio(g.over, g.n)}${g.pct == null ? '' : ' (' + g.pct + '%)'}`;
  const mature = w.mature_30d;
  const comparisons = details('benchmarks', tr('查看发版、版本声明与镜像下载的关系', 'Compare publication dates and declarations with mirror requests'),
    note(tr(`镜像请求统计截至 ${esc(w.age_as_of)}，观察 30 天内达到 500 次的占比。发版以 ${esc(w.publication_as_of)} 为截止日。两项观察只描述相关性。`,
            `Share reaching 500 mirror requests in 30 days through ${esc(w.age_as_of)}. Release cutoff ${esc(w.publication_as_of)}. These are associations only.`)) +
    table([tr('观察组', 'Group'), tr('达标 / 样本', 'Qualified / sample')], [
      [tr('收录满 30 天，近 14 天发版', 'Listed ≥30 days, released in last 14 days'), reached(mature.recent)],
      [tr('收录满 30 天，最近发版更早', 'Listed ≥30 days, last release earlier'), reached(mature.older)],
      [tr(`版本声明覆盖 ${esc(a.target || '—')}`, `Range covers ${esc(a.target || '—')}`), reached(w.declared_match)],
      [tr('索引未列版本范围', 'No indexed range'), reached(w.undeclared)],
    ]) + note(tr(`发版对照剔除日期未知或晚于快照的 ${fmt(mature.unknown)} 款。npm 前 ${fmt(w.top_count)} 名中有 ${fmt(w.latecomers_in_top100)} 款近 50 天收录。发版日期可核的 ${fmt(w.top_publication_known)} 款中有 ${fmt(w.top_updated)} 款近 14 天发版。`,
      `Excluded ${fmt(mature.unknown)} missing or future dates from the release comparison. Of npm’s top ${fmt(w.top_count)}, ${fmt(w.latecomers_in_top100)} entered in 50 days and ${ratio(w.top_updated, w.top_publication_known)} with known dates released in 14 days.`)));
  return `<div class="e20"><div class="e20-columns">${changes}${concentration}${alt}</div>${comparisons}</div>`;
}

export function renderHostCoverage(hosts, { tr, esc, fmt }) {
  if (!hosts?.length) return '';
  const fraction = row => `${fmt(row.matches)} / ${fmt(row.total)}`;
  return `<div class="e20 e20-host">${hosts.map(h => {
    const channel = h.channel === 'rc' ? 'RC' : h.channel === 'alpha' ? tr('实验版', 'Experimental') : tr('正式版', 'Stable');
    const c = h.now, base = h.frozen[0], last = h.frozen.at(-1);
    const history = base
      ? tr(`固定 ${esc(base.date)} 的 ${fmt(base.total)} 款${h.baseline_source === 'index' ? '索引包' : '有索引证据的目录包'}，声明覆盖从 ${fmt(base.matches)} 款变为 ${fmt(last.matches)} 款，本期缺失 ${fmt(last.missing)} 款。`,
         `Fixed ${esc(base.date)} cohort of ${fmt(base.total)} ${h.baseline_source === 'index' ? 'indexed' : 'index-backed catalog'} packages. Matching declarations changed from ${fmt(base.matches)} to ${fmt(last.matches)}, with ${fmt(last.missing)} now missing.`)
      : tr('缺升级前同批包记录，暂不比较变化。', 'No pre-release snapshot to compare.');
    return `<details data-observe="host-${esc(h.channel)}"><summary><span>${channel} · ${esc(h.version)}</span><b>${fraction(c)}</b></summary>
      <p>${tr(`索引声明覆盖 ${fmt(c.matches)} 款，区间不含该版 ${fmt(c.excludes)} 款，未声明 ${fmt(c.undeclared)} 款，无法解析 ${fmt(c.unparsed)} 款。`,
      `${fmt(c.matches)} matching, ${fmt(c.excludes)} excluded, ${fmt(c.undeclared)} without a range, ${fmt(c.unparsed)} unreadable.`)}</p>
      <p>${history}</p></details>`;
  }).join('')}</div>`;
}
