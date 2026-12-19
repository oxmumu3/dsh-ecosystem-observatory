/**
 * Deterministic bilingual classifier mapping DSH plugins to 9 real-world user scenarios.
 * Classifies on plugin name + leading summary text (primary purpose) and respects host-only categories
 * so generic search, vision, LLM-balance, and desktop-pet plugins stay in dev_infra.
 */
export const SCENARIOS = [
  {
    id: 'finance_tax',
    label_zh: '财税金融与投研',
    label_en: 'Finance, Tax & Quant',
    re: /(?:发票|开票|财税|报税|税务|记账|报销|财务报表|会计|股票|基金|投研|量化|行情|汇率|期货|加密货币|炒股|a股|美股|港股|\binvoice\b|\binvoicing\b|\btax\b|\btaxes\b|\baccounting\b|\bbookkeeping\b|\bfinance\b|\bfinancial\b|\bstock\b|\bstocks\b|\bquant\b|\btrading\b|\bcrypto\b|\bportfolio\b|\bfintech\b|\bakshare\b|\btushare\b|\byahoo[- ]finance\b)/i,
  },
  {
    id: 'life_family',
    label_zh: '生活健康与家庭',
    label_en: 'Life, Health & Family',
    re: /(?:天气预报|查天气|旅行|行程|机票|酒店|高铁|健康管理|健身|减脂|饮食|卡路里|菜谱|食谱|家庭助手|老人|爸妈|长辈|育儿|智能家居|米家|喂食器|通勤|打车|外卖|\bweather\b|\btravel\b|\btrip\b|\bflight\b|\bhotel\b|\bfitness\b|\bdiet\b|\brecipe\b|\bfamily assistant\b|\belder\b|\bsmart[- ]home\b|\bhome[- ]assistant\b|\bpetkit\b|\bcalorie\b|\bcommute\b|\btransit\b|\bpomodoro\b)/i,
  },
  {
    id: 'study_research',
    label_zh: '学术科研与学习',
    label_en: 'Research & Learning',
    re: /(?:论文|学术|文献综述|文献检索|题库|刷题|背单词|外语学习|课程|教材|私教|备考|作文|期刊|知网|\barxiv\b|\bpaper\b|\bpapers\b|\bacademic\b|\bscholar\b|\bbibtex\b|\blatex\b|\bzotero\b|\bliterature review\b|\bflashcard\b|\banki\b|\bvocab\b|\bquiz\b|\btutor\b|\bcurriculum\b|\btextbook\b|\bquantchem\b|\bbioinformatics\b|\bpubmed\b)/i,
  },
  {
    id: 'commerce_social',
    label_zh: '电商与社媒运营',
    label_en: 'Commerce & Social Ops',
    re: /(?:小红书|公众号|微信图文|抖音|快手|视频号|电商|淘宝|京东|拼多多|亚马逊|选品|运营|获客|私域|客服|营销|爆款|热榜|社媒|带货|\bxiaohongshu\b|\brednote\b|\bxhs\b|\bdouyin\b|\btiktok\b|\bshopify\b|\becommerce\b|\be-commerce\b|\btaobao\b|\bamazon\b|\bseo\b|\bmarketing\b|\bnewsletter\b|\bsocial media\b)/i,
  },
  {
    id: 'office_docs',
    label_zh: '办公文档与表格',
    label_en: 'Office Docs & Mail',
    re: /(?:表格|幻灯片|演示文稿|简历|会议纪要|合同|邮件|邮箱|日历|日程|周报|飞书文档|钉钉文档|公文|标书|office|\bpdf\b|\bdocx\b|\bxlsx\b|\bpptx\b|\bppt\b|\bpowerpoint\b|\bslides?\b|\bexcel\b|\blibreoffice\b|\buniver\b|\bspreadsheet\b|\bresume\b|\bcontract\b|\bmeeting notes\b|\bemail\b|\bimap\b|\bsmtp\b|\bgmail\b|\boutlook\b|\bqqmail\b|\bgoogle calendar\b|\bcaldav\b|\bnotion\b|\bfeishu\b|\blark\b|\bdingtalk\b|\bconfluence\b|\bjira\b|\blinear\b)/i,
  },
  {
    id: 'content_media',
    label_zh: '内容创作与音视频',
    label_en: 'Media, Audio & Writing',
    re: /(?:视频|剪辑|配音|播客|小说|网文|写作|排版|配图|海报|生图|绘图|绘画|漫画|字幕|转写|语音合成|音乐|歌单|白板|思维导图|流程图|3d模型|分镜|\bvideo\b|\bffmpeg\b|\baudio\b|\btts\b|\bwhisper\b|\basr\b|\bpodcast\b|\bnovel\b|\bfiction\b|\bcreative writing\b|\bstoryboard\b|\bsubtitle\b|\bmusic\b|\bspotify\b|\bsuno\b|\bimage[- ]gen\b|\bmidjourney\b|\bcomfyui\b|\bflux\b|\bstable[- ]diffusion\b|\bfigma\b|\bexcalidraw\b|\bmermaid\b|\bmindmap\b|\bwhiteboard\b|\billustration\b|\bposter\b|\bremotion\b|\bblender\b)/i,
  },
  {
    id: 'im_remote',
    label_zh: '远程操控与 IM 桥接',
    label_en: 'IM Bridges & Remote',
    re: /(?:远程|手机|移动端|桥接|飞书机器人|企业微信|企微|遥控|隧道|微信桥|\btelegram\b|\bdiscord\b|\bslack\b|\bwhatsapp\b|\bwecom\b|\bqqbot\b|\bonebot\b|\bnapcat\b|\bremote\b|\bmobile\b|\bphone\b|\bandroid\b|\bios\b|\bwebhook\b|\bnotification\b|\btunnel\b|\bngrok\b|\btailscale\b|\bwechat\b|\bweixin\b|\bdingbot\b)/i,
  },
  {
    id: 'personal_pkm',
    label_zh: '个人知识与长期记忆',
    label_en: 'PKM & Long-Term Memory',
    re: /(?:记忆|知识库|知识图谱|书签|笔记|待办|日记|复盘|收藏夹|第二大脑|个人助理|个人助手|数字分身|\bmemory\b|\bknowledge[- ]base\b|\bknowledge[- ]graph\b|\bobsidian\b|\blogseq\b|\bbookmark\b|\breadwise\b|\bweread\b|\bflomo\b|\bmemos\b|\btodos?\b|\bjournal\b|\bdiary\b|\bsecond[- ]brain\b|\bpkm\b|\bmem0\b|\bqdrant\b|\bchromadb\b)/i,
  },
  {
    id: 'dev_infra',
    label_zh: '开发者基建与宿主调优',
    label_en: 'Dev Infra & Host Tuning',
    re: /(?:终端|命令行|代码|编程|调试|代理|路由|模型切换|提示词|沙箱|容器|侧边栏|主题|皮肤|快捷键|浏览器|爬虫|桌宠|余额|监控|数据库|部署|服务器|运维|\bcli\b|\bsdk\b|\bmcp\b|\bgit\b|\bgithub\b|\bdocker\b|\bk8s\b|\bssh\b|\bterminal\b|\bshell\b|\bcode\b|\bcoding\b|\bdebug\b|\blint\b|\btheme\b|\bsidebar\b|\bprompt\b|\bsubagent\b|\bproxy\b|\bllm\b|\btoken\b|\bquota\b|\bchrome\b|\bbrowser\b|\bplaywright\b|\bpuppeteer\b|\bscrape\b|\bsandbox\b|\bdevtools\b|\bide\b|\bvscode\b|\bsql\b|\bdatabase\b|\bpostgres\b|\bredis\b|\bdevops\b|\bdeploy\b|\bci\/cd\b)/i,
  },
  {
    id: 'unclassified',
    label_zh: '未归类 / 通用杂项',
    label_en: 'Unclassified / General',
    re: /.*/,
  },
];

const HOST_INFRA_CATS = new Set(['theme', 'git', 'wsl', 'market', 'usage', 'security', 'fun', 'vision', 'browser', 'model', 'session', 'ui', 'mcp']);

export function classifyScenario(plugin) {
  const name = String(plugin?.name || '');
  const category = String(plugin?.category || '').toLowerCase();
  const desc = plugin?.description;
  const zh = desc && typeof desc === 'object' ? String(desc.zh || '') : String(desc || '');
  const en = desc && typeof desc === 'object' ? String(desc.en || '') : '';
  // Focus on plugin identity + opening summary rather than long tail README snippets
  const text = `${name} ${zh.slice(0, 140)} ${en.slice(0, 180)}`;

  // Respect explicit host/fun/utility categories unless strongly domain-specific
  if (HOST_INFRA_CATS.has(category)) {
    if (category === 'fun' || category === 'theme' || category === 'git' || category === 'wsl' || category === 'market' || category === 'usage' || category === 'model' || category === 'session' || category === 'ui' || category === 'mcp') {
      return 'dev_infra';
    }
    if (category === 'browser' && !/(?:小红书|抖音|淘宝|电商|amazon|shopify|xiaohongshu|tiktok)/i.test(text)) {
      return 'dev_infra';
    }
    if (category === 'vision' && !/(?:发票|invoice|合同|论文|arxiv|海报|分镜|storyboard)/i.test(text)) {
      return 'dev_infra';
    }
    if (category === 'security' && !/(?:合规|合同|财税|compliance)/i.test(text)) {
      return 'dev_infra';
    }
  }

  // Host widgets (whale balance widget, desktop pets) belong to dev_infra
  if (/\b(whale-widget|balance-whale|dsh-pet|desktop pet|桌宠|余额预警|peak\/off-peak|mcp-connector|mcp 连接器|mcp market)\b/i.test(text)) {
    return 'dev_infra';
  }

  // Explicit category shortcuts
  if (category === 'remote' || category === 'notify') return 'im_remote';
  if (category === 'memory') return 'personal_pkm';
  if (category === 'voice') return 'content_media';

  for (let i = 0; i < SCENARIOS.length - 1; i += 1) {
    const sc = SCENARIOS[i];
    if (sc.re.test(text)) {
      if (sc.id === 'finance_tax' && /api[- ]?(?:余额|cost|usage|billing)|token/i.test(text) && !/(?:股票|基金|发票|税务|会计|quant|akshare|tushare)/i.test(text)) {
        continue;
      }
      if (sc.id === 'content_media' && /\bblender\b/i.test(name) && /mcp|bridge|plugin/i.test(name)) {
        return 'content_media';
      }
      return sc.id;
    }
  }
  return 'unclassified';
}
