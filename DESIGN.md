# DSH Ecosystem Observatory — DESIGN.md

## Direction
**Vercel Architectural Sheet × Financial Times Data Graphics**

A precision monochrome ledger built for high-density developer intelligence and direct screenshot sharing on X. Every panel shares a continuous `1px` architectural grid instead of floating rounded SaaS cards on grey wallpaper.

## Visual Tokens

### Light (Default — Gallery Paper)
- `--canvas: #FAFAFA` (page ground)
- `--sheet: #FFFFFF` (ledger surface)
- `--subtle: #F4F5F7` (recessed controls, table headers, drawers)
- `--line: #E4E7EC` (shared hairline grid borders)
- `--line-strong: #171717` (masthead anchor rule, active underline indicators)
- `--ink: #111318` (primary text & numerals)
- `--ink-2: #3F4652` (secondary analytical prose)
- `--muted: #667080` (axis labels, metadata)
- `--signal-blue: #0062FF` (primary series / raw index / active focus)
- `--signal-teal: #0A8577` (`npmmirror` denoised domestic signal)
- `--signal-amber: #C2410C` (tension / `<0.3.0` cap / static flags)
- `--signal-green: #067647` (explicit `0.3.x` compatibility)

### Dark (`[data-theme="dark"]` — Obsidian Precision)
- `--canvas: #08090B`
- `--sheet: #0E1014`
- `--subtle: #14171D`
- `--line: #22262F`
- `--line-strong: #ECEFF4`
- `--ink: #F3F5F8`
- `--ink-2: #B8C0CC`
- `--muted: #788292`
- `--signal-blue: #4D94FF`
- `--signal-teal: #2DD4BF`
- `--signal-amber: #FB923C`
- `--signal-green: #34D399`

## Typography
- Primary sans: `Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`
- Monospace: `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace` (strictly for package identifiers, SemVer tags, axis ticks, and numeric data columns)
- Display numerals: `44px–56px` on hero KPIs (`30px–38px` compact on `<=1120px`), `font-weight: 600`, `letter-spacing: -0.04em`, `line-height: 1.0`, `font-variant-numeric: tabular-nums`
- Section titles: `17px–20px`, `font-weight: 600`, `letter-spacing: -0.02em`, sentence case (never tracked-out ALL-CAPS eyebrows, never CJK `uppercase`)
- Analytical deck line: `12.5px–13.5px` stating a concrete, data-computed takeaway beneath each section title

## Layout Grammar (Continuous Architectural Sheet)
- Centered ledger wrapper (`max-width: 1380px`, `border-left: 1px solid var(--line)`, `border-right: 1px solid var(--line)`, background `var(--sheet)`) with full-bleed `1px solid var(--line)` horizontal dividers between bands.
- Crisp `0px–4px` radii on inner controls; `0px` architectural corners on outer ledger bands.
- **No** floating rounded box-shadows, **no** decorative linear/radial gradients, **no** glassmorphism, **no** `backdrop-filter: blur(...)`, **no** pulsing/spinning dots, **no** emojis used as UI icons, **no** non-sequential `01 / 02 / 03` eyebrows.
- Active segmented controls use crisp monochrome contrast (`--ink` underline or `--sheet` pill with `1px` border).

## Component & Section Architecture
1. **Sticky Methodology Bar**: Single calm bar with honest third-party disclaimer, snapshot tag, 30d window tag, `中 / EN` toggle, and Light/Dark button. No `backdrop-filter`, solid `var(--sheet)` with `border-bottom: 1px solid var(--line)`.
2. **Masthead + 3-Strata Proportional Funnel Specimen**: Minimal geometric whale mark SVG (`<=28px`), observatory title, host repo strip (`deepseek-ai/deepseek-harness`, Stars, Forks, latest tag), proportional horizontal funnel bars (`40,635 → 16,390 → 8,596`) with conversion ratio callouts, stacked `npm / GH-only` bar, and integrated Star dedup & 6-bucket distribution strip.
3. **Annotated Historical Timeline (4 modes)**:
   - `Installable Index` / `GitHub Topic`: real calendar X-axis, solid line ONLY for consecutive days (`diffDays === 1`), dashed bridge + diagonal hatch `Data Gap` band across missing intervals (zero interpolation), milestone annotations, clickable bottom Release diamond / Community Event dot strip with inline event drawer.
   - `Monthly Wave (Aug–Dec)`: stacked SVG bar chart (`has_npm` vs `github_only`) with direct total labels and npm-share percentage callouts.
   - `Daily Added (60d)`: crisp bar chart reconstructed from `added` dates.
4. **Supply–Demand & Scenarios Band (7 / 5 split)**:
   - Left: Dual switchers — `[npmmirror Net | Raw Total]` × `[Quadrant Plot | 23-Category Ledger]` (full sortable 23-row matrix with inline dual bars, median mirror, ratio badges, and clickable exemplar `top_plugin`). Quadrant Plot has carefully de-collided labels + interactive hover tooltip for all 23 bubbles.
   - Right: **9 Mass-Market User Scenarios** matrix with supply bars, mirror-efficiency ratio pill, and click-to-expand top plugins.
5. **Concentration & Creator Anatomy Band (6 / 6 split)**:
   - Left: Dual-epoch Lorenz Curve (`2026-10-22` dashed vs latest solid) with subtle shaded Gini area fill (`fill-opacity: 0.08`) + Top 1/5/10%/Bottom 50% Pareto readout strip.
   - Right: Segmented switcher `[Tiers & 10-22 Cohort | Top 15 Prolific Creators]`. Top 15 ledger shows owner, entries, unique repos (monorepo clarity), npm count, deduped stars, mirror downloads, and top plugin.
6. **6-Tab Ecosystem Radar Ledger (Full Width)**:
   - Tabs: `High-Mirror Gems` | `Top npmmirror` | `Top Standalone Stars` | `Top Raw Total` | `Channel-Skew Watch` | `Short-Name Collisions`.
   - Inline subtle horizontal relative bars behind primary numeric cells (`downloads_mirror`, `downloads`, or `stars`), sticky table header inside `max-height: 540px` scroll frame, live search, category filter, sortable columns.
   - Neutral, factual framing on `Channel-Skew Watch` and `Short-Name Collisions`.
7. **`0.3.x` Stress Test & Capability/Security Anatomy Band (6 / 6 split)**:
   - Left: Stacked compatibility bars (`All 8,596` vs `Top 200 Mirror Core`), `48h / 7d` RC liveness tiles, `publishTimestamp` freshness histogram, and Top `engines.dsh` declaration pills.
   - Right: Segmented switcher `[Static Red-Line Flags | Declared Capabilities Top 12]`. Red-line view keeps transparent XML Schema false-positive exclusion banner + 4 expandable risk groups; Capabilities view renders clean percentage bars (`fs-read` → `subagent`) across the scanned corpus.
8. **Footer**: Open methodology note, MIT license, and source credits (`awesome-dsh-plugin.com`, npm Registry, `deepseek-ai/deepseek-harness`, `oxmumu3/dsh-ecosystem-feed`).

## Responsive Contract
- `>1120px`: Full 12-column architectural sheet inside `max-width: 1380px`.
- `<=1120px` (including `760×900` Antigravity side pane) & `390×844` mobile: clean 1-column vertical ledger collapse; tables scroll strictly inside `.table-wrap`; **`document.documentElement.scrollWidth <= window.innerWidth` (`overflowX === 0`)** at every viewport.

## Anti-Patterns to Reject
- Nested rounded card-inside-card boxes
- Purple/indigo gradients or neon glows
- `backdrop-filter: blur` on sticky chrome
- Wide-tracked ALL-CAPS eyebrows (`01 // OVERVIEW`)
- Emojis as UI icons (use clean inline SVG glyphs or crisp typography; e.g. sun/moon SVG icons instead of `☾`/`☀`)
- Interpolated lines across missing snapshot dates
- Accusatory phrasing ("fake", "bot", "刷量", "李鬼")
