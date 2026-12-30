# DSH Ecosystem Observatory（DSH 插件生态日常观测台）

[![Daily Observatory Refresh](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml/badge.svg)](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Live Dashboard:** [https://oxmumu3.github.io/dsh-ecosystem-observatory/](https://oxmumu3.github.io/dsh-ecosystem-observatory/) · **Daily Brief:** [`reports/LATEST.md`](reports/LATEST.md) · **Design System:** [`DESIGN.md`](DESIGN.md)

This independent community observatory benchmarks DeepSeek Harness plugins using public catalog, npm, mirror, and repository documentation. It has no affiliation with DeepSeek. Search your own plugin by name, `@scope/package`, task, or `@owner`, or explore cross-track live samples starting with [DSH Dot](https://oxmumu3.github.io/dsh-ecosystem-observatory/?plugin=oxmumu3%2Fdsh-project-companion).

## V21–V23 · 每周回看

- **V21 · 作者周报**　搜索 `@作者`，或从关注列表查看周报。[查看 @oxmumu3](https://oxmumu3.github.io/dsh-ecosystem-observatory/?week=oxmumu3) 可继续点进单包核对贡献。统计窗、快照和目录日期分开。抽检有末日差额时明确提示，抽检值不替换统一榜单。
- **V22 · 赛道增长**　[按上涨比例看赛道](https://oxmumu3.github.io/dsh-ecosystem-observatory/?tab=tracks&tSort=breadth&tLens=npm3k)。先看两期都有数据的包，再看去掉最大贡献者后的变化。缺少对应日期时不拼接连续周数。
- **V23 · 生态周报与竞品**　[看本周五条观察](https://oxmumu3.github.io/dsh-ecosystem-observatory/?tab=ecosystem)。单包页可展开集中发版前后对照。主动查询竞品才会从浏览器请求 GitHub 和 npm 公共数据，限流、缺失和观察期不足会标明。时间重合不能证明因果。

Agent 可读 [作者周报](https://oxmumu3.github.io/dsh-ecosystem-observatory/v1/author/oxmumu3.json)、[生态周报](https://oxmumu3.github.io/dsh-ecosystem-observatory/v1/weekly.json) 及 `v1/track/{id}.json` 中各样本的 `growth`。静态接口与页面共用同一快照。离线文件包含快照，按需查询最新外部资料仍需联网。

## V20 · 变化、方向与生态

- **V18 · 为什么名次变了**　按完整 npm 包名对齐两期榜单，分开展示全榜、同批和样本进出造成的变化。首次收录、以前收录但本期才可比、恢复可比和身份待核各有口径。变化总数独立于示例名单。
- **V19 · 这个方向还有机会吗**　同时读全组和达标组的前三份额。切换镜像 ≥500 或 npm ≥3,000，收录年龄、达标数、分母和例子随之变化。近两周只有在 npm 逐日记录完整时才比较。发版与异常日期可供排查，因果关系仍需额外证据。
- **V20 · 谁还在维护**　同账号同 npm 包对比版本，按月跟踪首次观察后的再发布，拆分两个来源达到半数请求所需账号数。按实际抓到的宿主版本分别检查声明。符合声明的替代包仍需运行实测。空白期不补零。
- **刷新状态**　下载截止日期使用 UTC。按上海日历，快照满两天、目录或下载截止日满四天就提示延迟。赛道分析暂缺时保留原始统计和上一次完整快照入口。离线版同样会按打开日期判断延迟。

### Static Agent API

The public website and standalone HTML use the same data. For a single package open `/v1/plugin/{npm}.json`, including the scope. The API also exposes `/v1/baseline.json`, `/v1/catalog.json.gz`, `/v1/track/{id}.json` and `/v1/ecosystem.json`. All URLs are relative to the dashboard root. Existing v1 fields remain available.

- [Refresh status](https://oxmumu3.github.io/dsh-ecosystem-observatory/v1/status.json) reports `pending`, missing stages, `last_complete` and `stale_from`. Compare the Shanghai calendar date to `stale_from` at read time. The API's `stale` flag reflects build time only.
- Read `track_review` before interpreting a missing classification, `downloads.weekly` and `downloads.verification` for measurement windows, and the two `lenses` in each track for denominators. Download totals include automated requests.
- For version checks read `compatibility.hosts` by exact target and each plugin’s `host_declarations`. A release marked alpha may be newer than the non-experimental target. Runtime verification is unknown unless evidence exists. See `creators.repeat_publishers` and `concentration.half_by_owner` for coverage and attribution.

## Measurement

1. Each registry counts requests independently. Updates, repeated installations, automated jobs, and mirror refreshes can add requests. The sum is a reconciliation aid. Neither feed measures unique people or active installations. The 500-download filter is a volume threshold.
2. Ranking requires the same start and end dates, a valid value for both feeds, and an exact combined total. Equal counts share rank. A package counts once by full npm name. Conflicting duplicates leave the sample. Ambiguous categories have no category rank. The top percentage divides rank by sample size.
3. A registry can backfill after collection. The detail view identifies package rechecks and shows any difference from the snapshot. All rankings and head-to-head comparisons use the same catalog snapshot. A failed recheck may retain prior results only for the same dates. A missing value stays unknown.
4. Product tracks describe the main user task. Phone handoff, messaging, and workspace access describe channels. Track ranks default to the primary task. Include secondary tracks to compare integrated add-ons. Click **See evidence** to inspect excerpts, how many higher-ranked packages were reviewed, and the effect of feature checks. Public descriptions can omit capabilities and reviews can still misclassify products.
5. Star summaries default to unique repositories. Historical gaps stay visible. Host compatibility describes published version ranges. Runtime support needs a separate test. Older aggregate JSON fields remain for historical comparison and do not define the V15 ranks.

## Local Usage

Node.js 22 or newer can rebuild the committed dashboard alone. No npm packages, Python, credentials, or networking are needed for this step.

```bash
npm run build
npm run build:api
npm run validate
npm test
```

### Updating the classification

Reading the dashboard is offline. Updating classifications sends public documentation to the DeepSeek API and can incur charges. Scheduled runs at 04:15 and 20:15 Asia/Shanghai, manual runs and retries share **one 3 CNY budget per Beijing calendar day** in the same repository. The cap applies to this classifier under its configured price table. Keep other users of the same billing account separate. The queue stops before midnight and the weekday 09:00–12:00 and 14:00–18:00 peak windows. Public collection and reviewed-only publication can continue after the cap is reached.

For deployment, restrict the `observatory-inference` environment to `main`. Only the classification step receives `DEEPSEEK_API_KEY`. Paid runs need a positive `OBS_MAX_CNY` up to 3 and Git push access to the same repository. On a **new installation only**, create the independent `observatory-usage` branch once, before enabling inference. Its seed closes the installation day to cover unknown prior spending. Never reinitialize a missing ledger on an existing installation. Recover its latest revision before resuming.

```sh
seed=$(node --input-type=module -e "import {seedCommit} from './scripts/lib/budget.mjs'; console.log(seedCommit(process.cwd()))")
git push origin "$seed:refs/heads/observatory-usage"
```

The ledger branch is public. Its `ledger.json` records one row per planned request, its run and attempt, phase, model, input fingerprint, timestamps, result code, usage and charge. All monetary fields are integer units of 0.00000001 CNY. Historical days remain in the branch history. Each batch reserves its maximum estimated cost before sending. Lost responses and interrupted work keep their reservations. A failed Git write, missing branch, invalid total or competing writer blocks further requests. Check [provider pricing](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) before enabling inference and adjust both pricing and reservations in `scripts/lib/budget.mjs` when prices change.

- `npm run docs:fetch` collects documents for the current archived catalog. Match repository subpaths before fetching. Try version tags, current branches, and alternative sources. A branch or package page can differ from the snapshot. Unresolved listings keep their public descriptions. Retry temporary errors before treating any source as missing. Cached branch documents are rechecked every three days, version tags every thirty days, and missing documents daily. Changed versions get new document lookups.
- `npm run classify:plan` checks current inputs against local and committed decisions with no API calls. A new upstream result can change which additional checks are due. An empty raw archive requires collection first.
- `npm run research:refresh` fetches documents, uses a shared priority queue for the four review stages, and exports new research data. `npm run research` exports from a complete local archive and cache without making network requests. Run `npm run build` followed by `npm run validate` before sharing.
- `classify:flash` processes full public descriptions and available README text. Equivalent normalized inputs share one result. Cache keys include the task definitions, instructions, model aliases, and document content. A registry counter update alone does not invalidate a classification. Changes in head rank may promote an item to Pro. Bump the policy version for a new model release behind a stable alias.
- `classify:pro` independently reads the 300 highest npm observations including ties, priority task and channel matches, low-confidence or missing evidence, and selected relevant descriptions. `classify:audit` reviews this same pool against delegation and follow-up requirements. `classify:facts` checks work-assistant and phone capabilities separately for any potential personal, remote, or mobile match across passes. No reviewer receives previous labels, rankings, or browser edits in its prompt. Each pair of evidence references is verified against actual source lines. This checks the existence of the text, not the correctness of its interpretation.
- The public compressed cache stores only structured decisions. A provider-declined document is set aside and the public description is evaluated separately. By default, `node scripts/research.mjs` rejects incomplete analysis. The refresh job uses `--publish-reviewed` to withhold every preliminary label, explanation and citation until its required stages pass. The directory can refresh independently. Accounted pending rows must pass exact validation. The job retries missing stages from content-addressed checkpoints.
- Each batch gives the first slot to the highest priority review chain and keeps ordinary changed items moving. Inline raster image bytes in Markdown are omitted from the text request. Alt text, source line numbers and the full-document cache key stay intact. A version update can reuse decisions when the matching cached prior README and previous public decision are verified, only standalone release metadata or supported badges change, and every original evidence line maps exactly to the new document. Any changed claim or missing evidence requires fresh review.
- A pending item may show its last verified tags and date under `previous_track_review`. Historical tags do not enter current rankings. If interrupted, rerun the same workflow. Completed stages checkpoint into the ignored local cache. Credentials, raw provider responses, response IDs and full third-party documents stay outside Git.


## Outputs

- `dashboard-standalone.html` — Single-file offline dashboard (zero external CDN requests; open directly in a browser).
- `docs/index.html` & `docs/assets/*.json.gz` — Instant-boot static web build with content-hashed binary streaming assets for GitHub Pages.
- `docs/v1/` (built at deploy time via `npm run build:api`, gitignored) — Auth-free static JSON benchmark API (`/v1/baseline.json`, `/v1/track/{id}.json`, `/v1/plugin/{npm}.json`).
- `docs/og-card.png` — `1200×630` social share preview card.
- `reports/LATEST.md` & `reports/YYYY-MM-DD.md` — Concise daily ecosystem brief.
- `data/daily/YYYY-MM-DD.json` — Lightweight daily aggregate snapshots (raw gzip archives stay outside git in `$DSH_OBS_ARCHIVE_DIR`, defaulting to `~/dsh-observatory-archive`).
- `data/observatory-latest.json` — Compiled payload embedded into the dashboard.
- `data/coord-index.json.gz` and `data/research-index.json.gz` — paired directory records, task explanations, multi-pass provenance, and per-source eligibility.
- `data/track-cache.json.gz` — content-addressed Flash and Pro judgments for incremental updates.
- `data/verified.json` — public example checks for the displayed period.

## Public Content & Automation Readiness

- `scripts/validate.mjs` enforces `assertPublicText()` and `assertCleanBranding()` across generated datasets, reports, HTML builds, and docs to prevent accidental leakage of local paths or private metadata.
- `.github/workflows/daily-observatory.yml` schedules two off-peak refreshes per day (`04:15` & `20:15 CST`, guarded by `assertOffPeak()`), runs validation and tests, updates `docs/og-card.png`, and deploys `docs/` to GitHub Pages.

- Source-only pushes run a credential-free rebuild on Node 22. Publish with the scheduled or manually dispatched refresh on main. A direct update of the public HTML also triggers checked deployment. If only Pages delivery needs a retry, select `deploy_only` to validate and republish the committed snapshot without running any inference. Failed structural checks, builds or tests block publication. Cache recovery is best effort.
- `data/rank-history/` retains up to 35 observed ranking dates. `data/continuity-history.json.gz` records observed package and version changes. A missed refresh cannot be reconstructed as a day of zero activity.

## Acknowledgments & Design Inspiration

For V18–V20 we studied [DSH Plugin Atlas](https://github.com/vicfei/dsh-plugin-atlas), [DSH Plugin Radar](https://github.com/AdamPlatin123/dsh-plugin-radar), [npmcharts](https://github.com/cheapsteak/npmcharts.com), [DevStats](https://github.com/cncf/devstats), [OpenDigger](https://github.com/X-lab2017/open-digger), [uPlot](https://github.com/leeoniya/uPlot) and [OSSInsight](https://github.com/pingcap/ossinsight) for handling gaps, evidence, time alignment and account-level aggregation. Independent implementation with no upstream source copied. 零源码复制，独立洁净室实现。

The dashboard draws on Edward Tufte’s data-ink principles, the Financial Times Visual Vocabulary, the single-page clarity of Plausible and Umami, Observable Framework’s approach to interactive charts, and the architectural precision of Vercel Geist, Linear, and Tremor. This is a clean-room implementation. No upstream source code was copied.

We studied the bounded concurrency and queue tests of [p-limit](https://github.com/sindresorhus/p-limit) and implemented our own batch workers without copying its source. For the earlier V10 model, we examined [Transformers.js](https://github.com/huggingface/transformers.js) for local inference and [Model2Vec](https://github.com/MinishLab/model2vec) for efficient batch encoding. We implemented the pipeline independently without copying their source. Model and runtime licenses are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

We thank these projects for their public data and interfaces.

- [awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/) (`plugins.json` and `index.json` community catalog & static capability scanning)
- [npm Registry](https://www.npmjs.com/) / `dsh-plugin-catalog` mirror index
- [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) GitHub repository & release timeline
- [oxmumu3/dsh-ecosystem-feed](https://github.com/oxmumu3/dsh-ecosystem-feed) curated community event feed
