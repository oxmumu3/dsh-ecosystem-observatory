# DSH 插件生态日常观测日报 · 2026-12-20

> **口径声明**：独立第三方社区观测，非 DeepSeek 官方数据。数据源为公网聚合目录 `awesome-dsh-plugin.com`、npm Registry 与 GitHub API。下载量为 30 天滚动窗（`2026-11-19 ~ 2026-12-18`），已拆离 `npmmirror` 作为低底噪本土装机对照；Monorepo 已按独立 GitHub 仓去重。生成时间：2026-12-20T09:43:38+08:00（Asia/Shanghai）。

## 1. 三层规模与宿主水位

| 层级 | 数量 | 说明 |
| :--- | ---: | :--- |
| GitHub `topic:dsh-plugin` 原始仓 | **40,908** | 仅作外围趋势参考（含空壳与非插件仓） |
| 社区全量收录（`plugins.json`） | **16,552** | 含 npm **8,686**（52.5%）/ 纯 GitHub **7,866**（47.5%，均含 GitHub 安装命令） |
| npm 标准包（`index.json`） | **8,685** | `format: 1` 标准 npm 市场包 |
| 有效活跃包（`npmmirror ≥ 500`） | **1,017** | 占可测 npm 包的 **11.8%**（中位数 60–94 为镜像同步底噪） |
| 独立 GitHub 仓库（去重后） | **15,950** | 剥离 Monorepo 子包 **1,677** 条（10.1%） |

- **宿主仓**：`deepseek-ai/deepseek-harness` — **297,619** Stars / 37,469 Forks，最新 Release `dsh-v0.3.0-rc.4`。
- **独立仓 Star 分位**：中位数 **1** · P90 **10** · P99 **346** · 0 星占比 **41.8%** · Top 1% 占 **90.5%** Stars（前 5 大自带流量母仓即占 **43.5%**）。
- **30 天滚动下载双口径**：全球汇总 **55,484,132**（中位数 1,337）｜ `npmmirror` 镜像 **6,935,501**（中位数 86，各上架时长中位数均在 60–94，属同步底数不宜作活跃使用量）。
- **较 2026-10-22（58 天）**：社区收录 6,565 → **16,552**（+152.1%）；独立作者 4,214 → **10,519**。

## 2. 双口径供需比与大众场景分布

- **月度收录波峰（按 `added` 字段）**：`2026-08` **2,822** → `2026-09` **1,452** → `2026-10` **3,722** → `2026-11` **6,023** → `2026-12` **2,533**。
- **`npmmirror` 供需比 Top 5（含去 Top3 剥离单品口径）**：`market` **13.24×**（去 Top3: 0.43×，Top1 占 73.6%）、`remote` **3.17×**（去 Top3: 0.92×，Top1 占 52.4%）、`browser` **1.87×**（去 Top3: 0.68×，Top1 占 37.1%）、`agi` **1.76×**（去 Top3: 1.15×，Top1 占 12.0%）、`session` **1.50×**（去 Top3: 0.48×，Top1 占 62.2%）。
- **原始总下载供需比最高 Top 5**（易受单个高拉取包放大）：`remote` 9.33×、`market` 3.78×、`browser` 1.64×、`session` 1.44×、`model` 1.21×。
- **相对供过于求类目（按 `npmmirror` 供需比最低 5 类）**：`wsl` 0.11×、`dev` 0.48×、`git` 0.48×、`voice` 0.48×、`ui` 0.50×。
- **大众场景供给最薄弱 5 赛道**（除开发者基建外）：生活健康与家庭（58 款，0.3%，镜像效率 0.19×）；电商与社媒运营（119 款，0.7%，镜像效率 0.50×）；财税金融与投研（152 款，0.9%，镜像效率 0.26×）；学术科研与学习（242 款，1.5%，镜像效率 0.53×）；办公文档与表格（476 款，2.9%，镜像效率 0.75×）。

## 3. 水下高实装插件 & 渠道偏斜观察

### 水下高 `npmmirror` 实装（Stars < 100 · Mirror ≥ 1,500 · 占比 ≥ 15%）

| 插件 | 作者 | Stars | `npmmirror` | 总下载 | 镜像占比 | 类目 |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| [dsh-m](https://github.com/iasiv5/dsh-m) | iasiv5 | 37 | **243,007** | 277,105 | 87.7% | `market` |
| [@linxin666/dsh-pet](https://github.com/zhu1090093659/dsh-pet) | zhu1090093659 | 78 | **24,101** | 80,848 | 29.8% | `fun` |
| [dsh-ppt](https://github.com/STARDUSTLC666/dsh-ppt) | STARDUSTLC666 | 95 | **16,723** | 78,117 | 21.4% | `docs` |
| [@manbaout-08/dsh-purge](https://github.com/Jackson-118/dsh-purge) | Jackson-118 | 17 | **13,924** | 21,692 | 64.2% | `session` |
| [dsh-genui](https://github.com/lhuans/dsh-genui) | lhuans | 81 | **10,475** | 43,347 | 24.2% | `ui` |
| [dsh-plugin-memory](https://github.com/LittleBlackTong/dsh-plugin-memory) | LittleBlackTong | 52 | **9,787** | 34,817 | 28.1% | `memory` |
| [dsh-session-superagent](https://github.com/MYCF711/dsh-session-superagent) | MYCF711 | 60 | **9,145** | 44,730 | 20.4% | `session` |
| [dsh-fish-soul](https://github.com/Britneycode/dsh-fish-soul) | Britneycode | 75 | **8,149** | 44,074 | 18.5% | `identity` |

### 下载渠道偏斜观察（Stars < 100 · 总下载 ≥ 30k · Mirror 占比 < 4%）

> 中性指标提示：镜像占比偏低可能源于海外用户为主、CI/自动化依赖拉取、高频更新轮询等，不代表异常行为判定。

| 插件 | 作者 | Stars | 总下载 | `npmmirror` | 镜像占比 | 类目 |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| [dsh-skillpie](https://github.com/skillpie/dsh-plugins/tree/main/dsh-skillpie) | skillpie | 6 | 1,112,986 | 1,797 | 0.2% | `skill` |
| [dsh-tokenbank](https://github.com/skillpie/dsh-plugins/tree/main/dsh-tokenbank) | skillpie | 6 | 1,024,468 | 8,010 | 0.8% | `model` |
| [dsh-windows-parallel-mcp](https://github.com/drscrewdriver/dsh-windows-parallel-mcp) | drscrewdriver | 7 | 417,998 | 12,499 | 3.0% | `tools` |
| [dsh-llm-openai-completions](https://github.com/drscrewdriver/dsh-llm-openai-completions) | drscrewdriver | 3 | 335,097 | 13,125 | 3.9% | `model` |
| [dsh-context-compression-improved](https://github.com/drscrewdriver/dsh-context-compression-improved) | drscrewdriver | 18 | 295,732 | 8,794 | 3.0% | `session` |
| [dsh-cheso-design](https://github.com/cheso-ai-platform/dsh-cheso-design) | cheso-ai-platform | 95 | 218,846 | 1,969 | 0.9% | `tools` |

## 4. `0.3.x` 兼容压力与创作者留存

| 样本范围 | 明确适配 `0.3.x` | 开放旧区间 | 锁死 `<0.3.0` | 未声明 `engines.dsh` |
| :--- | ---: | ---: | ---: | ---: |
| 全量可装（8,685） | **18.7%** (1,624) | 15.7% (1,363) | 13.1% (1,138) | 51.2% (4,448) |
| Top 200 `npmmirror` 核心 | **36.5%** (73) | 14.5% (29) | 5.0% (10) | 42.5% (85) |

- **`0.3.0-rc.1` 发布后存量老包跟进率**（基准 `2026-12-12`，实际观测窗 **6.6d**，已剔除 445 个新上架包）：存量全量 **32.1%**（2,628 / 8,190）；Top 200 镜像核心 **80.7%**（159 / 197）。
- **新插件被看见率与作者分层纠偏**：上架 31–60 天 npm 包 `npmmirror ≥ 500` 仅 **9.6%**（满 60 天 **16.8%**）；满 60 天老作者中单插件占比 **69.8%**（全量 75.4% 受 25.1% 新入驻作者拉高）；8 月入驻作者一周后再发新插件回流率 **16.9%**。
- **两个月创作者 Cohort 留存（`2026-10-22` → `2026-12-19`）**：基期 **4,213** 位作者中，仍在目录 **98.6%**；新增发布插件 **10.7%**（449 人）；至少更新 1 款旧包版本 **25.3%**（1,066 人）；综合活跃留存 **30.6%**；插件存活率 **97.1%**。

## 5. 常规能力分布 & 待复核静态信号（去误报）& 同短名多 Scope 提示

- **常规声明能力 Top 8**（已扫描 **12,902** 款）：`fs-read` **88.1%**、`fs-write` **72.5%**、`env` **71.6%**、`network` **71.6%**、`shell` **46.2%**、`credentials` **11.6%**、`llm` **11.0%**、`dynamic-code` **6.9%**。
- **待复核静态信号**（源自社区目录静态规则扫描，绝大多数为正常的“读 API Key + 联网”，非恶意判定）：原始命中 **1,693** 条，已剔除 **110** 款仅命中 XML Schema 文档 URL 误报（共过滤 133 次），净信号 **1,583** 款（9.6%）。
  - 安装期执行（`postinstall`）：**30**
  - 云元数据 IP（`169.254.169.254`）：**18**
  - 读取凭据 + 联网权限：**1,260**
  - 其他直连 IP / 明文 HTTP：**363**
- **同短名多 Scope 提示**：共检出 **305** 组共享相同短名的 npm 包名，高频示例：`dsh-pet` (2 包)、`dsh-cost-meter` (4 包)、`dsh-free-search` (2 包)、`dsh-ops` (2 包)、`dsh-skills-manager` (3 包)。

## 6. 跨日脉搏

- 较 `2026-12-19`：新增 **178** 款 · 移除 **16** 款 · 新增静态标记 **18** 款。
