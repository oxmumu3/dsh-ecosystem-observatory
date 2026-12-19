# DSH 插件生态日常观测日报 · 2026-12-19

> **口径声明**：独立第三方社区观测，非 DeepSeek 官方数据。数据源为公网聚合目录 `awesome-dsh-plugin.com`、npm Registry 与 GitHub API。下载量为 30 天滚动窗（`2026-11-18 ~ 2026-12-17`），已拆离 `npmmirror` 作为低底噪本土装机对照；Monorepo 已按独立 GitHub 仓去重。生成时间：2026-12-19T21:57:50+08:00（Asia/Shanghai）。

## 1. 三层规模与宿主水位

| 层级 | 数量 | 说明 |
| :--- | ---: | :--- |
| GitHub `topic:dsh-plugin` 原始仓 | **40,635** | 仅作外围趋势参考（含空壳与非插件仓） |
| 社区全量收录（`plugins.json`） | **16,390** | 含 npm **8,597**（52.5%）/ 纯 GitHub **7,793**（47.5%，均含 GitHub 安装命令） |
| npm 标准包（`index.json`） | **8,596** | `format: 1` 标准 npm 市场包 |
| 有效活跃包（`npmmirror ≥ 500`） | **1,000** | 占可测 npm 包的 **11.7%**（中位数 60–94 为镜像同步底噪） |
| 独立 GitHub 仓库（去重后） | **15,788** | 剥离 Monorepo 子包 **1,654** 条（10.1%） |

- **宿主仓**：`deepseek-ai/deepseek-harness` — **297,287** Stars / 37,419 Forks，最新 Release `dsh-v0.3.0-rc.4`。
- **独立仓 Star 分位**：中位数 **1** · P90 **10** · P99 **345** · 0 星占比 **41.5%** · Top 1% 占 **90.5%** Stars（前 5 大自带流量母仓即占 **43.5%**）。
- **30 天滚动下载双口径**：全球汇总 **54,307,204**（中位数 1,330）｜ `npmmirror` 镜像 **6,705,818**（中位数 83，各上架时长中位数均在 60–94，属同步底数不宜作活跃使用量）。
- **较 2026-10-22（57 天）**：社区收录 6,565 → **16,390**（+149.7%）；独立作者 4,214 → **10,414**。

## 2. 双口径供需比与大众场景分布

- **月度收录波峰（按 `added` 字段）**：`2026-08` **2,822** → `2026-09` **1,453** → `2026-10` **3,722** → `2026-11` **6,023** → `2026-12` **2,370**。
- **`npmmirror` 供需比 Top 5（含去 Top3 剥离单品口径）**：`market` **13.71×**（去 Top3: 0.44×，Top1 占 73.6%）、`remote` **3.09×**（去 Top3: 0.88×，Top1 占 51.9%）、`browser` **1.83×**（去 Top3: 0.66×，Top1 占 39.1%）、`agi` **1.71×**（去 Top3: 1.05×，Top1 占 13.4%）、`session` **1.52×**（去 Top3: 0.44×，Top1 占 65.3%）。
- **原始总下载供需比最高 Top 5**（易受单个高拉取包放大）：`remote` 9.39×、`market` 3.82×、`browser` 1.62×、`session` 1.49×、`model` 1.17×。
- **相对供过于求类目（按 `npmmirror` 供需比最低 5 类）**：`wsl` 0.11×、`dev` 0.45×、`ui` 0.48×、`git` 0.48×、`voice` 0.49×。
- **大众场景供给最薄弱 5 赛道**（除开发者基建外）：生活健康与家庭（58 款，0.3%，镜像效率 0.19×）；电商与社媒运营（115 款，0.7%，镜像效率 0.52×）；财税金融与投研（149 款，0.9%，镜像效率 0.25×）；学术科研与学习（241 款，1.5%，镜像效率 0.54×）；办公文档与表格（466 款，2.8%，镜像效率 0.75×）。

## 3. 水下高实装插件 & 渠道偏斜观察

### 水下高 `npmmirror` 实装（Stars < 100 · Mirror ≥ 1,500 · 占比 ≥ 15%）

| 插件 | 作者 | Stars | `npmmirror` | 总下载 | 镜像占比 | 类目 |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| [dsh-m](https://github.com/iasiv5/dsh-m) | iasiv5 | 37 | **243,757** | 277,310 | 87.9% | `market` |
| [@linxin666/dsh-pet](https://github.com/zhu1090093659/dsh-pet) | zhu1090093659 | 78 | **24,199** | 80,298 | 30.1% | `fun` |
| [dsh-ppt](https://github.com/STARDUSTLC666/dsh-ppt) | STARDUSTLC666 | 95 | **16,991** | 79,815 | 21.3% | `docs` |
| [@manbaout-08/dsh-purge](https://github.com/Jackson-118/dsh-purge) | Jackson-118 | 17 | **15,122** | 22,850 | 66.2% | `session` |
| [dsh-genui](https://github.com/lhuans/dsh-genui) | lhuans | 81 | **10,502** | 43,118 | 24.4% | `ui` |
| [dsh-plugin-memory](https://github.com/LittleBlackTong/dsh-plugin-memory) | LittleBlackTong | 53 | **10,013** | 35,189 | 28.4% | `memory` |
| [dsh-session-superagent](https://github.com/MYCF711/dsh-session-superagent) | MYCF711 | 60 | **9,148** | 44,542 | 20.5% | `session` |
| [dsh-fish-soul](https://github.com/Britneycode/dsh-fish-soul) | Britneycode | 75 | **8,031** | 43,955 | 18.3% | `identity` |

### 下载渠道偏斜观察（Stars < 100 · 总下载 ≥ 30k · Mirror 占比 < 4%）

> 中性指标提示：镜像占比偏低可能源于海外用户为主、CI/自动化依赖拉取、高频更新轮询等，不代表异常行为判定。

| 插件 | 作者 | Stars | 总下载 | `npmmirror` | 镜像占比 | 类目 |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| [dsh-tokenbank](https://github.com/skillpie/dsh-plugins/tree/main/dsh-tokenbank) | skillpie | 6 | 937,279 | 7,594 | 0.8% | `model` |
| [dsh-skillpie](https://github.com/skillpie/dsh-plugins/tree/main/dsh-skillpie) | skillpie | 6 | 828,697 | 1,280 | 0.1% | `skill` |
| [dsh-browser-cdp](https://github.com/drscrewdriver/dsh-browser-cdp) | drscrewdriver | 84 | 430,794 | 16,674 | 3.9% | `browser` |
| [dsh-windows-parallel-mcp](https://github.com/drscrewdriver/dsh-windows-parallel-mcp) | drscrewdriver | 7 | 392,954 | 7,555 | 1.9% | `tools` |
| [dsh-llm-openai-completions](https://github.com/drscrewdriver/dsh-llm-openai-completions) | drscrewdriver | 3 | 299,166 | 4,540 | 1.5% | `model` |
| [dsh-perm-gate](https://github.com/drscrewdriver/dsh-perm-gate) | drscrewdriver | 9 | 288,233 | 8,198 | 2.8% | `security` |

## 4. `0.3.x` 兼容压力与创作者留存

| 样本范围 | 明确适配 `0.3.x` | 开放旧区间 | 锁死 `<0.3.0` | 未声明 `engines.dsh` |
| :--- | ---: | ---: | ---: | ---: |
| 全量可装（8,596） | **16.9%** (1,450) | 15.7% (1,353) | 14.3% (1,227) | 51.8% (4,452) |
| Top 200 `npmmirror` 核心 | **34.5%** (69) | 15.0% (30) | 5.5% (11) | 43.0% (86) |

- **`0.3.0-rc.1` 发布后存量老包跟进率**（基准 `2026-12-12`，实际观测窗 **5.6d**，已剔除 360 个新上架包）：存量全量 **29.6%**（2,424 / 8,191）；Top 200 镜像核心 **80.3%**（159 / 198）。
- **新插件被看见率与作者分层纠偏**：上架 31–60 天 npm 包 `npmmirror ≥ 500` 仅 **9.5%**（满 60 天 **16.9%**）；满 60 天老作者中单插件占比 **69.8%**（全量 75.4% 受 25.7% 新入驻作者拉高）；8 月入驻作者一周后再发新插件回流率 **16.8%**。
- **两个月创作者 Cohort 留存（`2026-10-22` → `2026-12-18`）**：基期 **4,213** 位作者中，仍在目录 **98.7%**；新增发布插件 **10.6%**（448 人）；至少更新 1 款旧包版本 **25.2%**（1,062 人）；综合活跃留存 **30.6%**；插件存活率 **97.1%**。

## 5. 常规能力分布 & 待复核静态信号（去误报）& 同短名多 Scope 提示

- **常规声明能力 Top 8**（已扫描 **12,773** 款）：`fs-read` **88.1%**、`fs-write` **72.6%**、`env` **71.7%**、`network` **71.6%**、`shell` **46.3%**、`credentials` **11.6%**、`llm` **11.0%**、`dynamic-code` **6.9%**。
- **待复核静态信号**（源自社区目录静态规则扫描，绝大多数为正常的“读 API Key + 联网”，非恶意判定）：原始命中 **1,676** 条，已剔除 **107** 款仅命中 XML Schema 文档 URL 误报（共过滤 130 次），净信号 **1,569** 款（9.6%）。
  - 安装期执行（`postinstall`）：**30**
  - 云元数据 IP（`169.254.169.254`）：**18**
  - 读取凭据 + 联网权限：**1,245**
  - 其他直连 IP / 明文 HTTP：**363**
- **同短名多 Scope 提示**：共检出 **300** 组共享相同短名的 npm 包名，高频示例：`dsh-pet` (2 包)、`dsh-cost-meter` (4 包)、`dsh-free-search` (2 包)、`dsh-ops` (2 包)、`dsh-skills-manager` (3 包)。

## 6. 跨日脉搏

- 首日观测基线已建立；从第 2 天起自动计算跨日新增、移除、热度增速飙升与新增风险标记。
