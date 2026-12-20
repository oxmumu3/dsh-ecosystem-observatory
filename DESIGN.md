# DSH Ecosystem Observatory · V8 (Geist / Linear Architectural Precision System)

## Visual Thesis

Open directly on a quiet, high-density **Creator BI Workbench** framed inside detached `12px`-rounded architectural sheets over a breathable `1280px` monochrome canvas, followed seamlessly by the **Macro Ecosystem Panorama**. Hierarchy comes from compressed display typography, `tabular-nums` monospace figures, surface contrast (`--canvas` → `--sheet` → `--subtle`), and whisper-light `1px` internal hairlines (`--line-soft`) — never from nested bordered boxes, harsh badge outlines, shadows, or gradients.

Both `dashboard-standalone.html` and `docs/index.html` ship as identical, zero-CDN single-file builds backed by embedded daily analytics, inline SVG data graphics, and a gzipped full-corpus coordinate index.

## Color & Surface Tokens

| Token | Precision Light | Obsidian Dark | Role |
| --- | --- | --- | --- |
| `--canvas` | `#FAFAFA` | `#090A0D` | Breathable outer page ground |
| `--sheet` | `#FFFFFF` | `#101217` | Detached `12px` architectural section cards and active controls |
| `--subtle` | `#F4F4F5` | `#161920` | Secondary strips, segmented rails, diagnosis footer, table headers |
| `--subtle-2` | `#EBEBEF` | `#1E222B` | Control hover states and non-active histogram bars |
| `--line` | `#E4E4E7` | `#222630` | Outer `1px` card frames and primary structural dividers |
| `--line-soft` | `#F0F0F2` | `#1A1D26` | Internal column/row hairlines inside a sheet |
| `--line-strong` | `#18181B` | `#F4F5F8` | Active underline indicators and high-contrast strokes |
| `--ink` | `#09090B` | `#F4F5F8` | Primary headings, active labels, and hero telemetry figures |
| `--ink-2` | `#3F3F46` | `#B4BCD0` | Analytical prose, table cells, and secondary controls |
| `--muted` | `#71717A` | `#7E8698` | Axis ticks, provenance notes, and quiet captions |
| `--signal-blue` | `#0068D6` | `#5E9EFF` | Primary interactive accent, active bucket/target rung, links |
| `--signal-teal` | `#0D7A6B` | `#2DD4BF` | Blue-ocean demand signal, `npmmirror` series, reached milestones |
| `--signal-amber` | `#B45309` | `#F59E0B` | Crowded red-ocean warning, channel skew, static review flags |
| `--signal-green` | `#067647` | `#34D399` | `≥500` active package tier and explicit `0.3.x` compatibility |
| `--tint-blue` | `rgba(0,104,214,.08)` | `rgba(94,158,255,.14)` | Soft borderless fill for active/selection pills |
| `--tint-teal` | `rgba(13,122,107,.08)` | `rgba(45,212,191,.13)` | Soft borderless fill for blue-ocean and reached-tier pills |
| `--tint-amber` | `rgba(180,83,9,.08)` | `rgba(245,158,11,.13)` | Soft borderless fill for crowded/caution pills |
| `--tint-green` | `rgba(6,118,71,.08)` | `rgba(52,211,153,.13)` | Soft borderless fill for active and `0.3.x`-ready pills |

## Hard Restraint Rules

- **Detached architectural sheets, zero box-in-box nesting.** Center `.shell` at `max-width: 1280px` with `24px–36px` vertical breathing space (`background: transparent; border: 0`). Render each major section as a `12px`-rounded `--sheet` card (`border: 1px solid var(--line)`). Separate zones and columns inside a sheet exclusively with `1px solid var(--line-soft)` hairlines — never nest bordered sub-boxes inside outer cards.
- **Borderless soft-tinted pills.** Render status, ocean-tier, and compatibility badges with `border: 0`, `border-radius: 999px`, `background: var(--tint-*)`, weight `500`, and an optional `6px` solid status dot. Pair every color signal with a clear text label or line style.
- **Flat vector discipline.** Zero CSS gradients, zero `box-shadow`, zero `backdrop-filter`, and zero raw emoji chrome (use `14px` monochrome SVG stroke icons).
- **Clean product voice.** Omit decorative section numbering, uppercase monospace eyebrows above headings, or internal scaffolding stamps.
- **Anchor & motion hygiene.** Keep `html { scroll-padding-top: 68px; }` so jump targets never tuck behind the sticky bar. Limit motion to user-triggered feedback such as a `180ms` `.is-refreshing` specimen highlight, disabled under `prefers-reduced-motion: reduce`.

## Surface Architecture & Reading Order

1. **Unified Sticky Topbar (`52px`, `#masthead`).**
   - Left: monochrome whale mark, `DSH 生态观测台` (`15px`, weight `600`, `-0.02em`), and quiet host pill linking `deepseek-ai/deepseek-harness` (stars and latest release tag).
   - Center (`>=1080px` `.jump-nav`): 6 scroll-spy links in exact DOM order — Workbench (`#creator-dock`), Overview (`#macro-scale`), Supply & Gaps (`#supply`), Creators (`#lorenz`), Radar (`#radar`), and `0.3.x` Compat (`#compat`).
   - Right: snapshot provenance note (with full 30-day download window and denoising rules in `title`), `中 | EN` toggle, and light/dark theme button.

2. **Compact Command & Subscription Dock (`#creator-dock`, `12px` sheet).**
   - **Search & claim header:** concise positioning headline paired with a `42px`-tall, `8px`-rounded catalog search input (`/` shortcut) supporting plugin names, npm packages, and `@owner` handles. Matching an author surfaces **Watch all N by @owner** (up to 24 sorted by `npmmirror` downloads then stars) alongside an owner filter.
   - **Unsubscribed state (`0` watched):** single-row `40px` sample pill bar featuring 4 contrasting track archetypes (red-ocean breakout, blue-ocean leader, underwater high-install, GitHub-only entry) plus a right-aligned shuffle ghost button.
   - **Subscribed state (`>=1` watched in `localStorage` `dsh_obs_watchlist_v1`):** monochrome-led **Portfolio Strip** (`ΣM`, `Σ★`, signed cross-day `Δ`, `≥500` active count, `0.3.x` ready count, plus add/random/clear actions) above clean **4-column switcher cards** (`8` visible by default with expand toggle; selected card accented with `--signal-blue` border and `--tint-blue` wash).

3. **Unified Inline Plugin BI Sheet (`#plugin-workbench`, `12px` sheet, `?plugin=<owner>/<name>` deep-linkable).**
   - **Zone A · Specimen Header:** clickable `@owner`, category, version, and watch status pill above a `24px` (`-0.03em`) package title, at most two primary soft-tinted pills (ocean tier + `0.3.x` compatibility, plus conditional Monorepo or GitHub-only note), conditional `Return to previous scroll` button, Share link, primary Watch button (`8px` radius), and a single-line same-author sibling strip.
   - **Zone B · 4-Column Borderless Telemetry Strip:** `30px` tabular hero figures divided only by `1px solid var(--line-soft)` vertical hairlines — (1) `30d npmmirror` downloads, signed `Δ`, and `~80` sync-floor multiple; (2) in-category percentile, `#Rank / Total`, `4px` position bar, and global rank; (3) GitHub Stars, signed `Δ`, and category/global rank bar; (4) total downloads, mirror share, `engines.dsh`, and latest publish date.
   - **Zone C · 7/5 Visual Distribution & Peer Benchmark Split:**
     - Left (`7 cols`): 4-mode segmented visual defaulting to **Category Distribution Position Histogram SVG** (5 live buckets from `coord.catMirror` for npm packages or `coord.catStars` for GitHub-only entries, calm `--subtle-2` peer bars, highlighted current bucket with floating value callout, and `≥500` active threshold marker) alongside **Honest Snapshot Trend** tabs (`npmmirror` / `Stars` / `Total` with solid consecutive-day lines, hatched gap bridges, and zero interpolation). Directly underneath sits a **Horizontal Connected 5-Rung Milestone Track** (`≥500 Active` → `Top 25%` → `Top 10%` → `Top 3` → `#1`) with a `2px` progress rail, teal check nodes for reached rungs, a ringed blue beacon on the next target, and exact `+N` gap callouts.
     - Right (`5 cols`): inline category survival stats (`supply`, `≥500` active share, `median / Top 10%` line) above clickable **Top 4 Category Peers** divide-rows.
   - **Zone D · 3-Column Diagnosis & Zero-Key Local DSH Handoff:** `--subtle` footer band with 3 hairline-divided diagnosis columns (category supply-demand verdict with clickable blue-ocean track pills and underserved scenario chips; `index.json` npm distribution & `≥500` threshold check; half-open `>=0.3.0-rc.1 <0.4.0-0` compatibility guidance) and an integrated action bar offering a collapsible prompt preview and 1-click **Copy Analysis Prompt** (zero API key required).

4. **Act II · Macro Ecosystem Panorama (`#macro-scale` & 6 Architectural `12px` Sheets).**
   - Clean section opener (`20px` heading, methodology subtitle, and return-to-workbench button) leading into 6 detached `12px` sheets:
     1. Executive 3-finding strip, 4-tier scale funnel, and monorepo-deduplicated Star quantile/histogram strip.
     2. 7/5 Supply-Demand Quadrant SVG (subtle `0.035` teal blue-ocean and amber red-ocean zone washes, `1×` parity diagonal, clickable category bubbles, and expandable 13-column `23-category` ledger with `≥500` active share) paired with 10 real-world application scenarios.
     3. 5-mode honest historical growth timeline with subtle consecutive-span area fill, hatched data-gap bands, host release markers, and interactive crosshair drawer.
     4. 6/6 Lorenz inequality curves and creator cohort retention analysis.
     5. 6-tab Ecosystem Radar with underline tabs, search/category filters, tabular alignment, and inline `Diagnose ↑` scroll-memory handoff to `#plugin-workbench`.
     6. 6/6 `0.3.x` compatibility breakdown and collapsed-by-default denoised static capability review, followed by a bilingual glossary footer.

## Typography & Responsive Grid

- **Typefaces:** `Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif` at weights `400` (prose), `500` (controls/pills), and `600` (headings/emphasis) with negative tracking on display sizes (`-0.02em` to `-0.035em`). Reserve `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace` with `tabular-nums` for package identifiers, versions, SemVer ranges, axes, and KPI figures.
- **Desktop (`>1120px`):** `1280px` max container, 4-column telemetry strip and portfolio switcher, 12-column split bands (`7/5` and `6/6`).
- **Tablet & Side-Pane (`<=1120px`, verified at `760×900` zero-base-URL `setContent`):** stack `7/5`, `6/6`, and 3-column diagnosis grids to a single column; adapt telemetry strip, funnel tiers, and portfolio cards to 2 columns with `overflowX === 0`.
- **Mobile (`<=600px`, verified at `390×844`):** single-column funnel, telemetry cells, and portfolio cards; cleanly wrapped milestone track; unwrapped single-line `.tier-num` figures.
