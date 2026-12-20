# DSH Ecosystem Observatory · V16 Creator Studio Design System

## Reading Order & 4-Tab Creator Studio Architecture

Modeled after creator analytics studios (e.g., YouTube Studio, Xiaohongshu Creator Service Platform, SteamDB/Gamalytic) while staying 100% static, zero-backend, and URL-shareable:

- **Topbar (`#masthead`):** Brand (`DSH 生态观测台 V16`), centered **Global Search Box (`#global-search-box`, `/` shortcut, `@scope/package`, `@owner`)**, `★ 点 Star`, `中/EN`, and Theme toggle.
- **Studio Tab Bar (`#studio-tabs16`):** 4 focused views with full bidirectional URL sync (`?tab=studio|tracks|ecosystem|directory&plugin=...&tSort=...&tLens=...&tDim=...&noMono=1&owner=...`, plus legacy `#chapter-*` hash redirects).

1. **Tab 1 — 我的数据 (`studio`, default):**
   - Compact sample/watchlist rail (clearly disclosing maintainer samples), clean plugin header, **3-Answer Headline Grid (`.ans16`)**: 30d same-window downloads + median multiple (`普通插件的 X.X 倍`) + 7d momentum; global & primary-track rank; nearest reachable milestone (`前 3%` / `前 1%` / `#10` etc.).
   - **YouTube Studio-style Release Self-Comparison (`.rel-self16`)**: Ranks the latest full `t+7d` release cycle against prior complete cycles on packages with daily series (falls back to same-month cohort rank otherwise).
   - **2-Column Core Workspace (`.cols16`):** Left shows daily npm bars with a dashed `普通插件日均 41` reference line + collapsible dual-source breakdown, lifetime pulls & live recheck drawer; Right shows clean peer benchmarks with progress bars, wide zero-jump comparison modal (`#panel10.is-wide15`), and isolated attribution for upstream catalog auto-notes.
   - Footer strip pairs 3 crisp delivery/compat checks with `预览 Prompt`, `导出名片` (`1200×630` PNG), and `复制这页数据，回 DSH 分析`.

2. **Tab 2 — 选方向 · 热点 (`tracks`):**
   - Replaces the flawed V15 quadrant SVG with **3 verdict cards** (best open viability, most crowded, winner-take-all alert) + sortable **55 AI Task / 23 Category Viability Leaderboard**.
   - Dual-guard concentration metrics: **`CR3`**, **`HHI`**, and **`N_eff` (effective competitors = `1/Σs²`)** with **`排除头部垄断 (CR3≥70% / HHI≥2500)`** toggle and dual viability lenses (`国内镜像 ≥500` vs `官方源 ≥3,000`).
   - Clicking any row expands inline **Verified Hooks** (Top 3 winners' cleaned README excerpts + channel tags + drill-through to Tab 1 or Tab 4).

3. **Tab 3 — 生态 · 学头部 (`ecosystem`):**
   - 4 compact KPI tiles + collapsible 4-tier denoising funnel & star histogram + 4-month growth trajectory chart (`#timeline`).
   - **Empirical Winners Anatomy (`#winners-anatomy16`)**: Live correlations on Top 100 latecomers, 14d active-update viability gap, and `0.3.x` readiness correlation (explicitly framed as correlation, not causal boost).
   - **Breakout Newcomers (`#latecomers16`)**: `≤45d` entrants reaching Track Top 20% with default filter excluding mega-repo ports (`isMono || stars>=500 || ownerPkgs>=8`).
   - **Lorenz Curve + Creator Archetypes (`#creators`)**: Tags creators as `单爆旗舰` / `矩阵连发` / `多品均衡` / `单品` and opens an **Author Portfolio Drawer** (`CR1`, `Gini`, 14d update rate, `0.3.x` rate, full clickable portfolio).

4. **Tab 4 — 全量 · 体检 (`directory`):**
   - Full searchable `8,755`-package explorer (`#radar`) with registry switcher (`npm 官方源 | 镜像站 | 两站合计`), plus `0.3.x` compatibility & denoised host permission audit (`#compat`, `#security`).

5. **Ethical Toolkit & Unified Disclosure:**
   - Contextual, explicitly badged **`站长开源工具 · MIT`** card for `@oxmumu3/dsh-ui v2.7.0` placed strictly beneath Tab 2 tracks and Tab 3 winners breakdown (zero causal ranking claims).
   - Single collapsible footer disclosure (`#data-notes16`) documenting bot floor, regional mirror skew, AI classification limits, upstream auto-note stripping, and maintainer affiliation (`DSH Dot` & `@oxmumu3/dsh-ui`, zero algorithmic weighting).

## Visual, Performance & Engineering Tokens

- **Palette (`scripts/workbench.css`, `scripts/track.css`, `scripts/macro.css`):**
  - Light: `--canvas: #F7F8FA`, `--sheet: #FFFFFF`, `--subtle: #F3F4F7`, `--subtle-2: #E8EBF0`, `--line: #E3E6ED`, `--line-soft: #EEF0F4`, `--line-input: #CBD2DF`, `--ink: #0B0F19`, `--ink-2: #3B4252`, `--muted: #646D80`, `--signal-blue: #0062D1`, `--quiet9: #B3CEF5`, `--signal-teal: #0C7768`, `--signal-amber: #B45309`, `--signal-green: #067647`.
  - Dark: `--canvas: #090B10`, `--sheet: #10131A`, `--subtle: #161A24`, `--subtle-2: #1E2432`, `--line: #232938`, `--line-soft: #1A1F2C`, `--line-input: #31394D`, `--ink: #F2F5FC`, `--ink-2: #BAC3D6`, `--muted: #8892A6`, `--signal-blue: #66A8FF`, `--quiet9: #355079`, `--signal-teal: #2DD4BF`, `--signal-amber: #F59E0B`, `--signal-green: #34D399`.
- **Restraint & Surfaces:** `1280px` max container, `12px` architectural card radius, `1px` crisp borders, `tabular-nums` monospace numerals, zero CSS gradients, zero blurry `box-shadow`, zero `backdrop-filter`, and zero raw emoji icons (`14px` SVG stroke icons only).
- **Sub-Second Instant Boot + Content-Hashed Binary Streaming:**
  - `docs/index.html` pre-renders the first-paint workbench & 4-tier funnel and embeds a compact `obs-boot` seed so initial HTML transfer is `< 200 KB` gzipped (rendering interactively at `0ms`), then streams content-hashed `./assets/core-<hash>.json.gz` (`~580 KB`, unlocking all `16,552` plugins and `8,512` macro rankings) and `./assets/evidence-<hash>.json.gz` (`~4.9 MB` long-tail README quotes) with immutable browser caching.
  - `dashboard-standalone.html` shares 100% identical UI chrome and client code while embedding `obs-coord-gz` and `obs-research` inline for zero-network local disk and sandboxed `srcdoc` viewing.
- **Responsive Breakpoints:** Verified across `1440×900` desktop, `760×900` zero-base-URL `setContent` side-pane, and `390×844` mobile with `overflowX: 0`.
