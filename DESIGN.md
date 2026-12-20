# DSH Ecosystem Observatory · V6 (Creator BI Edition)

## Editorial monograph × engineering precision sheet

Start with three findings, show the populations behind them, then let readers follow the evidence from the growth curve to an individual package. Keep the search field above the findings so a returning creator can go straight to their work. Both the standalone file and Pages build use the same local data, SVG charts and system fonts.

## Color

| Token | Gallery paper | Obsidian ink | Use |
| --- | --- | --- | --- |
| `--canvas` | `#F6F5F0` | `#08090B` | Page margins |
| `--sheet` | `#FFFFFF` | `#0E1014` | Ledger and selected controls |
| `--subtle` | `#F4F3EE` | `#14171D` | Findings, table heads, row hover |
| `--subtle-2` | `#ECEAE3` | `#1B1F28` | Pressed tiles and control hover |
| `--line` | `#E2E0D8` | `#232732` | Shared 1px rules |
| `--line-strong` | `#171614` | `#EEF1F6` | Masthead and current section |
| `--ink` | `#141413` | `#F2F4F8` | Headings and figures |
| `--ink-2` | `#3D3B37` | `#B6BECA` | Analytical text |
| `--muted` | `#69665F` | `#7C8596` | Axes, notes and reference series |
| `--signal-blue` | `#0B57D0` | `#5B9BFF` | Catalog, links and focus |
| `--signal-teal` | `#0B7A6C` | `#2DD4BF` | npm subset and mirror series |
| `--signal-amber` | `#B84309` | `#FB923C` | Visibility, ratio drops and review signals |
| `--signal-green` | `#0E6F46` | `#34D399` | Active packages and explicit compatibility |

Use a continuous 1380px ledger with square outer corners and 0–4px control radii. Keep all surfaces flat. Avoid shadows, gradients, backdrop blur, decorative numbering and emoji. Pair each color with a label, value or line style.

## Reading order and controls

- **Sticky bar.** Keep independence, snapshot date, download window, language and theme in view. At 1080px and above, Scale, Supply, Creators, Radar and Compat link to the timeline, supply, Lorenz/creators pair, radar and compatibility sections. Underline the current section, account for the bar height and respect reduced motion.
- **Masthead.** Pair the whale mark and title with the host repository, stars, forks and release tag.
- **Creator Plugin BI & Watchlist.** Search by plugin or `@owner` with the slash shortcut (focusing an empty box shows representative samples across red/blue-ocean tracks). When no plugins are pinned, render a live **Sample Plugin BI Preview** card featuring a real plugin's 3-gate readout, a **Shuffle** button, **Watch**, and a **Find & watch mine** CTA. Once pinned (up to 24 locally via `localStorage`), switch seamlessly to **My Watchlist BI** with ocean tags, rank-ladder targets, and cross-day `Δ` badges. Opening any plugin launches the **3-Gate Deterministic BI Card** (0-AI, zero web API key): (1) Absolute metrics & zero-interpolation trend; (2) Global/category percentile rulers & exact step-up gap to Top 10% / Top 3 / #1; (3) Rule-based red/blue-ocean track positioning (with clickable blue-ocean track chips & underserved scenario tags), distribution check, and `0.3.x` compatibility guidance (`>=0.3.0-rc.1 <0.4.0-0`), plus a 1-click **Copy BI & Peer Prompt for DSH** handoff box to deep-dive sub-niches in a local DSH session.
- **Executive strip.** Separate three findings with hairlines. Lead each with a tabular monospace figure for active share, visibility at 31–60 days, and the red-vs-blue-ocean ex-Top3 contrast (`ui`/`usage` crowding vs `agi`/`remote` and `<1%` life/family scenarios). Keep the comparison directly beneath it.
- **Four-tier funnel.** Recess the GitHub topic count as an outer reference. Align the other tiers on shared rows with blue, teal and green top rules. Show community entries split by npm availability, standard packages from the installable index and packages with at least 500 mirror downloads in 30 days. Active share uses packages with mirror observations. Keep the denominator distinct from the standard index count. Follow with three star-count modes and a six-bucket distribution.

Use Inter or system sans with Chinese system fallbacks for prose, 17–19px section headings and 13px summaries. Reserve system monospace for identifiers, versions, axes, data columns and executive figures. Keep primary desktop funnel values at 40–50px with tabular digits.

## Chart and ledger standards

Follow Tufte's data-ink principle and the Financial Times approach to direct chart annotation. Put units, denominators and missing observations where readers compare values.

1. **Growth.** Default to the surviving catalog reconstructed by `added` date. Label the start clear of zero and both endpoints. Use 0.055 opacity flat fills and dashed rules for the 2026-10-22 baseline and 2026-12-12 RC.1 release. Show the date guide and tooltip on point hover or keyboard focus. In the npm and GitHub snapshot views, join consecutive days only with solid lines. Hatch gaps, bridge them with dashes and preserve the release and community event drawer. Keep monthly stacks and 60-day additions separate.
2. **Supply and scenarios, 7/5.** Keep the quadrant plot, sortable 23-category ledger (with deterministic `ocean_tier` badges: `Red · Crowded`, `Head Monopoly`, `Blue · Gap`, `Balanced`), mirror/raw switch and expandable scenarios including unclassified entries. Highlight the ex-Top3 ratio only when the mirror ratio starts at or above 1.5× and falls below 0.7×. Use linear relative bars with a 2px visibility floor for positive values only.
3. **Concentration and creators, 6/6.** Default to npmmirror. Show the Gini area at 0.08 opacity, a parity line and Pareto shares. Keep each legend item separate. Draw the dashed October comparison only where data exists. Pair the curve with creator tiers, tenure, visibility by age, cohort retention and the top 15 authors.
4. **Radar.** Keep all six tabs, the low-star filter, search, category selector, sorting and sticky headings. The outlined Coord action opens the same card as search. Describe channel skew and short-name collisions neutrally.
5. **Compatibility and static review, 6/6.** Compare the full index with the top 200 mirror packages. Report existing-package RC.1 updates over 48 hours and the actual observed window. Preserve publication age and engine declarations. Keep the four review groups collapsed, explain XML Schema exclusions and retain the top 12 capabilities.
6. **Footer.** Keep the glossary, methodology, source credits and MIT license accessible in both languages.

## Responsive checks

- Above 1120px, align paired panels on a 12-column sheet. At 1120px and below, stack paired panels and use two funnel columns.
- Below 1080px, remove only the jump links from the sticky bar. At 900px and below, stack findings with a dedicated figure column.
- At 600px and below, use one funnel column and one ruler per row. Keep every `.tier-num` on one line at 390px.
- Check 390px, 760px, 1080px and desktop in both languages and themes. Wide tables scroll inside their wrappers. The page must have no horizontal overflow.
