# DSH Ecosystem Observatory（DSH 插件生态日常观测台）

[![Daily Observatory Refresh](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml/badge.svg)](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Live Dashboard:** [https://oxmumu3.github.io/dsh-ecosystem-observatory/](https://oxmumu3.github.io/dsh-ecosystem-observatory/) · **Daily Brief:** [`reports/LATEST.md`](reports/LATEST.md)

An independent, zero-dependency observatory for tracking the DeepSeek Harness (DSH) plugin ecosystem over time — combining daily snapshots, denoised analytics, a concise Markdown brief, and a single-file offline-ready **Two-Act Creator-First Inline BI Workbench (V7)**.

> **Disclaimer**: Independent third-party community observatory. Not affiliated with or endorsed by DeepSeek.

## What's New in V7 · Two-Act Inline BI Workbench

- **ACT 01 · Creator Claim Dock & Portfolio Rollup**: Search any plugin name, npm package, or `@owner` handle (`/` shortcut) over the embedded gzipped catalog. Claim an entire author portfolio (up to 24 plugins locally via `localStorage`) in one click, inspect aggregate `30d npmmirror`, `Stars`, cross-day `Δ`, `≥500` active count, and `0.3.x` compatibility, or start immediately with 4 contrasting track archetype presets.
- **ACT 01 · Full-Width Inline 3-Layer Plugin BI Workbench**: Zero popup modals. Every search result, archetype preset, watchlist card, top-4 peer row, `?plugin=<owner>/<name>` deep link, or Radar `Diagnose ↑` action renders inline across 3 layers: (1) absolute KPIs and zero-interpolation daily trend SVG, (2) global/category percentile rulers, 5-rung step-up ladder (`Active`/`Starter` → `Top 25%` → `Top 10%` → `Top 3` → `#1`), category survival benchmarks (`≥500` active share and `p10` threshold), and clickable Top 4 peers, plus (3) rule-based red/blue-ocean, distribution, and `0.3.x` checks with a 1-click zero-key DSH handoff prompt.
- **ACT 02 · Macro Ecosystem Panorama**: Retains the full four-tier funnel, star deduplication strip, 23-category supply/demand quadrant and ledger (now including `≥500` active share and tighter ex-Top3 blue-ocean rules), honest timeline with hatched gaps, Lorenz & creator cohort analytics, 6-tab Radar, and `0.3.x` compatibility / static review panels.

## Key Methodology & Denoising Rules

1. **Four-tier scale separation**: Strictly separates `topic:dsh-plugin` GitHub repositories (noisy raw total), community-indexed entries (`plugins.json`, including GitHub-only entries without npm), standard `format: 1` npm-installable catalog entries (`index.json`), and active packages (at least 500 mirror downloads in 30 days). The active share uses only packages with mirror data.
2. **Monorepo deduplication**: Entries sharing a normalized GitHub `repo_base` (e.g. `#subpath` packages) are deduplicated when computing Star quantiles, buckets, and Lorenz/Pareto curves; standalone and raw views remain toggleable.
3. **Dual download signal (30-day rolling window)**: `plugins.json` reports a 30-day rolling download window alongside `downloadsNpm` and `downloadsNpmmirror`. Because global npm counts carry substantial mirror/CI/scanner baseline noise, the observatory surfaces `npmmirror` side-by-side as a lower-noise domestic desktop usage proxy and neutrally tracks high-raw / low-mirror skew.
4. **Honest historical timeline**: Real historical observation dates are connected with solid segments across consecutive days and dashed bridges with hatched `Data Gap` bands across missing intervals — zero linear interpolation and zero fabricated points.
5. **Compatibility & denoised static flags**: Parses `index.json` `versions[0].engines.dsh` using SemVer ranges (separating explicit `0.3.x`, open legacy ranges, `<0.3.0` capped packages, and undeclared engines). Known XML namespace false positives (`schemas.openxmlformats.org`, etc.) are filtered out of static capability flags and counted separately for transparency.
6. **Tightened blue-ocean rules & zero-key DSH handoff (0-AI)**: Classifies each category into deterministic tracks (`red_crowded`, `head_monopoly`, `blue_gap`, `balanced`), excluding single-title-dominated categories from false `blue_gap` labels, computes exact 5-rung rank-ladder gaps, surfaces `>=0.3.0-rc.1 <0.4.0-0` compatibility guidance, and builds a structured prompt for a creator's local DSH session without asking for any API key.

## Local Usage

Requires Node.js `>=22`. Zero external npm dependencies.

```bash
# Run full daily pipeline (collect -> analyze -> report -> build dashboard -> validate)
npm run run

# Individual stages
npm run collect
npm run analyze
npm run report
npm run build
npm run og        # Optional: renders docs/og-card.png when local headless shell is available
npm run validate
npm test
```

## Outputs

- `dashboard-standalone.html` — Single-file offline dashboard (zero external CDN requests; double-click to open instantaneously).
- `docs/index.html` — Identical static build ready for GitHub Pages.
- `docs/og-card.png` — `1200×630` social share preview card.
- `reports/LATEST.md` & `reports/YYYY-MM-DD.md` — Concise daily ecosystem brief.
- `data/daily/YYYY-MM-DD.json` — Lightweight daily aggregate snapshots (raw gzip archives stay outside git in `$DSH_OBS_ARCHIVE_DIR`, defaulting to `~/dsh-observatory-archive`).
- `data/observatory-latest.json` — Compiled payload embedded into the dashboard.

## Public Content & Automation Readiness

- `scripts/validate.mjs` enforces `assertPublicText()` across generated datasets, reports, HTML builds, and docs to prevent accidental leakage of local paths or private metadata.
- `.github/workflows/daily-observatory.yml` refreshes snapshots twice daily (`09:30` & `21:30 CST`), runs validation and tests, updates `docs/og-card.png`, and deploys `docs/` to GitHub Pages.

## Acknowledgments & Design Inspiration

The dashboard draws on Edward Tufte’s data-ink principles, the Financial Times Visual Vocabulary, the single-page clarity of Plausible and Umami, Observable Framework’s approach to interactive charts, and the architectural grids of Vercel and Tremor. This is a clean-room implementation. No upstream source code was copied.

We thank these projects for their public data and interfaces.

- [awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/) (`plugins.json` and `index.json` community catalog & static capability scanning)
- [npm Registry](https://www.npmjs.com/) / `dsh-plugin-catalog` mirror index
- [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) GitHub repository & release timeline
- [oxmumu3/dsh-ecosystem-feed](https://github.com/oxmumu3/dsh-ecosystem-feed) curated community event feed
