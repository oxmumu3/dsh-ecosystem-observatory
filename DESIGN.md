# DSH Ecosystem Observatory · V7 (Two-Act Creator-First Inline BI Workbench)

## Editorial monograph × engineering precision sheet

Open directly on the **Creator-First Inline BI Workbench (ACT 01)** so returning authors and curious builders immediately inspect a complete 3-layer plugin BI readout without opening any popup modal. Separate the full ecosystem panorama cleanly below a crisp architectural rule (**ACT 02**). Both the standalone file and GitHub Pages build share the same local data, SVG charts, gzipped coordinate index, and system fonts.

## Color

| Token | Gallery paper | Obsidian ink | Use |
| --- | --- | --- | --- |
| `--canvas` | `#F6F5F0` | `#08090B` | Page margins |
| `--sheet` | `#FFFFFF` | `#0E1014` | Ledger, workbench and selected controls |
| `--subtle` | `#F4F3EE` | `#14171D` | Claim dock, findings, KPIs, table heads |
| `--subtle-2` | `#ECEAE3` | `#1B1F28` | Pressed tiles and control hover |
| `--line` | `#E2E0D8` | `#232732` | Shared 1px rules |
| `--line-strong` | `#171614` | `#EEF1F6` | Masthead, ACT 02 divider, active borders |
| `--ink` | `#141413` | `#F2F4F8` | Headings and figures |
| `--ink-2` | `#3D3B37` | `#B6BECA` | Analytical text |
| `--muted` | `#69665F` | `#7C8596` | Axes, notes and reference series |
| `--signal-blue` | `#0B57D0` | `#5B9BFF` | Active selection, next ladder rung, links |
| `--signal-teal` | `#0B7A6C` | `#2DD4BF` | npm subset, mirror series, reached rungs |
| `--signal-amber` | `#B84309` | `#FB923C` | Visibility gaps, ratio drops, review signals |
| `--signal-green` | `#0E6F46` | `#34D399` | Active packages and explicit compatibility |

Use a continuous 1380px ledger with square outer corners and 0–4px control radii. Keep all surfaces strictly flat: zero shadows, zero gradients, zero backdrop blur, zero decorative numbering, and zero raw emoji icons (use 14px inline SVG stroke icons). Pair every color with a text label, value, or line style.

## Reading order and controls

- **Sticky bar.** Keep independence, snapshot date, download window, language, and theme in view. At 1080px and above, jump links track exact DOM order: Plugin BI, Macro Scale, Supply & Gaps, Creators, Radar, and 0.3.x Compat, with active underline scroll-spy and sticky-bar scroll offset.
- **Masthead.** Compact whale mark and title paired with host repo, stars, forks, and latest release tag.
- **ACT 01 · Creator Claim Dock (`#creator-dock`).** Prominent `/` shortcut search across the full gzipped catalog supporting plugin names, npm packages, and `@owner` handles. Matching an author (`>=1` in `@owner` mode, `>=2` in plain search) offers **Watch all N by @owner** (up to 24 sorted by mirror downloads then stars) alongside **Filter owner**. When unsubscribed, display 4 contrasting 1-click archetype presets (`usage`, `agi`, `remote`, GH-only), shuffle, and find-mine CTA. Once subscribed (persisted in `localStorage` under `dsh_obs_watchlist_v1`), display a **Portfolio Aggregate Rollup** (`ΣM`, `Σ★`, combined cross-day `Δ`, `≥500` active ratio, `0.3.x` ready ratio) above compact plugin switcher cards.
- **ACT 01 · Inline 3-Layer Plugin BI Workbench (`#plugin-workbench`).** Eliminates popup modals; supports `?plugin=<owner>/<name>` deep links (with safe `history.replaceState` handling).
  1. **Specimen header:** watch status pill, clickable `@owner`, category, ocean badge, version, monorepo/GH-only tags, conditional `Return to previous scroll` button when jumped from Radar, Share BI link, Watch toggle, and same-author sibling strip with 1-click watch-all.
  2. **Layer 1 (5/7 split):** 2×2 KPI matrix (`npmmirror 30d`, `GitHub Stars`, `Raw 30d & mirror share`, `0.3.x compat & pub date`) alongside an honest inline trend SVG (solid segments only for consecutive 1-day observations, hatched dashed bridges across gaps, zero interpolation).
  3. **Layer 2 (7/5 split):** 2×2 global/category percentile rulers and a 5-rung step-up stepper (`Active` / `Starter` → `Top 25%` → `Top 10%` → `Top 3` → `#1`) showing exact `+N` gap and threshold, paired with a 3-cell category survival benchmark (`supply`, `≥500` active share, `median / Top 10%` threshold) and clickable Top 4 peer exemplars.
  4. **Layer 3:** 3-column deterministic diagnosis cards (ocean positioning with clickable blue-ocean chips & underserved scenarios, npm distribution vs `≥500` active tier, `0.3.x` half-open range check `>=0.3.0-rc.1 <0.4.0-0`), plus a 1-click zero-key DSH handoff prompt builder with collapsible preview textarea.
- **ACT 02 · Macro Ecosystem Panorama (`#macro-scale`).** Separated by a 2px `--line-strong` rule with a return-to-BI button. Contains the 3-finding executive strip, 4-tier population funnel, star-mode strip, 7/5 Supply & Scenarios pair (with `≥500 %` ledger column and clickable bubbles filtering Radar), Growth timeline, 6/6 Lorenz & Creators pair, 6-tab Radar (rows trigger inline `Diagnose ↑` scrolling to `#plugin-workbench` and saving scroll position), 6/6 Compatibility & Static Review pair, and bilingual footer.

Use Inter or system sans with Chinese system fallbacks for prose, 17–20px headings, and 13px summaries. Reserve system monospace for identifiers, versions, axes, data columns, and KPI figures.

## Responsive checks

- Above 1120px, use 12-column grids for workbench Layer 1 (5/7), Layer 2 (7/5), Supply (7/5), Lorenz/Creators (6/6), and Compat/Security (6/6).
- At 1120px and below (including 760px side-pane rendering), stack paired bands, Layer 1/2 columns, and 3-column diagnosis cards to one column; show 2 columns for archetype tabs, watch cards, and funnel tiers.
- At 600px and below (including 390px mobile), use single-column funnel, KPI matrix, rulers, benchmark strip, archetype tabs, and watch cards; wrap the 5-rung stepper cleanly (2×2 + full-width `#1` rung) and keep every `.tier-num` on one line.
- Verify `390px`, `760px`, and `1440px` in light/dark and ZH/EN with zero horizontal overflow, both as a standalone HTML document and in zero-base-URL `setContent()`.
