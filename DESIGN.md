# DSH Ecosystem Observatory · V15 Design System

## Reading Order & Product Architecture

1. **Compact Editorial Opening & Single-Row Storyline Strip (`#hero-intro.is-compact15`).**
   - Unboxed headline + 1-sentence methodology summary + single-row `.story-strip15` navigation chips (`01 单插件体检 → 02 真实规模 → 03 赛道红蓝海 → 04 0.3.x 兼容与权限`), keeping the plugin workbench **immediately visible above the fold** on both `1440×900` desktop and `390×844` mobile.
   - Streamlined 52px sticky topbar (`Brand V15 + 宿主 Pill | 5 Nav Links | ★ 点 Star + 中/EN + Theme`), with snapshot date relocated into the opening meta line.

2. **STEP 01 — Unified Single-Card Plugin Workbench with Verdict Strip, Modal Compare, PNG Card & Direct Handoff (`#plugin-workbench`).**
   - **Unified Header Bar (`.wb-switcher13`):** Sample/watched folder tabs on the left and inline global search (`/` shortcut, `@scope/package`, `@owner` claim) on the right of the exact same header strip.
   - **3-Cell Deterministic Verdict Strip (`.verdict15`):** Zero-AI actionable summary right beneath the plugin title: Track position & ocean tier (`蓝海机会` / `供需均衡` / `巨头主导` / `红海拥挤`), Next milestone gap (`本类前 X% · 距 Top N 差 M 次`), and Delivery/0.3.x compatibility status.
   - **Balanced Two-Column Evidence & Unified `.guide15` Micro-Labels:** Left combines dual-registry equation, daily npm release bars, and 3-scope percentile ranks; Right pairs AI-verified task tracks, README evidence, volume vs. relevance peers, and a calm 1-line collapsible **Boundary review**.
   - **Zero-Jump Comparison Modal (`#panel10.is-wide15`):** Clicking `对比 →` opens a wide centered `<dialog>` without shifting page scroll position; supports changing peer and copying comparison permalink.
   - **Always-Visible DSH Prompt Handoff (`.handoff15`) & 1-Click Share Card PNG (`导出名片`):** Direct copy button (`一键复制分析 Prompt`) + collapsible preview, and pure offline Canvas2D `1200×630` benchmark PNG export (`exportPluginCardPng15`) with zero external assets.

3. **STEP 02 — True Four-Tier Population Funnel & 4-Month Trajectory (`#chapter-scale`).**
   - Leads visually with the monotonic **4-Tier Population Funnel (`40,946 → 16,552 → 8,685 → 1,017`)**, followed by the 3-KPI takeaway strip and a 1-line collapsible GitHub star histogram (`#star-drawer`). Shows a subtle read-only current metric pill instead of repeating the global switcher bar.

4. **STEP 03 — Red/Blue Ocean Quadrant Chart, AI Task Track Toggle & Concentration (`#chapter-supply`, `#macro9`).**
   - Interactive log-scale **Red/Blue Ocean Quadrant SVG (`#mx-quadrant`)** plotting package count (X) vs. ex-top-3 mean (Y) sized by downloads, with **`目录类目 | AI 真实任务赛道`** toggle (`#mx-dim-seg`) and ocean-tier pills beside every row. Clicking any bubble or row drills straight into the Explorer table (`#radar`).

5. **STEP 04 — Plain-Language Host 0.3.x Readiness & Permission Audit (`#chapter-health`, `#compat`, `#security`).**
   - Left compares `0.3.x` compatibility declarations across all standard packages vs. top 200 core packages plus 4-bin freshness; Right explains declared host permissions and denoised static signals in plain language.

## Visual, Performance & Engineering Tokens

- **Palette (`scripts/workbench.css`, `scripts/track.css`, `scripts/macro.css`):**
  - Light: `--canvas: #F7F8FA`, `--sheet: #FFFFFF`, `--subtle: #F3F4F7`, `--subtle-2: #E8EBF0`, `--line: #E3E6ED`, `--line-soft: #EEF0F4`, `--line-input: #CBD2DF`, `--ink: #0B0F19`, `--ink-2: #3B4252`, `--muted: #646D80`, `--signal-blue: #0062D1`, `--quiet9: #B3CEF5`, `--signal-teal: #0C7768`, `--signal-amber: #B45309`, `--signal-green: #067647`.
  - Dark: `--canvas: #090B10`, `--sheet: #10131A`, `--subtle: #161A24`, `--subtle-2: #1E2432`, `--line: #232938`, `--line-soft: #1A1F2C`, `--line-input: #31394D`, `--ink: #F2F5FC`, `--ink-2: #BAC3D6`, `--muted: #8892A6`, `--signal-blue: #66A8FF`, `--quiet9: #355079`, `--signal-teal: #2DD4BF`, `--signal-amber: #F59E0B`, `--signal-green: #34D399`.
- **Restraint & Surfaces:** `1280px` max container, `12px` architectural card radius, `1px` crisp borders, `tabular-nums` monospace numerals, zero CSS gradients, zero blurry `box-shadow`, zero `backdrop-filter`, and zero raw emoji icons (`14px` SVG stroke icons only).
- **Sub-Second Instant Boot + Content-Hashed Binary Streaming:**
  - `docs/index.html` pre-renders the first-paint workbench & 4-tier funnel and embeds a compact `obs-boot` seed so initial HTML transfer is `< 200 KB` gzipped (rendering interactively at `0ms`), then streams content-hashed `./assets/core-<hash>.json.gz` (`~580 KB`, unlocking all `16,552` plugins and `8,512` macro rankings) and `./assets/evidence-<hash>.json.gz` (`~4.9 MB` long-tail README quotes) with immutable browser caching.
  - `dashboard-standalone.html` shares 100% identical UI chrome and client code while embedding `obs-coord-gz` and `obs-research` inline for zero-network local disk and sandboxed `srcdoc` viewing.
- **Responsive Breakpoints:** Verified across `1440×900` desktop, `760×900` zero-base-URL `setContent` side-pane, and `390×844` mobile with `overflowX: 0`.
