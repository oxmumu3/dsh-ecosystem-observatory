# DSH Ecosystem Observatory · V13 Design System

## Reading Order & Product Architecture

1. **Focused Creator Search Command Card (`#creator-dock`).**
   - Dedicated single-purpose top search card: any plugin creator or evaluator can search **their own plugin** across all `16,552` catalog entries and `8,512` aligned npm packages by product title, `@scope/package`, user task, or `@owner` (`/` shortcut, `42px` command input with `3px` `--tint-blue` focus ring and 1-click author portfolio claim).
   - Keep `#creator-dock` free of detached switcher pills so the search action and the specimen workbench below never compete visually.

2. **Integrated Workbench Folder-Tab Switcher & Specimen Header (`#plugin-workbench`, `.wb-switcher13`, `.title9`).**
   - Physically attach the plugin switcher rail (`.wb-switcher13`) as the top header strip of `#plugin-workbench` (`0px` gap, connected top-accented white active tab merging directly into the specimen canvas below).
   - **Unsubscribed Sample Mode (`watchlist.length === 0`):** Label the rail **`示例预览 · 点击切换`** with 5 connected cross-track tabs (`DSH Dot · 私人助理`, `dsh-mobile-plugin · 远程交办`, `usage-billing · 用量计费`, `dsh-memory · 跨会话记忆`, `发现好插件 · 选型发现`), paired with **`随机换一款`** and **`搜我自己的插件 ↑`**.
   - **Watched Portfolio Mode (`watchlist.length >= 1`):** Convert the same top rail on `#plugin-workbench` into **`我的关注`** with 30-day portfolio totals, repository-deduplicated stars, and connected tabs for watched plugins.

3. **Balanced Two-Column Specimen Workbench (`.split9`: `.downloads9` × `.near9`).**
   - **Left Column (`.downloads9` — Complete Quantitative Story):** Pair the 30-day dual-registry equation (`npm 官方源 + 第三方镜像站 = 两站合计`), 30-day daily npm release-context bar chart, and **Ecosystem Download Ranks (`.rank9`)** (`全部可比包`, `下载 ≥ 500 次`, `目录类目`) inside a single cohesive column, eliminating bottom-left whitespace voids. Keep category bucket distributions, rank step-up milestones, and historical snapshot footnotes in compact expandable drawers at the column baseline.
   - **Right Column (`.near9` — Evidence-Backed Task Tracks & True Peers):** Present verified primary/secondary tasks and delivery channels, quoted README evidence (`查看判断依据`), matched-sample rank and higher-volume Pro review coverage, peer ordering toggle (**`按下载规模` `By volume`** vs. **`按任务相关度` `Closest match`**), and a compact **Boundary Contenders (`.boundary12`)** sensitivity strip with 1-click inline comparison (`并排对比`) and multi-pass **Review trail** (`Flash 初判 → Pro 初核 → 最终核定`).

4. **True Four-Tier Monotonic Population Funnel (`#exec-strip`, `#funnel-row`).**
   - Separate 30-day request volume (`48.18M` npm pulls), 31–60d new-plugin visibility (`9.6%` crossing `500` mirror pulls), and repository deduplication (`15,950` unique repos) into the top **KPI Summary Strip (`#exec-strip`)**.
   - Keep all four columns of `#funnel-row` strictly monotonic in repository/package count units:
     1. `① GitHub 外围原始仓` (`topic:dsh-plugin`)
     2. `② 社区目录全量收录` (`plugins.json`: npm vs. GitHub-only split)
     3. `③ 官方索引标准 npm 包` (`index.json` format-1 installable packages)
     4. `④ 跨过底噪有效活跃包` (`30d 镜像下载 ≥ 500 次`, above ~80 mirror sync baseline)

5. **Plain-Language Host 0.3.x Readiness & Permission Audit (`#compat`, `#security`).**
   - **Left (`#compat`):** Compare all `8,685` standard packages against the top `200` core packages across four plain-language states (`明确支持 0.3.x`, `开放旧版区间`, `旧版封顶 <0.3.0`, `未声明兼容范围`), paired with a 4-bin **Maintenance Freshness** grid (`近 7 天内更新`, `8–30 天内`, `31–60 天内`, `超 60 天未更`).
   - **Right (`#security`):** Default to **`常用宿主权限`** with human-readable bilingual capability names (`读取本地文件 fs-read`, `访问外部网络 network`, `执行终端命令 shell`, etc.), alongside **`高权限体检`** explaining each static rule signal in plain language (`读取密钥并访问外网`, `明文 HTTP 或直连 IP`, `安装脚本 postinstall`, `云主机内网元数据地址`) after filtering Office XML namespace false positives.

## Visual, Performance & Engineering Tokens

- **Palette (`scripts/workbench.css`, `scripts/track.css`, `scripts/macro.css`):**
  - Light: `--canvas: #F7F8FA`, `--sheet: #FFFFFF`, `--subtle: #F3F4F7`, `--subtle-2: #E8EBF0`, `--line: #E3E6ED`, `--line-soft: #EEF0F4`, `--line-input: #CBD2DF`, `--ink: #0B0F19`, `--ink-2: #3B4252`, `--muted: #646D80`, `--signal-blue: #0062D1`, `--quiet9: #B3CEF5`, `--signal-teal: #0C7768`, `--signal-amber: #B45309`, `--signal-green: #067647`.
  - Dark: `--canvas: #090B10`, `--sheet: #10131A`, `--subtle: #161A24`, `--subtle-2: #1E2432`, `--line: #232938`, `--line-soft: #1A1F2C`, `--line-input: #31394D`, `--ink: #F2F5FC`, `--ink-2: #BAC3D6`, `--muted: #8892A6`, `--signal-blue: #66A8FF`, `--quiet9: #355079`, `--signal-teal: #2DD4BF`, `--signal-amber: #F59E0B`, `--signal-green: #34D399`.
- **Restraint & Surfaces:** `1280px` max container, `12px` architectural card radius, `1px` crisp borders, `tabular-nums` monospace numerals, zero CSS gradients, zero blurry `box-shadow`, zero `backdrop-filter`, and zero raw emoji icons (`14px` SVG stroke icons only).
- **Sub-Second Instant Boot + Content-Hashed Binary Streaming:**
  - `docs/index.html` pre-renders the first-paint workbench & 4-tier funnel and embeds a compact `obs-boot` seed so initial HTML transfer is `< 200 KB` gzipped (rendering interactively at `0ms`), then streams content-hashed `./assets/core-<hash>.json.gz` (`~580 KB`, unlocking all `16,552` plugins and `8,512` macro rankings) and `./assets/evidence-<hash>.json.gz` (`~4.9 MB` long-tail README quotes) with immutable browser caching.
  - `dashboard-standalone.html` shares 100% identical UI chrome and client code while embedding `obs-coord-gz` and `obs-research` inline for zero-network local disk and sandboxed `srcdoc` viewing.
- **Responsive Breakpoints:** Verified across `1440×900` desktop, `760×900` zero-base-URL `setContent` side-pane, and `390×844` mobile with `overflowX: 0`.
