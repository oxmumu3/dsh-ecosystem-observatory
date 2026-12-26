import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { makeUniverse } from './lib/universe.mjs';
import { join } from 'node:path';
import { PROJECT_ROOT, atomicWriteText, readJson } from './lib/utils.mjs';

const fmtNum = (n) => (typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : '—');
const fmtPct = (n) => (typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(1)}%` : '—');

async function comparisonPacks(meta) {
  const readIndex = async file => JSON.parse(gunzipSync(await readFile(join(PROJECT_ROOT, 'data', file))));
  const [coord, research] = await Promise.all([readIndex('coord-index.json.gz'), readIndex('research-index.json.gz')]);
  if (coord.latest_date !== meta.snapshot_date || research.date !== meta.snapshot_date ||
      research.window.start !== meta.downloads_window.start || research.window.end !== meta.downloads_window.end ||
      coord.rows.length !== research.extra.length) {
    throw new Error('Report requires matching dashboard indexes. Run npm run research after analysis.');
  }
  const packs = makeUniverse(coord.rows.map(([name, , pkg, category, , dlMirror, dlRaw], i) => {
    const [dlNpm, status] = research.extra[i];
    const npm = pkg === '=' ? name : pkg;
    if (status === 'ok' && (!npm || dlRaw !== dlNpm + dlMirror)) throw new Error(`Invalid report row ${i}`);
    return {npmLower: npm?.toLowerCase(), cat: coord.cats[category], dlNpm, dlMirror, dlRaw, status};
  }));
  return {packs,counts:research.counts,review:research.review};
}

function buildMarkdown(d, {packs,counts,review}) {
  const {funnel: f, security: sec, daily_diff: diff, meta} = d;
  const dw = meta.downloads_window;
  const stars = d.stars.unique_repos;
  const compat = d.compatibility.all_installable;
  const coh = d.creators.cohort_retention;
  const sum = values => values.reduce((a, b) => a + b, 0);
  const median = sorted => sorted.length ? (sorted[Math.floor(sorted.length/2)] + sorted[Math.floor((sorted.length-1)/2)]) / 2 : null;
  const byMetric = (key, label) => {
    const values = packs.map(p => p[key]).sort((a, b) => b-a);
    return `| ${label} | ${fmtNum(values.length ? sum(values) : null)} | ${fmtNum(median(values))} | ${fmtNum(values.filter(n => n>=500).length)} |`;
  };

  const cats = new Map();
  for (const p of packs) {
    const cat = p.ambiguous ? '类目冲突' : p.cat;
    if (!cats.has(cat)) cats.set(cat, []);
    cats.get(cat).push(p.dlNpm);
  }
  const topCats = [...cats].map(([cat, values]) => ({cat, values:values.sort((a,b)=>b-a), total:sum(values)}))
    .sort((a,b)=>b.total-a.total).slice(0,5);
  const lines = [
    `# DSH 插件生态日报 · ${meta.snapshot_date}`,
    '',
    `> 本站独立整理社区目录 \`awesome-dsh-plugin.com\`、npm 与 GitHub 公开数据。目录快照为 ${meta.snapshot_date}，下载统计覆盖 **${dw.start} 至 ${dw.end}**，共 ${dw.days} 天。`,
    '',
    counts.pending ? `> 赛道分析尚有 ${fmtNum(counts.pending)} 条待核，未纳入赛道。上次完整分析为 ${review?.last_complete || '未知'}。下载榜仍按同窗完整数据计算。` : `> ${fmtNum(counts.total)} 条目录记录均完成赛道分析。未能确定用途的条目不强行归类。`,
    '',
    '## 下载量怎么比',
    '',
    `与同版[网页版排行](../docs/index.html#radar)一致，默认看 **npm 官方源**。目录中 ${fmtNum(f.has_npm_count)} 条记录带 npm 包名，保留两源数据齐全、日期一致且加总可核对的记录，剔除计数冲突后按完整包名去重，得到 **${fmtNum(packs.length)} 个可比包**。`,
    '',
    '| 统计口径 | 下载记录合计（次） | 单包中位数（次） | 达到 500 次的包数 |',
    '| :--- | ---: | ---: | ---: |',
    byMetric('dlNpm','**npm 官方源**'),
    byMetric('dlMirror','第三方镜像 npmmirror'),
    byMetric('dlRaw','两源相加（未跨源去重）'),
    '',
    '- **npm 官方源**对应 npm 记录的包下载。**npmmirror** 单独统计镜像请求，用于了解另一条分发渠道。镜像数据没有更高权重，也无法据此判断用户所在地。',
    '- **两源相加**仅作对账。重复下载、自动化拉取和镜像回源都可能影响计数。公开汇总无法核实两源重叠量，也无法换算出独立安装或活跃用户。500 次只是可选的榜单筛选条件。',
    '- 目录原始汇总可能混入不同日期或重复包名。单包即时查询也可能覆盖更新的日期。比较名次请在网页上选定同一来源和时间窗。',
    '',
    '## npm 官方源下载量前五类',
    '',
    '| 目录类目 | 包数 | 下载记录（次） | 单包中位数（次） | 前 3 包占本类 | 去掉前 3 包后的均值（次） |',
    '| :--- | ---: | ---: | ---: | ---: | ---: |',
    ...topCats.map(({cat,values:v,total}) => {
      const share = total && v.length>=3 ? 100*sum(v.slice(0,3))/total : null;
      const tail = v.length>3 ? Math.round(sum(v.slice(3))/(v.length-3)) : null;
      return `| \`${cat}\` | ${fmtNum(v.length)} | ${fmtNum(total)} | ${fmtNum(median(v))} | ${fmtPct(share)} | ${fmtNum(tail)} |`;
    }),
    '',
    '目录类目反映收录标签。类目总数可能被少数热门包拉高，比较典型表现可看中位数。判断直接竞品还要核对插件解决的具体任务。',
    '',
    '## 社区收录与仓库',
    '',
    `- 目录 \`plugins.json\` 共 **${fmtNum(f.community_total)}** 条，其中 ${fmtNum(f.has_npm_count)} 条带 npm 包名，${fmtNum(f.github_only_count)} 条仅有 GitHub 来源。市场索引 \`index.json\` 单列 ${fmtNum(f.market_index_count)} 条。`,
    `- 收录月按目录 \`added\` 统计。${(d.timeline?.monthly_added || []).map(m=>`\`${m.month}\` ${fmtNum(m.total)}`).join(' · ')}。当月仅统计到快照日。`,
    `- GitHub 主题 \`dsh-plugin\` 命中 ${fmtNum(f.github_topic_raw)} 个仓库，可能含非插件项目。目录按仓库去重后有 **${fmtNum(f.unique_github_repos)}** 个仓库，Star 中位数 ${fmtNum(stars.quantiles.median)}，P90 为 ${fmtNum(stars.quantiles.p90)}，前 1% 仓库占总 Star 的 ${fmtPct(stars.pareto.top_1pct.pct)}。`,
    `- 宿主仓 \`${f.host.repo}\` 在快照中有 ${fmtNum(f.host.stars)} Stars、${fmtNum(f.host.forks)} Forks，记录的发布版本为 \`${f.host.latest_release}\`。`,
    '',
    '## 版本声明与作者变化',
    '',
    `- 市场索引的 ${fmtNum(compat.total)} 条记录中，\`engines.dsh\` 明示 \`0.3.x\` 的有 ${fmtNum(compat.explicit_03x)} 条，旧版开放区间 ${fmtNum(compat.open_legacy)} 条，上限低于 0.3 的 ${fmtNum(compat.capped_below_03)} 条，未声明 ${fmtNum(compat.undeclared)} 条，其他或无法解析 ${fmtNum(compat.other_or_unparsed)} 条。实际兼容性仍需在对应宿主上验证。`,
    ...(d.compatibility.hosts||[]).map(h=>`- 宿主 ${h.version}，声明覆盖 ${fmtNum(h.now.matches)} / ${fmtNum(h.now.total)}，未声明 ${fmtNum(h.now.undeclared)}，无法解析 ${fmtNum(h.now.unparsed)}。尚无逐包运行实测。`),
    `- 从 ${coh.baseline_date} 到 ${coh.current_date}，基期 ${fmtNum(coh.oct22_owners_total)} 个作者账号中，${fmtPct(coh.still_present_pct)} 仍在目录，${fmtNum(coh.shipped_new_plugin_owners)} 个有条目净增，${coh.comparable_version_owners == null ? '' : '版本可比较的 '+fmtNum(coh.comparable_version_owners)+' 个账号中，'}${fmtNum(coh.bumped_version_owners)} 个有旧包版本变化。两类变化可重叠。`,
    '',
    '## 声明能力与待复核信号',
    '',
    `- ${fmtNum(d.capabilities_spectrum?.entries_with_capabilities)} 条有能力声明的记录中，常见项为 ` + (d.capabilities_spectrum?.items || []).slice(0,8).map(c=>`\`${c.capability}\` ${fmtPct(c.pct_of_scanned)}`).join('、') + '。每条可声明多项。',
    `- 静态规则命中 ${fmtNum(sec.raw_flagged_entries)} 条，排除 ${fmtNum(sec.excluded_schema_only_entries)} 条仅命中 XML Schema 文档链接的记录后，${fmtNum(sec.denoised_flagged_entries)} 条待复核。规则命中不足以判定恶意行为。`,
    `- 目录检出 ${fmtNum(d.radar.short_name_collisions_total)} 组 npm 包短名重复，查包时请核对完整名称和 scope。`,
    '',
    '## 目录变化',
    '',
    diff.has_prev_day
      ? `较 ${diff.prev_date} 新增 ${fmtNum(diff.added_count)} 条，移除 ${fmtNum(diff.removed_count)} 条，新增静态标记 ${fmtNum(diff.new_redline_count)} 条。`
      : '尚无前一日快照可供比较。',
    '',
  ];
  return lines.join('\n');
}

async function main() {
  const data = await readJson(join(PROJECT_ROOT, 'data/observatory-latest.json'));
  const md = buildMarkdown(data, await comparisonPacks(data.meta));
  const datedPath = join(PROJECT_ROOT, `reports/${data.meta.snapshot_date}.md`);
  const latestPath = join(PROJECT_ROOT, 'reports/LATEST.md');

  await atomicWriteText(datedPath, md, { checkPublic: true, checkBrand: true });
  await atomicWriteText(latestPath, md, { checkPublic: true, checkBrand: true });

  console.log(JSON.stringify({ ok: true, report: datedPath, latest: latestPath }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
