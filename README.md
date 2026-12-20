# DSH Ecosystem Observatory（DSH 插件生态日常观测台）

[![Daily Observatory Refresh](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml/badge.svg)](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Live Dashboard:** [https://oxmumu3.github.io/dsh-ecosystem-observatory/](https://oxmumu3.github.io/dsh-ecosystem-observatory/) · **Daily Brief:** [`reports/LATEST.md`](reports/LATEST.md) · **Design System:** [`DESIGN.md`](DESIGN.md)

This independent community observatory benchmarks DeepSeek Harness plugins using public catalog, npm, mirror, and repository documentation. It has no affiliation with DeepSeek. Search your own plugin by name, `@scope/package`, task, or `@owner`, or explore cross-track live samples starting with [DSH Dot](https://oxmumu3.github.io/dsh-ecosystem-observatory/?plugin=oxmumu3%2Fdsh-project-companion).

## V16 (Creator Studio)

- **4-Tab Creator Studio IA with Full URL Sync**: Reorganizes the dashboard into **`我的数据` (My Plugin)**, **`选方向 · 热点` (Pick a Track)**, **`生态 · 学头部` (Ecosystem & Leaders)**, and **`全量 · 体检` (Directory & Health)** with a centered global topbar search box and full URL query persistence (`tab`, `plugin`, `tSort`, `tLens`, `tDim`, `noMono`, `owner`) — keeping first-screen focus crisp without losing any historical or explorer views.
- **Creator-First Self-Diagnosis & Release Self-Comparison**: Displays unified same-window downloads benchmarked directly against the ecosystem median (`普通插件的 X.X 倍` + dashed daily reference line), 7-day momentum, nearest reachable milestone, YouTube Studio-style `t+7d` release cycle self-comparison, clean peer bars with wide zero-jump comparison modal, DSH prompt handoff, and offline `1200×630` PNG card export.
- **Viability Leaderboard, `N_eff` Concentration Guard & Verified Hooks**: Replaces the V15 quadrant chart with 3 verdict cards and a dual-lens (`npmmirror ≥500` vs `npm ≥3,000`) track leaderboard featuring `CR3`, `HHI`, `N_eff` (effective competitors), a **`排除头部垄断`** toggle, and inline expandable Top-3 README hooks (with upstream auto-notes cleanly isolated).
- **Winners Anatomy, Breakout Newcomers & Creator Portfolio Archetypes**: Surfaces live empirical correlations (latecomer Top-100 share, 14d active-update gap, `0.3.x` readiness), filters mega-repo ports out of `≤45d` breakout newcomers, labels creator portfolios (`单爆旗舰` / `矩阵连发` / `多品均衡` / `单品`), and provides a click-through **Author Portfolio Drawer** (`CR1`, `Gini`, 14d update rate, full clickable portfolio).
- **Transparent Disclosure & Contextual Toolkit**: Consolidates all methodological caveats and maintainer affiliation into a single collapsible footer disclosure (`#data-notes16`), and places the MIT-licensed companion toolkit [`@oxmumu3/dsh-ui`](https://github.com/oxmumu3/dsh-ui) strictly in contextual workflow slots with zero ranking preference.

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
npm run validate
npm test
```

### Updating the classification

The reading experience is offline. Updating model judgments sends public documentation to the DeepSeek API and can incur charges. Only set `DEEPSEEK_API_KEY` in the process environment or as an Actions environment secret. Set a positive `OBS_MAX_CNY` budget before starting a paid run. Run `npm run run` to collect, analyze, fetch documents, process changes, render, and validate. The included workflow sets a 10 CNY estimate limit per fresh runner and refreshes during off-peak hours at `07:30` and `21:30` Asia/Shanghai (`50%` off-peak discount window). Paid batch runs enforce `assertOffPeak()` in `scripts/batch.mjs` and refuse weekday peak windows (`09:00–12:00` and `14:00–18:00` CST) unless `OBS_ALLOW_PEAK=1` is explicitly set, preventing delayed runners from burning 2× peak rates. Set up the `observatory-inference` environment restricted to the `main` branch and place its API key there. Only the classification step receives that secret. A failed refresh preserves the last published page. Public README files and any completed decisions from a failed run are cached separately for recovery.

- `npm run docs:fetch` collects documents for the current archived catalog. Match repository subpaths before fetching. Try version tags, current branches, and alternative sources. A branch or package page can differ from the snapshot. Unresolved listings keep their public descriptions. Retry temporary errors before treating any source as missing. Cached branch documents are rechecked every three days, version tags every thirty days, and missing documents daily. Changed versions get new document lookups.
- `npm run classify:plan` checks current inputs against local and committed decisions with no API calls. A new upstream result can change which additional checks are due. An empty raw archive requires collection first.
- `npm run research:refresh` fetches documents, runs the four paid steps, and exports new research data. `npm run research` exports from a complete local archive and cache without making network requests. Run `npm run build` followed by `npm run validate` before sharing.
- `classify:flash` processes full public descriptions and available README text. Equivalent normalized inputs share one result. Cache keys include the task definitions, instructions, model aliases, and document content. A registry counter update alone does not invalidate a classification. Changes in head rank may promote an item to Pro. Bump the policy version for a new model release behind a stable alias.
- `classify:pro` independently reads the 300 highest npm observations including ties, priority task and channel matches, low-confidence or missing evidence, and selected relevant descriptions. `classify:audit` reviews this same pool against delegation and follow-up requirements. `classify:facts` checks work-assistant and phone capabilities separately for any potential personal, remote, or mobile match across passes. No reviewer receives previous labels, rankings, or browser edits in its prompt. Each pair of evidence references is verified against actual source lines. This checks the existence of the text, not the correctness of its interpretation.
- The public compressed cache stores only structured decisions. A provider-declined document is set aside and the public description is evaluated separately. Missing model results prevent publish. Budget accounting estimates from API token usage and published CNY rates, with reservations for outstanding requests. The private ledger is per snapshot and policy within the same local environment. A new CI runner starts a fresh ledger. For a rate change check [provider pricing](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) and adjust the estimator in `scripts/batch.mjs`.
- If interrupted, rerun the same phase. Successful results checkpoint into the ignored local cache. A fresh clone can reuse the committed decision cache. Credentials, response IDs, billing logs, and full third-party documents stay outside Git.

## Outputs

- `dashboard-standalone.html` — Single-file offline dashboard (zero external CDN requests; open directly in a browser).
- `docs/index.html` & `docs/assets/*.json.gz` — Instant-boot static web build with content-hashed binary streaming assets for GitHub Pages.
- `docs/og-card.png` — `1200×630` social share preview card.
- `reports/LATEST.md` & `reports/YYYY-MM-DD.md` — Concise daily ecosystem brief.
- `data/daily/YYYY-MM-DD.json` — Lightweight daily aggregate snapshots (raw gzip archives stay outside git in `$DSH_OBS_ARCHIVE_DIR`, defaulting to `~/dsh-observatory-archive`).
- `data/observatory-latest.json` — Compiled payload embedded into the dashboard.
- `data/coord-index.json.gz` and `data/research-index.json.gz` — paired directory records, task explanations, multi-pass provenance, and per-source eligibility.
- `data/track-cache.json.gz` — content-addressed Flash and Pro judgments for incremental updates.
- `data/verified.json` — public example checks for the displayed period.

## Public Content & Automation Readiness

- `scripts/validate.mjs` enforces `assertPublicText()` and `assertCleanBranding()` across generated datasets, reports, HTML builds, and docs to prevent accidental leakage of local paths or private metadata.
- `.github/workflows/daily-observatory.yml` refreshes snapshots twice daily during off-peak hours (`07:30` & `21:30 CST`, guarded by `assertOffPeak()`), runs validation and tests, updates `docs/og-card.png`, and deploys `docs/` to GitHub Pages.

## Acknowledgments & Design Inspiration

The dashboard draws on Edward Tufte’s data-ink principles, the Financial Times Visual Vocabulary, the single-page clarity of Plausible and Umami, Observable Framework’s approach to interactive charts, and the architectural precision of Vercel Geist, Linear, and Tremor. This is a clean-room implementation. No upstream source code was copied.

We studied the bounded concurrency and queue tests of [p-limit](https://github.com/sindresorhus/p-limit) and implemented our own batch workers without copying its source. For the earlier V10 model, we examined [Transformers.js](https://github.com/huggingface/transformers.js) for local inference and [Model2Vec](https://github.com/MinishLab/model2vec) for efficient batch encoding. We implemented the pipeline independently without copying their source. Model and runtime licenses are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

We thank these projects for their public data and interfaces.

- [awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/) (`plugins.json` and `index.json` community catalog & static capability scanning)
- [npm Registry](https://www.npmjs.com/) / `dsh-plugin-catalog` mirror index
- [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) GitHub repository & release timeline
- [oxmumu3/dsh-ecosystem-feed](https://github.com/oxmumu3/dsh-ecosystem-feed) curated community event feed
