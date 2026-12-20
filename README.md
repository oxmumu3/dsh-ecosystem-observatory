# DSH Ecosystem Observatory（DSH 插件生态日常观测台）

[![Daily Observatory Refresh](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml/badge.svg)](https://github.com/oxmumu3/dsh-ecosystem-observatory/actions/workflows/daily-observatory.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Live Dashboard:** [https://oxmumu3.github.io/dsh-ecosystem-observatory/](https://oxmumu3.github.io/dsh-ecosystem-observatory/) · **Daily Brief:** [`reports/LATEST.md`](reports/LATEST.md) · **Design System:** [`DESIGN.md`](DESIGN.md)

An independent, zero-dependency observatory for tracking the DeepSeek Harness (DSH) plugin ecosystem over time — combining daily snapshots, denoised supply-demand analytics, a concise Markdown brief, and a single-file offline-ready **Creator BI Workbench & Macro Panorama**.

> **Disclaimer**: Independent third-party community observatory. Not affiliated with or endorsed by DeepSeek.

## Highlights

- **Command & Author Portfolio Dock**: Search any plugin name, npm package, or `@owner` handle (`/` shortcut) over the embedded gzipped catalog. Subscribe to an entire author portfolio (up to 24 plugins locally via `localStorage`) in one click to inspect aggregate `30d npmmirror` downloads, GitHub Stars, cross-day `Δ`, `≥500` active count, and `0.3.x` readiness — or explore immediately via 4 contrasting track sample pills.
- **Unified Inline Plugin BI Sheet**: Zero popup modals. Every search selection, sample pill, portfolio switcher card, peer row, `?plugin=<owner>/<name>` deep link, or Radar `Diagnose ↑` jump renders inline across four hairline-divided zones:
  1. **Specimen Header**: author handle, category, version, soft borderless ocean-tier & `0.3.x` status pills, shareable deep link, and same-author sibling strip.
  2. **4-Column Telemetry & Percentile Strip**: `30d npmmirror` net downloads (vs. `~80` registry sync baseline), in-category & global rank bars, GitHub Stars, total downloads, mirror share, and `engines.dsh` release status.
  3. **Category Distribution Histogram & 5-Rung Milestone Track**: live 5-bucket SVG distribution chart positioning any of the `16,552` plugins inside its category (with instant tabs for zero-interpolation historical trends), a connected horizontal milestone rail (`≥500 Active` → `Top 25%` → `Top 10%` → `Top 3` → `#1`) showing exact `+N` step-up gaps, and clickable Top 4 category peers.
  4. **Deterministic Diagnosis & Zero-Key DSH Handoff**: rule-based track supply/demand verdict (with clickable blue-ocean categories and underserved scenarios), npm distribution & `≥500` active threshold check, `>=0.3.0-rc.1 <0.4.0-0` compatibility guidance, and a 1-click local DSH analysis prompt builder requiring zero API keys.
- **Macro Ecosystem Panorama**: Detached architectural sheets covering the four-tier scale funnel, monorepo-deduplicated Star quantiles, 23-category supply-demand quadrant & 13-column ledger (with `≥500` active share and ex-Top3 blue-ocean classification), honest historical timeline with hatched data-gap bands, Lorenz & creator cohort retention, 6-tab Ecosystem Radar, and `0.3.x` compatibility / denoised static capability review.

## Key Methodology & Denoising Rules

1. **Four-tier scale separation**: Strictly separates `topic:dsh-plugin` GitHub repositories (noisy raw total), community-indexed entries (`plugins.json`, including GitHub-only entries without npm), standard `format: 1` npm-installable catalog entries (`index.json`), and active packages (`≥500` mirror downloads in 30 days, evaluated across tracked mirror packages).
2. **Monorepo deduplication**: Entries sharing a normalized GitHub `repo_base` (e.g. `#subpath` packages) are deduplicated when computing Star quantiles, buckets, and Lorenz/Pareto curves; standalone and raw views remain toggleable.
3. **Dual download signal (30-day rolling window)**: `plugins.json` reports a 30-day rolling download window alongside `downloadsNpm` and `downloadsNpmmirror`. Because global npm counts carry substantial mirror/CI/scanner baseline noise, the observatory surfaces `npmmirror` side-by-side as a lower-noise domestic desktop usage proxy and neutrally tracks high-raw / low-mirror skew.
4. **Honest historical timeline**: Real historical observation dates are connected with solid segments across consecutive days and dashed bridges with hatched `Data Gap` bands across missing intervals — zero linear interpolation and zero fabricated points.
5. **Compatibility & denoised static flags**: Parses `index.json` `versions[0].engines.dsh` using SemVer ranges (separating explicit `0.3.x`, open legacy ranges, `<0.3.0` capped packages, and undeclared engines). Known XML namespace false positives (`schemas.openxmlformats.org`, etc.) are filtered out of static capability flags and counted separately for transparency.
6. **Ex-Top3 blue-ocean rules & zero-key DSH handoff**: Classifies each category into deterministic tracks (`red_crowded`, `head_monopoly`, `blue_gap`, `balanced`), excluding single-title-dominated categories from false `blue_gap` labels, computes exact 5-rung milestone gaps, surfaces `>=0.3.0-rc.1 <0.4.0-0` compatibility guidance, and builds a structured prompt for a creator's local DSH session without asking for any API key.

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

- `scripts/validate.mjs` enforces `assertPublicText()` and `assertCleanBranding()` across generated datasets, reports, HTML builds, and docs to prevent accidental leakage of local paths or private metadata.
- `.github/workflows/daily-observatory.yml` refreshes snapshots twice daily (`09:30` & `21:30 CST`), runs validation and tests, updates `docs/og-card.png`, and deploys `docs/` to GitHub Pages.

## Acknowledgments & Design Inspiration

The dashboard draws on Edward Tufte’s data-ink principles, the Financial Times Visual Vocabulary, the single-page clarity of Plausible and Umami, Observable Framework’s approach to interactive charts, and the architectural precision of Vercel Geist, Linear, and Tremor. This is a clean-room implementation. No upstream source code was copied.

We thank these projects for their public data and interfaces.

- [awesome-dsh-plugin.com](https://awesome-dsh-plugin.com/) (`plugins.json` and `index.json` community catalog & static capability scanning)
- [npm Registry](https://www.npmjs.com/) / `dsh-plugin-catalog` mirror index
- [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) GitHub repository & release timeline
- [oxmumu3/dsh-ecosystem-feed](https://github.com/oxmumu3/dsh-ecosystem-feed) curated community event feed
