# DSH Ecosystem Observatory · V23 Benchmark & Agent Handoff Design System

## Weekly review

The header foregrounds the npm window and current review gaps. Expand it for source dates, the last complete revision and API access. One weekly brief links to track details. A creator or watchlist report opens the individual packages contributing to the change. Use the same cohort for both periods, label missing observations and keep on-demand external evidence distinct from snapshot values.

## Reading Order & Continuous-Scroll Chapter Nav

A public, static, zero-backend ecosystem benchmark for DeepSeek Harness plugin creators — pairing human-readable reference views with auth-free static JSON endpoints (`/v1/...`) that a creator's local Agent can fetch directly:

- **Topbar (`#masthead`):** Brand (`DSH 生态观测台 V23`), centered **Global Search Box (`#global-search-box`, `/` shortcut, `@scope/package`, `@owner`, closes cleanly on selection)**, `★ 点 Star`, `中/EN`, and Theme toggle. Sticks above the nav bar on desktop (`>680px`) and scrolls away cleanly on mobile (`<=680px`).
- **Scroll-Spy Chapter Nav (`#studio-tabs-bar16`):** Direct sibling below `#masthead`, keeping **only the compact `~38px` bar + mobile search-jump icon (`#mob-search-btn17`) sticky at `top: 0` on mobile**. All 4 chapters render continuously top-to-bottom (`我的数据 → 02 · 选方向避坑 → 03 · 生态大盘与头部打法 → 04 · 全量检索与生态体检`), auto-highlighting the active chapter via `rAF`-throttled Scroll-Spy (using `scrollLeft` math rather than `scrollIntoView()` to avoid iOS Safari sticky bounce) while keeping full bidirectional deep-link sync (`?tab=studio|tracks|ecosystem|directory` and legacy `#chapter-*` hashes).
- **Refresh status** · The top strip shows the UTC download cutoff, catalog and snapshot dates, a local delay warning and review coverage. The API shortcut remains available.

1. **Tab 1 — 我的数据 (`studio`, default):**
   - Compact sample/watchlist rail (clearly disclosing maintainer samples) + clean plugin header.
   - **Changes** · Full-board and common-package ranks use the same feed. List entrants by eligibility. Display two complete weeks with a per-weekday contribution and release context. Keep the 30-day window separate.
   - **Source comparison** · Show the common catalog observation and separately dated verification, including a signed gap.
   - **YouTube Studio-style Release Self-Comparison (`.rel-self16`)** + **2-Column Core Workspace (`.cols16`):** Left shows daily bars (with a direct visible `拉取近 30 天每日曲线与发版日` button and quiet background auto-verify on HTTP/HTTPS for uncached npm packages) + collapsible dual-source breakdown; Right shows full peer benchmarks (accurate `展开其余 N 款` count), wide zero-jump comparison modal (`#panel10.is-wide15`), and isolated attribution for upstream catalog auto-notes.
   - **Continue with your Agent (`#agent17`, 「接着问你的 Agent」):** 4 dynamic questions paired with a live stable JSON URL (`/v1/plugin/{npm}.json`), compact JSON preview, offline inline-JSON fallback copy, and endpoint directory.

2. **Tab 2 — 看方向 · 避坑 (`tracks`):**
   - **Track table** · Source, threshold and listing age define each group. Show numerator and denominator, with dated examples in a disclosure.
   - **Concentration** · Show both the full group and the qualified group. Three or fewer qualifying packages cannot establish a top-three warning.
   - Consistent ranking numbers: `>=30`-plugin tracks are numbered `1..N` identically whether collapsed or expanded; `<30`-plugin tracks sit below a clear `仅参考，不参与排序` divider labeled `—`.
   - Clicking any row expands inline Top-3 README hooks matching the active lens.

3. **Tab 3 — 生态 · 学头部 (`ecosystem`):**
   - **Continuity** · Owner migration, repeat publication, the smallest set of accounts reaching half of requests, and version-specific alternatives. Preserve missing values and censored periods.
   - **Empirical Winners Anatomy (`#winners-anatomy16`):** Stated strictly as observed correlations (`更新勤的插件，跑出率高 X 倍` — noting popular plugins also receive more maintenance; `声明 0.3.x 的插件，跑出率高 X 倍`).
   - **Breakout Newcomers (`#latecomers16`)** + **Lorenz Curve & Creator Archetypes (`#creators`)** with click-through Author Portfolio Drawer (`CR1`, `Gini`, 14d update rate, `0.3.x` rate).

4. **Tab 4 — 全量 · 体检 (`directory`):**
   - Search the complete directory and inspect declared ranges, unknowns and untested host targets separately.

5. **Neutral Footer Disclosure & Isolated Toolkit:**
   - Single collapsible disclosure for measurement methods, inference evidence and source limitations.
   - One calm **`站长开源工具 · MIT · 与榜单排名完全隔离`** card for `@oxmumu3/dsh-ui v2.7.0` placed strictly inside `#site-footer`, detached from all analytical findings.

## Visual, Performance & Engineering Tokens

- **Palette (`scripts/workbench.css`, `scripts/track.css`, `scripts/macro.css`):**
  - Light: `--canvas: #F7F8FA`, `--sheet: #FFFFFF`, `--subtle: #F3F4F7`, `--subtle-2: #E8EBF0`, `--line: #E3E6ED`, `--line-soft: #EEF0F4`, `--line-input: #CBD2DF`, `--ink: #0B0F19`, `--ink-2: #3B4252`, `--muted: #646D80`, `--signal-blue: #0062D1`, `--quiet9: #B3CEF5`, `--signal-teal: #0C7768`, `--signal-amber: #B45309`, `--signal-green: #067647`.
  - Dark: `--canvas: #090B10`, `--sheet: #10131A`, `--subtle: #161A24`, `--subtle-2: #1E2432`, `--line: #232938`, `--line-soft: #1A1F2C`, `--line-input: #31394D`, `--ink: #F2F5FC`, `--ink-2: #BAC3D6`, `--muted: #8892A6`, `--signal-blue: #66A8FF`, `--quiet9: #355079`, `--signal-teal: #2DD4BF`, `--signal-amber: #F59E0B`, `--signal-green: #34D399`.
- **Restraint & Surfaces:** `1280px` max container, `12px` architectural card radius, `1px` crisp borders, `tabular-nums` monospace numerals, zero CSS gradients, zero blurry `box-shadow`, zero `backdrop-filter`, and zero raw emoji icons (`14px` SVG stroke icons only).
- **Sub-Second Instant Boot + Content-Hashed Binary Streaming:**
  - Use embedded examples for first paint, then stream versioned search and evidence assets. Offline HTML carries the same payloads.
  - `dashboard-standalone.html` shares 100% identical UI chrome and client code while embedding `obs-coord-gz` and `obs-research` inline for zero-network local disk and sandboxed `srcdoc` viewing.
- **Responsive Breakpoints:** Verified across `1440×900` desktop, `760×900` zero-base-URL `setContent` side-pane, and `390×844` mobile with `overflowX: 0`.
