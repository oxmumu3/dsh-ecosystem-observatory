import { join } from 'node:path';
import { PROJECT_ROOT, atomicWriteText, readJson } from './lib/utils.mjs';

const fmtNum = (n) => (typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : '—');
const fmtPct = (n) => (typeof n === 'number' && Number.isFinite(n) ? `${n.toFixed(1)}%` : '—');

function buildMarkdown(d) {
  const f = d.funnel;
  const dw = d.meta.downloads_window;
  const stars = d.stars.unique_repos;
  const rawCatsByRatio = [...d.categories].sort((a, b) => b.ratio_raw - a.ratio_raw).slice(0, 5);
  const mirrorCatsByRatio = [...d.categories].sort((a, b) => b.ratio_mirror - a.ratio_mirror).slice(0, 5);
  const oversuppliedMirror = [...d.categories].sort((a, b) => a.ratio_mirror - b.ratio_mirror).slice(0, 5);
  const scenariosLow = [...d.scenarios].filter((s) => s.id !== 'dev_infra' && s.id !== 'unclassified').sort((a, b) => a.supply_pct - b.supply_pct).slice(0, 5);
  const gems = d.radar.underwater_gems.filter((g) => g.stars >= 5).slice(0, 8);
  const vis = d.visibility;
  const ten = d.creators.tenure_cohorts;
  const top5Stars = d.stars.top5_external_repos;
  const skews = d.radar.channel_skew_watch.slice(0, 6);
  const cAll = d.compatibility.all_installable;
  const cTop = d.compatibility.top_200_mirror;
  const rcAll = d.compatibility.rc_wave_liveness_all;
  const rcTop = d.compatibility.rc_wave_liveness_top200_mirror;
  const sec = d.security;
  const coh = d.creators.cohort_retention;

  const lines = [
    `# DSH 插件生态日常观测日报 · ${d.meta.snapshot_date}`,
    '',
    `> **口径声明**：独立第三方社区观测，非 DeepSeek 官方数据。数据源为公网聚合目录 \`awesome-dsh-plugin.com\`、npm Registry 与 GitHub API。下载量为 30 天滚动窗（\`${dw.start || '—'} ~ ${dw.end || '—'}\`），已拆离 \`npmmirror\` 作为低底噪本土装机对照；Monorepo 已按独立 GitHub 仓去重。生成时间：${d.meta.generated_at}（Asia/Shanghai）。`,
    '',
    '## 1. 三层规模与宿主水位',
    '',
    '| 层级 | 数量 | 说明 |',
    '| :--- | ---: | :--- |',
    `| GitHub \`topic:dsh-plugin\` 原始仓 | **${fmtNum(f.github_topic_raw)}** | 仅作外围趋势参考（含空壳与非插件仓） |`,
    `| 社区全量收录（\`plugins.json\`） | **${fmtNum(f.community_total)}** | 含 npm **${fmtNum(f.has_npm_count)}**（${fmtPct(f.has_npm_pct)}）/ 纯 GitHub **${fmtNum(f.github_only_count)}**（${fmtPct(f.github_only_pct)}，均含 GitHub 安装命令） |`,
    `| npm 标准包（\`index.json\`） | **${fmtNum(f.market_index_count)}** | \`format: 1\` 标准 npm 市场包 |`,
    ...(vis ? [`| 有效活跃包（\`npmmirror ≥ ${vis.threshold}\`） | **${fmtNum(vis.effective_plugins_count)}** | 占可测 npm 包的 **${fmtPct(vis.effective_plugins_pct)}**（中位数 60–94 为镜像同步底噪） |`] : []),
    `| 独立 GitHub 仓库（去重后） | **${fmtNum(f.unique_github_repos)}** | 剥离 Monorepo 子包 **${fmtNum(f.monorepo_entries)}** 条（${fmtPct(f.monorepo_pct)}） |`,
    '',
    `- **宿主仓**：\`${f.host.repo}\` — **${fmtNum(f.host.stars)}** Stars / ${fmtNum(f.host.forks)} Forks，最新 Release \`${f.host.latest_release}\`。`,
    `- **独立仓 Star 分位**：中位数 **${stars.quantiles.median}** · P90 **${stars.quantiles.p90}** · P99 **${stars.quantiles.p99}** · 0 星占比 **${fmtPct(stars.buckets[0]?.pct)}** · Top 1% 占 **${fmtPct(stars.pareto.top_1pct.pct)}** Stars${top5Stars ? `（前 5 大自带流量母仓即占 **${fmtPct(top5Stars.share_pct)}**）` : ''}。`,
    `- **30 天滚动下载双口径**：全球汇总 **${fmtNum(d.downloads.raw_total.quantiles.sum)}**（中位数 ${fmtNum(d.downloads.raw_total.quantiles.median)}）｜ \`npmmirror\` 镜像 **${fmtNum(d.downloads.npmmirror.quantiles.sum)}**（中位数 ${fmtNum(d.downloads.npmmirror.quantiles.median)}，各上架时长中位数均在 60–94，属同步底数不宜作活跃使用量）。`,
  ];

  if (d.oct22_delta) {
    lines.push(`- **较 2026-10-22（${d.oct22_delta.days_elapsed} 天）**：社区收录 ${fmtNum(d.oct22_delta.total_plugins_from)} → **${fmtNum(d.oct22_delta.total_plugins_to)}**（+${fmtPct(d.oct22_delta.total_plugins_growth_pct)}）；独立作者 ${fmtNum(d.oct22_delta.unique_owners_from)} → **${fmtNum(d.oct22_delta.unique_owners_to)}**。`);
  }

  lines.push(
    '',
    '## 2. 双口径供需比与大众场景分布',
    '',
    '- **月度收录波峰（按 `added` 字段）**：' + (d.timeline?.monthly_added || []).map((m) => `\`${m.month}\` **${fmtNum(m.total)}**`).join(' → ') + '。',
    '- **\`npmmirror\` 供需比 Top 5（含去 Top3 剥离单品口径）**：' + mirrorCatsByRatio.map((c) => `\`${c.category}\` **${c.ratio_mirror.toFixed(2)}×**（去 Top3: ${c.ratio_mirror_ex_top3 != null ? c.ratio_mirror_ex_top3.toFixed(2) + '×' : '—'}，Top1 占 ${fmtPct(c.top1_mirror_share_pct)}）`).join('、') + '。',
    '- **原始总下载供需比最高 Top 5**（易受单个高拉取包放大）：' + rawCatsByRatio.map((c) => `\`${c.category}\` ${c.ratio_raw.toFixed(2)}×`).join('、') + '。',
    '- **相对供过于求类目（按 \`npmmirror\` 供需比最低 5 类）**：' + oversuppliedMirror.map((c) => `\`${c.category}\` ${c.ratio_mirror.toFixed(2)}×`).join('、') + '。',
    '- **大众场景供给最薄弱 5 赛道**（除开发者基建外）：' + scenariosLow.map((s) => `${s.label_zh}（${fmtNum(s.count)} 款，${fmtPct(s.supply_pct)}，镜像效率 ${s.ratio_mirror.toFixed(2)}×）`).join('；') + '。',
    '',
    '## 3. 水下高实装插件 & 渠道偏斜观察',
    '',
    '### 水下高 \`npmmirror\` 实装（Stars < 100 · Mirror ≥ 1,500 · 占比 ≥ 15%）',
    '',
    '| 插件 | 作者 | Stars | \`npmmirror\` | 总下载 | 镜像占比 | 类目 |',
    '| :--- | :--- | ---: | ---: | ---: | ---: | :--- |',
    ...gems.map((g) => `| [${g.npm || g.name}](${g.url}) | ${g.owner} | ${g.stars} | **${fmtNum(g.downloads_mirror)}** | ${fmtNum(g.downloads)} | ${fmtPct((g.mirror_ratio || 0) * 100)} | \`${g.category}\` |`),
    '',
    '### 下载渠道偏斜观察（Stars < 100 · 总下载 ≥ 30k · Mirror 占比 < 4%）',
    '',
    '> 中性指标提示：镜像占比偏低可能源于海外用户为主、CI/自动化依赖拉取、高频更新轮询等，不代表异常行为判定。',
    '',
    '| 插件 | 作者 | Stars | 总下载 | \`npmmirror\` | 镜像占比 | 类目 |',
    '| :--- | :--- | ---: | ---: | ---: | ---: | :--- |',
    ...skews.map((s) => `| [${s.npm || s.name}](${s.url}) | ${s.owner} | ${s.stars} | ${fmtNum(s.downloads)} | ${fmtNum(s.downloads_mirror)} | ${fmtPct((s.mirror_ratio || 0) * 100)} | \`${s.category}\` |`),
    '',
    `## 4. \`0.3.x\` 兼容压力与创作者留存`,
    '',
    '| 样本范围 | 明确适配 `0.3.x` | 开放旧区间 | 锁死 `<0.3.0` | 未声明 `engines.dsh` |',
    '| :--- | ---: | ---: | ---: | ---: |',
    `| 全量可装（${fmtNum(cAll.total)}） | **${fmtPct(cAll.pcts.explicit_03x)}** (${fmtNum(cAll.explicit_03x)}) | ${fmtPct(cAll.pcts.open_legacy)} (${fmtNum(cAll.open_legacy)}) | ${fmtPct(cAll.pcts.capped_below_03)} (${fmtNum(cAll.capped_below_03)}) | ${fmtPct(cAll.pcts.undeclared)} (${fmtNum(cAll.undeclared)}) |`,
    `| Top 200 \`npmmirror\` 核心 | **${fmtPct(cTop.pcts.explicit_03x)}** (${fmtNum(cTop.explicit_03x)}) | ${fmtPct(cTop.pcts.open_legacy)} (${fmtNum(cTop.open_legacy)}) | ${fmtPct(cTop.pcts.capped_below_03)} (${fmtNum(cTop.capped_below_03)}) | ${fmtPct(cTop.pcts.undeclared)} (${fmtNum(cTop.undeclared)}) |`,
    '',
  );

  if (rcAll && rcTop) {
    const winLabel = `${rcAll.actual_window_days ?? 7}d`;
    lines.push(`- **\`0.3.0-rc.1\` 发布后存量老包跟进率**（基准 \`${rcAll.anchor_at.slice(0, 10)}\`，实际观测窗 **${winLabel}**，已剔除 ${fmtNum(rcAll.new_added_since_anchor)} 个新上架包）：存量全量 **${fmtPct(rcAll.existing_published_since_anchor_pct)}**（${fmtNum(rcAll.existing_published_since_anchor)} / ${fmtNum(rcAll.existing_total)}）；Top 200 镜像核心 **${fmtPct(rcTop.existing_published_since_anchor_pct)}**（${fmtNum(rcTop.existing_published_since_anchor)} / ${fmtNum(rcTop.existing_total)}）。`);
  }
  if (vis && ten) {
    const c31 = vis.cohorts.find((c) => c.id === '31-60d');
    const c60 = vis.cohorts.find((c) => c.id === '60d+');
    lines.push(`- **新插件被看见率与作者分层纠偏**：上架 31–60 天 npm 包 \`npmmirror ≥ 500\` 仅 **${fmtPct(c31?.over_threshold_pct)}**（满 60 天 **${fmtPct(c60?.over_threshold_pct)}**）；满 60 天老作者中单插件占比 **${fmtPct(ten.mature_60d_single_pct)}**（全量 75.4% 受 ${fmtPct(ten.new_30d_pct)} 新入驻作者拉高）；8 月入驻作者一周后再发新插件回流率 **${fmtPct(ten.aug_return_after_7d_pct)}**。`);
  }

  lines.push(
    `- **两个月创作者 Cohort 留存（\`${coh.baseline_date}\` → \`${coh.current_date}\`）**：基期 **${fmtNum(coh.oct22_owners_total)}** 位作者中，仍在目录 **${fmtPct(coh.still_present_pct)}**；新增发布插件 **${fmtPct(coh.shipped_new_plugin_pct)}**（${fmtNum(coh.shipped_new_plugin_owners)} 人）；至少更新 1 款旧包版本 **${fmtPct(coh.bumped_version_pct)}**（${fmtNum(coh.bumped_version_owners)} 人）；综合活跃留存 **${fmtPct(coh.active_retained_pct)}**；插件存活率 **${fmtPct(coh.plugin_survival_pct)}**。`,
    '',
    '## 5. 常规能力分布 & 待复核静态信号（去误报）& 同短名多 Scope 提示',
    '',
    '- **常规声明能力 Top 8**（已扫描 **' + fmtNum(d.capabilities_spectrum?.entries_with_capabilities) + '** 款）：' + (d.capabilities_spectrum?.items || []).slice(0, 8).map((c) => `\`${c.capability}\` **${fmtPct(c.pct_of_scanned)}**`).join('、') + '。',
    `- **待复核静态信号**（源自社区目录静态规则扫描，绝大多数为正常的“读 API Key + 联网”，非恶意判定）：原始命中 **${fmtNum(sec.raw_flagged_entries)}** 条，已剔除 **${fmtNum(sec.excluded_schema_only_entries)}** 款仅命中 XML Schema 文档 URL 误报（共过滤 ${fmtNum(sec.excluded_schema_flag_instances)} 次），净信号 **${fmtNum(sec.denoised_flagged_entries)}** 款（${fmtPct(sec.denoised_flagged_pct)}）。`,
    `  - 安装期执行（\`postinstall\`）：**${fmtNum(sec.groups.postinstall)}**`,
    `  - 云元数据 IP（\`169.254.169.254\`）：**${fmtNum(sec.groups.cloud_metadata_ssrf)}**`,
    `  - 读取凭据 + 联网权限：**${fmtNum(sec.groups.cred_plus_network)}**`,
    `  - 其他直连 IP / 明文 HTTP：**${fmtNum(sec.groups.literal_ip_or_plaintext)}**`,
    `- **同短名多 Scope 提示**：共检出 **${fmtNum(d.radar.short_name_collisions_total)}** 组共享相同短名的 npm 包名，高频示例：` + d.radar.short_name_collisions.slice(0, 5).map((x) => `\`${x.short_name}\` (${x.package_count} 包)`).join('、') + '。',
    '',
    '## 6. 跨日脉搏',
    '',
    d.daily_diff.has_prev_day
      ? `- 较 \`${d.daily_diff.prev_date}\`：新增 **${d.daily_diff.added_count}** 款 · 移除 **${d.daily_diff.removed_count}** 款 · 新增静态标记 **${d.daily_diff.new_redline_count}** 款。`
      : `- ${d.daily_diff.baseline_note_zh}`,
    '',
  );

  return lines.join('\n');
}

async function main() {
  const data = await readJson(join(PROJECT_ROOT, 'data/observatory-latest.json'));
  const md = buildMarkdown(data);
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
