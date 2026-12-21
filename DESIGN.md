# DSH Ecosystem Observatory · V17 Benchmark & Agent Handoff Design System

## Reading Order & Continuous-Scroll Chapter Nav

A public, static, zero-backend ecosystem benchmark for DeepSeek Harness plugin creators — pairing human-readable reference views with auth-free static JSON endpoints (`/v1/...`) that a creator's local Agent can fetch directly:

- **Topbar (`#masthead`):** Brand (`DSH 生态观测台 V17`), centered **Global Search Box (`#global-search-box`, `/` shortcut, `@scope/package`, `@owner`, closes cleanly on selection)**, `★ 点 Star`, `中/EN`, and Theme toggle. Sticks above the nav bar on desktop (`>680px`) and scrolls away cleanly on mobile (`<=680px`).
- **Scroll-Spy Chapter Nav (`#studio-tabs-bar16`):** Direct sibling below `#masthead`, keeping **only the compact `~38px` bar + mobile search-jump icon (`#mob-search-btn17`) sticky at `top: 0` on mobile**. All 4 chapters render continuously top-to-bottom (`我的数据 → 02 · 选方向避坑 → 03 · 生态大盘与头部打法 → 04 · 全量检索与生态体检`), auto-highlighting the active chapter via `rAF`-throttled Scroll-Spy (using `scrollLeft` math rather than `scrollIntoView()` to avoid iOS Safari sticky bounce) while keeping full bidirectional deep-link sync (`?tab=studio|tracks|ecosystem|directory` and legacy `#chapter-*` hashes).
- **Universal Link & Recovery Conventions:** Top orientation strip (`.value-bar17`) states the station's benchmark-plus-Agent value upfront with a jump link to `#agent17`. Every plugin name and `@owner` carries an explicit external GitHub/npm link (`↗`, never nested inside `<button>`), while row/card clicks perform in-app inspection (`→`). Stale cached HTML hitting a deleted hashed asset triggers one guarded reload and falls back to an explicit recovery card in both `#tracks-studio16` and `#macro9`.

1. **Tab 1 — 我的数据 (`studio`, default):**
   - Compact sample/watchlist rail (clearly disclosing maintainer samples) + clean plugin header.
   - **What Changed (`#chg17`, 「这周变了什么」):** Real snapshot-diff changelog computed from daily archives (`2026-12-19` onward, automatically widening to exact 7d comparisons) plus verified 7d download & release counts: Downloads (`问 Agent 为什么`), Releases & Stars, Overall Rank (`看是谁` expandable overtaken/overtook lists), and Primary Track lead/gap + new entrants.
   - **3-Answer Headline Grid (`.ans16`):** Primary same-window downloads paired immediately with **cross-source mirror verification** (`国内镜像 X 次 · 已过/未过 500 活跃线`); replaces `普通插件的 X.X 倍` with an amber burst/divergence warning whenever concentrated in 1–3 days or when high npm disagrees with `<500` mirror; global & primary-track rank; nearest reachable milestone.
   - **YouTube Studio-style Release Self-Comparison (`.rel-self16`)** + **2-Column Core Workspace (`.cols16`):** Left shows daily bars (with a direct visible `拉取近 30 天每日曲线与发版日` button and quiet background auto-verify on HTTP/HTTPS for uncached npm packages) + collapsible dual-source breakdown; Right shows full peer benchmarks (accurate `展开其余 N 款` count), wide zero-jump comparison modal (`#panel10.is-wide15`), and isolated attribution for upstream catalog auto-notes.
   - **Continue with your Agent (`#agent17`, 「接着问你的 Agent」):** 4 dynamic questions paired with a live stable JSON URL (`/v1/plugin/{npm}.json`), compact JSON preview, offline inline-JSON fallback copy, and endpoint directory.

2. **Tab 2 — 看方向 · 避坑 (`tracks`):**
   - 3 verdict cards (highest open viability, most crowded, top-heavy alert) + sortable **55 AI Task / 23 Category** (Chinese-localized labels) viability leaderboard.
   - **Active-only concentration metrics:** `活跃前 3 占` (and `等效活跃玩家` inside the expandable drawer) are calculated strictly over viable plugins (`国内镜像 ≥500` or `官方源 ≥3,000`), preventing low-volume bot noise from masking monopolies. Toggle **`排除头部通吃（活跃前 3 占 ≥70%）`** replaces raw technical codes.
   - Consistent ranking numbers: `>=30`-plugin tracks are numbered `1..N` identically whether collapsed or expanded; `<30`-plugin tracks sit below a clear `仅参考，不参与排序` divider labeled `—`.
   - Clicking any row expands inline Top-3 README hooks matching the active lens.

3. **Tab 3 — 生态 · 学头部 (`ecosystem`):**
   - 4 compact KPI tiles + collapsible 4-tier denoising funnel (`8,782` catalog npm rows / `8,781` index.json packages / `8,755` matched comparable) & star histogram + 4-month growth trajectory chart (`#timeline`).
   - **Empirical Winners Anatomy (`#winners-anatomy16`):** Stated strictly as observed correlations (`更新勤的插件，跑出率高 X 倍` — noting popular plugins also receive more maintenance; `声明 0.3.x 的插件，跑出率高 X 倍`).
   - **Breakout Newcomers (`#latecomers16`)** + **Lorenz Curve & Creator Archetypes (`#creators`)** with click-through Author Portfolio Drawer (`CR1`, `Gini`, 14d update rate, `0.3.x` rate).

4. **Tab 4 — 全量 · 体检 (`directory`):**
   - Full searchable `8,755`-package explorer (`#radar`) with registry switcher (`npm 官方源 | 镜像站 | 两站合计`), localized category labels, plus `0.3.x` compatibility & denoised host permission audit (`#compat`, `#security`).

5. **Neutral Footer Disclosure & Isolated Toolkit:**
   - Single collapsible footer disclosure (`#data-notes16`) documenting bot floor, cross-source spike guard, active-only concentration, `12/19` snapshot-diff start date, `/v1/` static JSON API, `8,782 / 8,781 / 8,755` counts, and maintainer affiliation (`DSH Dot` & `@oxmumu3/dsh-ui`).
   - One calm **`站长开源工具 · MIT · 与榜单排名完全隔离`** card for `@oxmumu3/dsh-ui v2.7.0` placed strictly inside `#site-footer`, detached from all analytical findings.

## Visual, Performance & Engineering Tokens

- **Palette (`scripts/workbench.css`, `scripts/track.css`, `scripts/macro.css`):**
  - Light: `--canvas: #F7F8FA`, `--sheet: #FFFFFF`, `--subtle: #F3F4F7`, `--subtle-2: #E8EBF0`, `--line: #E3E6ED`, `--line-soft: #EEF0F4`, `--line-input: #CBD2DF`, `--ink: #0B0F19`, `--ink-2: #3B4252`, `--muted: #646D80`, `--signal-blue: #0062D1`, `--quiet9: #B3CEF5`, `--signal-teal: #0C7768`, `--signal-amber: #B45309`, `--signal-green: #067647`.
  - Dark: `--canvas: #090B10`, `--sheet: #10131A`, `--subtle: #161A24`, `--subtle-2: #1E2432`, `--line: #232938`, `--line-soft: #1A1F2C`, `--line-input: #31394D`, `--ink: #F2F5FC`, `--ink-2: #BAC3D6`, `--muted: #8892A6`, `--signal-blue: #66A8FF`, `--quiet9: #355079`, `--signal-teal: #2DD4BF`, `--signal-amber: #F59E0B`, `--signal-green: #34D399`.
- **Restraint & Surfaces:** `1280px` max container, `12px` architectural card radius, `1px` crisp borders, `tabular-nums` monospace numerals, zero CSS gradients, zero blurry `box-shadow`, zero `backdrop-filter`, and zero raw emoji icons (`14px` SVG stroke icons only).
- **Sub-Second Instant Boot + Content-Hashed Binary Streaming:**
  - `docs/index.html` pre-renders the first-paint workbench & 4-tier funnel and embeds a compact `obs-boot` seed so initial HTML transfer is `< 200 KB` gzipped (rendering interactively at `0ms`), then streams content-hashed `./assets/core-<hash>.json.gz` (`~580 KB`, unlocking all `16,552` plugins and `8,512` macro rankings) and `./assets/evidence-<hash>.json.gz` (`~4.9 MB` long-tail README quotes) with immutable browser caching.
  - `dashboard-standalone.html` shares 100% identical UI chrome and client code while embedding `obs-coord-gz` and `obs-research` inline for zero-network local disk and sandboxed `srcdoc` viewing.
- **Responsive Breakpoints:** Verified across `1440×900` desktop, `760×900` zero-base-URL `setContent` side-pane, and `390×844` mobile with `overflowX: 0`.
