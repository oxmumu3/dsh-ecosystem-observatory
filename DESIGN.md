# DSH Ecosystem Observatory · V12 Design System

## Reading Order & Product Framing

1. **Creator Command & Sample Explorer Stage (`#creator-dock`, `.title9`).**
   - Make first-glance purpose unmistakable: any plugin author or evaluator can search **their own plugin** across the embedded catalog by product title, `@scope/package`, user task, or `@owner` (`/` shortcut, `44px` high-contrast command input with `3px` `--tint-blue` focus ring and 1-click author portfolio claim).
   - When no watchlist is saved (`watchlist.length === 0`), render the single-row **Sample Switcher Bar** (`● 示例体验` / `Sample`) offering 5 cross-author representative tracks (`DSH Dot`, `dsh-mobile-plugin`, `usage-billing`, `dsh-memory`, `发现好插件`), random shuffle, and a quiet search-focus action.
   - Unless opened via a `?plugin=` deep link or chosen from search/tables, mark the initial sample specimen in `.title9` with a soft-blue **`示例预览`** (`Sample preview`) pill and **`换看我的插件 →`** prompt (`state.isSample`). Selecting a result from search or Radar clears sample framing; following a plugin switches the badge to soft-green **`● 已关注`** (`Watching`).
   - When subscribed (`watchlist.length >= 1`), display the portfolio rollup alongside 4-column switcher tiles showing plugin name, primary task pill, 30-day pulls with global top percentage, and stars.

2. **Specimen Identity & Provenance (`.title9`, `.author9`).**
   - Identify the plugin, its verified primary/secondary tasks, and the separate directory classification. Unfold the public description to inspect the author, sibling packages, and declared `engines.dsh` compatibility range.

3. **Two-Source 30-Day Equation & Daily Release Context (`.downloads9`).**
   - Read the 30-day equation left to right (`npm registry + third-party mirror = non-deduplicated two-source total`) over aligned UTC dates. Keep npm lifetime dates and the last observed day together. Render the 30-day daily npm bar chart with publication dates marked as context without claiming causality. Single-package public registry rechecks disclose any delta against the catalog snapshot without transmitting the local watchlist.

4. **Task Evidence, Peer Ordering & Multi-Pass Boundary Transparency (`.near9`, `.cmp9`).**
   - Display task-based peers alongside download counts with one supporting quote for the active task (stripping leading markdown list bullets from peer summaries).
   - **Peer Ordering Toggle (`state.peerSort`):** Separate **`按下载规模` (`By volume`)** — largest traffic in the active track — from **`按任务相关度` (`Closest match`)** — functionally closest peers computed from multi-task overlap (`tracks.peers`), paired with manual side-by-side picker (`自选对比`).
   - **Boundary Contenders & Rank Sensitivity (`.boundary12`):** Surface packages where early `Flash` and initial `Pro` passes matched the active task before strict main-README review placed them in an adjacent track (such as `lemoncat7/dsh-partner` relative to `DSH Dot`), disclosing exact rank sensitivity (`#rank / adjusted denominator`) with 1-click comparison.
   - **Inline Comparison & Review Trail (`.cmp9`):** Insert the comparison table directly below `.title9` while keeping the selected specimen in view. Whenever `Flash`, initial `Pro`, and final adjudicated tasks diverge, include a **`多轮判断轨迹` (`Review trail`)** row (`Flash 初判 → Pro 初核 → 最终核定`).

5. **Source-Consistent Ranks & Macro Panorama (`.rank9`, `#macro9`).**
   - Keep the rank source selector attached to the snapshot count, always showing explicit denominators. Propagate one source selection consistently across plugin ranks, portfolio rollups, category tables, concentration curves, creator cohorts, and rankings. Place category bins, 5-rung milestones, and the zero-key local DSH analysis prompt in expandable details. Keep repository-level stars, catalog history, and host engine declarations distinct from download volume.

## Visual & Engineering Tokens

- **Palette (`scripts/workbench.css`, `scripts/track.css`, `scripts/macro.css`):**
  - Light: `--canvas: #F6F7F9`, `--sheet: #FFFFFF`, `--subtle: #F4F4F5`, `--subtle-2: #EBEBEF`, `--line: #E4E4E7`, `--line-soft: #F0F0F2`, `--line-strong: #18181B`, `--ink: #101725`, `--ink-2: #41495B`, `--muted: #616572`, `--signal-blue: #115FCF`, `--quiet9: #ADCDF4`, `--signal-teal: #0D7A6B`, `--signal-amber: #B45309`, `--signal-green: #067647`, plus borderless `--tint-*` status washes.
  - Dark: `--canvas: #0A0E15`, `--sheet: #101217`, `--subtle: #161920`, `--subtle-2: #1E222B`, `--line: #222630`, `--line-soft: #1A1D26`, `--line-strong: #F4F5F8`, `--ink: #EFF3FC`, `--ink-2: #B9C5DC`, `--muted: #A4AEBE`, `--signal-blue: #79B3FF`, `--quiet9: #395378`, `--signal-teal: #2DD4BF`, `--signal-amber: #F59E0B`, `--signal-green: #34D399`.
- **Restraint & Surfaces:** Bound content at `1280px` in detached `12px`-rounded sheets separated by `1px` rules and `--line-soft` hairlines. Enforce `tabular-nums` on every counter, rank, and axis. Zero CSS gradients, zero `box-shadow` elevation, zero `backdrop-filter` blur, and zero raw emoji icons (`14px` SVG stroke icons only). Pair every color signal with a label, figure, or line style.
- **Motion:** Limit transitions to `160ms cubic-bezier(0.16, 1, 0.3, 1)` on interactive pills, sample switching, and workbench refresh feedback, disabled when `prefers-reduced-motion: reduce`.
- **Progressive First-Paint Streaming:** Place `<script id="obs-research" type="text/plain">` after the main client script so the sticky topbar, Creator Command Dock, and initial workbench shell render synchronously from compact metadata (`obs-data` + `obs-verified`) before decompressing `obs-coord-gz` and `obs-research` on `DOMContentLoaded`. Both `docs/index.html` and `dashboard-standalone.html` remain byte-identical offline builds.
- **Evidence Integrity & Local Edits:** Distinguish `Flash`, `Pro` review, feature checks, and browser-local overrides in `#panel10`. Always preserve original model outputs and verifiable line quotes; local edits update recommendations and track ranks on the current origin with undo, JSON export/import, and an explicit unclassified state.
- **Responsive Breakpoints:** Adapt dock and chart proportions below `1120px`; stack the two-source breakdown above task peers below `960px` (verified at `760×900` zero-base-URL `setContent`); maintain the 30-day equation, peer comparison controls, and single-column reading flow on phones below `680px` (`390×844`) with zero horizontal document overflow.
