# DSH Ecosystem Observatory · V14 Design System

## Reading Order & 4-Chapter Editorial Storyline

1. **Unboxed Editorial Methodology Opening (`#hero-intro.hero-intro14`).**
   - Sits directly on the warm `--canvas` paper without card borders so the page opens with calm visual breathing room rather than stacked boxes.
   - Explains in plain language why raw catalog totals mislead (nearly half lack installable npm packages, mirror sync adds ~80 baseline pulls, and coarse categories mix unrelated tools) and presents the **3-Step Denoising Methodology** via four clickable reading chapters (`.story-rail14`: `STEP 01` → `STEP 02` → `STEP 03` → `STEP 04`).

2. **STEP 01 — Unified Single-Card Plugin Workbench (`#chapter-workbench`, `#plugin-workbench`).**
   - **Eliminated the detached two-card split:** Both the plugin folder-tab switcher and the inline global search input (`#global-search-box`, `/` shortcut, `@scope/package`, `@owner` 1-click claim) live together on **one unified top control header (`.wb-switcher13`)** directly attached to `#plugin-workbench`.
   - **Unsubscribed Sample Mode (`watchlist.length === 0`):** Left side displays **`示例体验`** + 4 connected cross-track folder tabs (`DSH Dot · 私人助理`, `mobile-plugin · 远程交办`, `usage-billing · 用量计费`, `发现好插件 · 选型发现`) + compact `换一个` shuffle button; right side of the exact same bar provides the inline search input to switch immediately to any of the `16,552` plugins.
   - **Watched Portfolio Mode (`watchlist.length >= 1`):** Converts the same header into **`我的关注`** with 30-day portfolio totals, repository-deduplicated stars, connected watched tabs, and the inline search box on the top right.
   - **Plain-Human Column Guides & Decluttered Two-Column Balance (`.split9`: `.downloads9` × `.near9`):** Both columns open with a concise `怎么看` beginner callout (`.col-guide14`). Left combines the 30-day dual-registry equation, daily npm release-context bars, and 3-scope percentile rank cards (with snapshot backfill notes tucked into expandable drawers); Right pairs AI-verified task tracks, README evidence, **By volume vs. Closest match** peers, and a calm 1-line collapsible **Boundary review (`.boundary12`)** disclosure.

3. **STEP 02 — True Four-Tier Population Funnel & 4-Month Trajectory (`#chapter-scale`).**
   - Leads visually with the strictly monotonic **4-Tier Population Funnel (`#funnel-row`)**: `① GitHub 外围原始仓` (`40,946`) → `② 社区目录全量收录` (`16,552`) → `③ 官方索引标准 npm 包` (`8,685`) → `④ 跨过底噪有效活跃包` (`1,017` with `≥ 500` 30d mirror pulls).
   - Follows with the 3-KPI takeaway strip (`#exec-strip`) and tucks the 6-bar GitHub star histogram into a 1-line collapsible drawer (`#star-drawer`) so secondary charts do not crowd first-time scanning, paired `20px` below with the 4-month growth trajectory (`#timeline`) and its plain-human reading guide.

4. **STEP 03 — Category Supply-Demand Gaps, Concentration & Explorer (`#chapter-supply`, `#macro9`).**
   - Guides creators to check **two rulers together** (`下载占比 vs 包数占比` + `去前三均值`) via `.mx-guide14` callouts across `#supply`, `#lorenz`, and `#radar`, separating winner-take-all mirages from genuinely healthy categories.

5. **STEP 04 — Plain-Language Host 0.3.x Readiness & Permission Audit (`#chapter-health`, `#compat`, `#security`).**
   - **Left (`#compat`):** Compares all `8,685` standard packages against the top `200` core packages across four plain-language states (`明确支持 0.3.x`, `开放旧版区间`, `旧版封顶 <0.3.0`, `未声明兼容范围`), paired with a 4-bin **Maintenance Freshness** grid.
   - **Right (`#security`):** Defaults to **`常用宿主权限`** with human-readable bilingual capability names (`读取本地文件 fs-read`, `访问外部网络 network`, `执行终端命令 shell`, etc.), alongside **`高权限体检`** explaining each denoised static signal in plain language.

## Visual, Performance & Engineering Tokens

- **Palette (`scripts/workbench.css`, `scripts/track.css`, `scripts/macro.css`):**
  - Light: `--canvas: #F7F8FA`, `--sheet: #FFFFFF`, `--subtle: #F3F4F7`, `--subtle-2: #E8EBF0`, `--line: #E3E6ED`, `--line-soft: #EEF0F4`, `--line-input: #CBD2DF`, `--ink: #0B0F19`, `--ink-2: #3B4252`, `--muted: #646D80`, `--signal-blue: #0062D1`, `--quiet9: #B3CEF5`, `--signal-teal: #0C7768`, `--signal-amber: #B45309`, `--signal-green: #067647`.
  - Dark: `--canvas: #090B10`, `--sheet: #10131A`, `--subtle: #161A24`, `--subtle-2: #1E2432`, `--line: #232938`, `--line-soft: #1A1F2C`, `--line-input: #31394D`, `--ink: #F2F5FC`, `--ink-2: #BAC3D6`, `--muted: #8892A6`, `--signal-blue: #66A8FF`, `--quiet9: #355079`, `--signal-teal: #2DD4BF`, `--signal-amber: #F59E0B`, `--signal-green: #34D399`.
- **Restraint & Surfaces:** `1280px` max container, `12px` architectural card radius, `1px` crisp borders, `tabular-nums` monospace numerals, zero CSS gradients, zero blurry `box-shadow`, zero `backdrop-filter`, and zero raw emoji icons (`14px` SVG stroke icons only).
- **Sub-Second Instant Boot + Content-Hashed Binary Streaming:**
  - `docs/index.html` pre-renders the first-paint workbench & 4-tier funnel and embeds a compact `obs-boot` seed so initial HTML transfer is `< 200 KB` gzipped (rendering interactively at `0ms`), then streams content-hashed `./assets/core-<hash>.json.gz` (`~580 KB`, unlocking all `16,552` plugins and `8,512` macro rankings) and `./assets/evidence-<hash>.json.gz` (`~4.9 MB` long-tail README quotes) with immutable browser caching.
  - `dashboard-standalone.html` shares 100% identical UI chrome and client code while embedding `obs-coord-gz` and `obs-research` inline for zero-network local disk and sandboxed `srcdoc` viewing.
- **Responsive Breakpoints:** Verified across `1440×900` desktop, `760×900` zero-base-URL `setContent` side-pane, and `390×844` mobile with `overflowX: 0`.
