// Each gate describes one specific job. Feature phrases are independent pieces
// of evidence used to rank and explain a match *within* that job. A directory
// category, similar name, generic "agent" or shared permission never qualifies.
export const rules = [
  {
    id: 'personal', zh: '私人工作助理', en: 'Personal Agent',
    gate: /(?:个人|私人|工作)(?:助手|助理|秘书|管家|智能体|参谋|\s*agent)|(?:个人|私人)工作台|\b(?:personal|work) (?:agent|assistant|bot|secretary|chief of staff)\b|管理事务.{0,10}日程|manage tasks, calendar events/i,
    exclude: /陪伴|角色扮演|虚拟伴侣|宠物|roleplay|virtual companion|群聊协作|共享宿主|管理个人资料/i,
    features: [
      [/微信|wechat/i, '微信入口', 'WeChat'],
      [/分派|派发|派给|派活|交办|dispatch(?:es)? tasks|hands tasks/i, '任务分派', 'Delegation'],
      [/跟进|跟踪事项|记录进度|follow[- ]?up|tracks work items/i, '事项跟进', 'Follow-up'],
      [/提醒|remind/i, '提醒', 'Reminders'],
      [/日程|日历|calendar/i, '日程', 'Calendar'],
      [/记忆|memor(?:y|ies)/i, '记忆', 'Memory'],
      [/简报|briefing|daily digest/i, '简报', 'Briefings'],
      [/任务账本|待办|管理事务|跨会话事项|task ledger|to-dos?/i, '个人事务', 'Personal tasks'],
      [/整理项目|项目会话|projects? sessions?/i, '项目管理', 'Projects'],
    ],
    min: 2,
  },
  {
    id: 'mobile', zh: '手机远程交办', en: 'Mobile Remote',
    gate: /手机|移动端|平板|iphone|android|\b(?:phone|mobile|tablet)\b|微信工作助理|work assistant for wechat/i,
    exclude: /模拟器|\badb\b|simulator|emulator|投屏|操作 (?:android|ios)|桌宠|角色扮演|手机布局|窄屏|布局修复|移动端适配|移动端布局|手机端体验|手机实收|手机不受影响|热键模式|mobile layout|mobile styling|ssh operations/i,
    features: [
      [/派活|派发|分派|交办|发送任务|下发任务|send work|dispatch tasks|delegate tasks/i, '手机派活', 'Mobile delegation'],
      [/审批|批准|approv/i, '操作审批', 'Approvals'],
      [/进度|状态跟踪|progress/i, '查看进度', 'Progress'],
      [/继续对话|继续聊天|续聊|发送消息|发消息|发指令|发命令|send messages?|keep chatting|continue (?:a |the )?(?:session|chat)/i, '继续对话', 'Continue chats'],
      [/待办|\btodos?\b|后台任务/i, '待办或后台任务', 'To-dos or tasks'],
      [/通知|推送|notification/i, '通知', 'Notifications'],
      [/远程(?:控制|协作|操控|访问)|手机上使用这台电脑|remote (?:control|access)|远程控制台/i, '远程访问', 'Remote access'],
      [/会话|\bsessions?\b/i, '会话', 'Sessions'],
    ],
    min: 2,
    // Demand an action or a real, linked DSH client, not a mobile UI tweak.
    require: /派活|派发|分派|交办|发送任务|下发任务|远程(?:控制|协作|操控|访问)|继续对话|(?:手机|移动端).{0,10}(?:客户端|通道|接入|连上|发消息)|手机.{0,18}电脑|send work|dispatch tasks|delegate tasks|remote (?:access|control)|mobile (?:app|client)|phone console|keep chatting/i,
  },
  {
    id: 'discovery', zh: '插件发现与选型', en: 'Plugin Discovery',
    gate: /插件(?:推荐|检索|搜索|发现|导购|选型|市场|商店|商场)|(?:推荐|匹配|发现|查找|找|浏览|搜索)(?:社区|精选| DSH |并安装社区|并安装|预览)?插件|(?:find|recommend|browse|search(?: and install)?|match) (?:dsh |community |new )?plugins?\b|plugin (?:marketplace|store|catalog|discovery|recommender)/i,
    require: /社区插件|精选插件|推荐.{0,6}插件|插件.{0,4}推荐|市场目录|插件商店|插件导购|插件商场|插件市场|plugin[ _](?:guide|catalog|discovery|recommend|market|store)|(?:find|search|recommend|browse) (?:dsh )?plugins|community (?:catalog|plugin)/i,
    exclude: /搜索插件，|搜索插件：|联网搜索插件|网页搜索插件|已安装插件命名|已安装插件列表|快捷键.{0,10}插件搜索|仅搜索已安装|installed plugins only/i,
    features: [
      [/需求|用户目标|语义匹配|user goal|user needs?|natural language/i, '按需求匹配', 'Goal matching'],
      [/方案|配方|整套环境|recipe|plugin plan/i, '组合方案', 'Plugin plans'],
      [/推荐理由|给出理由|匹配理由|推荐的依据|reasons?|rationale/i, '推荐解释', 'Recommendation rationale'],
      [/社区|精选|多源|community|catalogs|curated/i, '社区目录', 'Community catalog'],
      [/安装|install/i, '安装', 'Installation'],
      [/检索|搜索|search/i, '搜索', 'Search'],
      [/评分|质量|排名|ranking|quality/i, '质量与排序', 'Ratings or ranking'],
    ],
    min: 1,
  },
  {
    id: 'access', zh: '跨设备访问工作区', en: 'Remote Workspace Access',
    gate: /远程访问.{0,24}(?:dsh|deepseek harness|工作区)|远程操控.{0,18}工作区|remote access (?:for|to).{0,24}(?:dsh|deepseek harness|workspace)/i,
    exclude: /ssh|远程桌面|模拟器/i,
    features: [
      [/配对|授权设备|设备授权|pairing|device authorization/i, '设备授权', 'Device pairing'],
      [/公网|隧道|tunnel/i, '网络接入', 'Connectivity'],
      [/加密|encrypted/i, '加密连接', 'Encryption'],
      [/多机|多设备|多端|multi.device/i, '多设备', 'Multiple devices'],
    ], min: 1,
  },
  {
    id: 'vision', zh: '让文本模型看图', en: 'Vision for Text Models',
    gate: /(?:纯文本|文本模型|无视觉|不支持视觉).{0,24}(?:看图|视觉|识图|图片|图像)|(?:视觉|看图|识图).{0,15}(?:纯文本|文本模型)|(?:text.only|non.vision).{0,35}(?:vision|image)/i,
    features: [
      [/ocr|文字识别/i, 'OCR', 'OCR'], [/截图|screenshot/i, '截图', 'Screenshots'],
      [/问答|question answering/i, '图片问答', 'Image Q&A'],
    ],
  },
  {
    id: 'safety', zh: '高风险操作拦截', en: 'Destructive Action Guards',
    gate: /(?:拦截|阻止|守卫|保护|检查).{0,20}(?:危险命令|高危命令|危险操作|破坏性|高风险|危险工具)|(?:高风险|危险命令|高危命令).{0,10}(?:阻止|拦截|审批)|(?:block|intercept|guard).{0,28}(?:destructive|risky|dangerous|high.risk)/i,
    features: [
      [/git/i, 'Git 操作', 'Git'], [/删除|文件系统|file system|delet/i, '文件操作', 'Files'],
      [/审批|确认|approv|confirm/i, '执行确认', 'Approvals'],
    ],
  },
  {
    id: 'providers', zh: '接入模型服务', en: 'Model Providers',
    gate: /(?:接入|接进).{0,20}(?:模型|deepseek harness|dsh)|模型(?:接入|供应商|提供商)|model provider|provider plugin/i,
    require: /模型|provider|ollama|chat completions|大语言模型/i,
    exclude: /用量统计|余额挂件|主题皮肤|排行榜|模型切换器|model picker/i,
    features: [
      [/登录|授权|oauth|sign.in|log.in/i, '账户接入', 'Account sign-in'],
      [/api key|密钥/i, 'API 密钥', 'API keys'], [/openai.{0,5}(?:兼容|compatible)/i, '兼容 OpenAI 接口', 'OpenAI compatibility'],
      [/本地模型|ollama|local model/i, '本地模型', 'Local models'],
      [/模型列表|模型目录|model list|model catalog/i, '模型列表', 'Model list'],
    ], min: 1,
  },
  {
    id: 'appearance', zh: '界面主题与配色', en: 'Interface Themes',
    gate: /(?:深色|浅色|明暗|配色|高对比|界面|外观|暗色|护眼|亮色|皮肤).{0,10}主题|主题.{0,10}(?:深色|暗色|配色|明暗|外观)|(?:dark|light|color|ui|colour) theme/i,
    exclude: /主题切换与配置备份|主题设置入口|跟随宿主主题|跟随系统主题|适配深色|适配暗色|支持暗色|支持深色/i,
    features: [
      [/深色|暗色|深浅|明暗|dark/i, '深色', 'Dark'],
      [/浅色|亮色|深浅|明暗|light theme/i, '浅色', 'Light'], [/配色|palette/i, '配色', 'Palette'],
    ], min: 1,
  },
  {
    id: 'rewind', zh: '会话回退', en: 'Conversation Rewind',
    gate: /会话回退|对话回退|回退到.{0,8}(?:消息|轮次)|回滚会话|rewind.{0,10}(?:chat|session|conversation)|conversation rewind/i,
    features: [
      [/分支|branch/i, '分支行为', 'Branch handling'],
      [/文件|file/i, '文件处理', 'File handling'], [/消息|message/i, '按消息', 'Messages'],
    ],
  },
  {
    id: 'ssh', zh: 'SSH 远程运维', en: 'SSH Operations',
    gate: /\bssh\b.{0,25}(?:运维|远程|终端|主机|工作区|连接|面板|remote|terminal|workspace|server)|(?:远程|终端|服务器|连接|remote|connect).{0,14}\bssh\b|sftp/i,
    features: [
      [/sftp/i, 'SFTP 传输', 'SFTP'],
      [/终端|terminal|pty/i, '终端', 'Terminal'],
      [/端口转发|port forward/i, '端口转发', 'Port forwarding'],
      [/工作区|workspace/i, '远程工作区', 'Remote workspace'],
    ], min: 1,
  },
  {
    id: 'messaging', zh: '聊天软件接入', en: 'Messaging Bridges',
    gate: /微信|企微|钉钉|飞书|\bqq\b|qqbot|wechat|telegram|discord|slack|feishu|wecom|whatsapp|dingtalk/i,
    require: /机器人|原生会话|对话通道|消息桥|桥接|双向|收发消息|消息网关|bot\b|bridge|two-way|messaging channel/i,
    exclude: /公众号|微信读书|小程序|仅推送|单向通知|只发不收|网页版抓取|朋友圈/i,
    features: [
      [/微信|wechat/i, '微信', 'WeChat'], [/\bqq|qq 机器人|qqbot/i, 'QQ', 'QQ'],
      [/飞书|feishu|lark/i, '飞书', 'Feishu'], [/钉钉|dingtalk/i, '钉钉', 'DingTalk'],
      [/telegram/i, 'Telegram', 'Telegram'], [/discord/i, 'Discord', 'Discord'],
      [/slack/i, 'Slack', 'Slack'], [/whatsapp/i, 'WhatsApp', 'WhatsApp'],
    ], min: 1, share: true,
  },
  {
    id: 'images', zh: '对话生图', en: 'Image Generation',
    gate: /对话.{0,6}生图|文生图|图生图|图片生成|生成图片|生成图像|图像生成|AI 绘画|一键生图|生成配图|image generation|text.to.image|generate(?:s|d)? images/i,
    exclude: /不支持生图|不能生图|无法生成图片|不能生成图片|no image generation/i,
    features: [
      [/对话|聊天|chat|conversation/i, '对话生图', 'Conversational generation'],
      [/图生图|image.to.image/i, '图生图', 'Image-to-image'],
      [/文生图|text.to.image/i, '文生图', 'Text-to-image'],
      [/编辑|修图|image editing/i, '图片编辑', 'Image editing'],
      [/本地|comfyui|local/i, '本地工具', 'Local tools'],
    ],
  },
  {
    id: 'writing', zh: '自媒体内容创作', en: 'Social Content Creation',
    gate: /自媒体|小红书|公众号|口播脚本|社媒|短视频|social media|xiaohongshu|rednote|douyin/i,
    require: /文案|写作|成稿|草稿|脚本|配图|排版|撰写|draft|copywriting|scriptwriting/i,
    features: [
      [/脚本|口播|script/i, '口播与脚本', 'Scripts'],
      [/封面|配图|cover|illustration/i, '封面与配图', 'Cover or illustration'],
      [/草稿|成稿|文案|写作|draft|writing/i, '撰稿', 'Drafting'],
      [/排版|formatting/i, '排版', 'Formatting'],
    ], min: 1,
  },
  {
    id: 'teams', zh: '多智能体协作', en: 'Multi-agent Teams',
    exclude: /上下文洞察|context insight|办公套件|office suite|过程汇报提醒|办公环境|实时协同编辑/i,
    gate: /多(?:智能体|代理|个 Agent).{0,12}(?:团队|协作|编排|分工)|(?:agent|智能体) 团队|多 agent 协作|multi[- ]agent (?:team|collaboration|orchestration)|agent teams?\b/i,
    features: [
      [/分工|委派|派发|分派|分配任务|delegat|dispatch/i, '分派任务', 'Delegation'],
      [/消息|信箱|通信|mailbox|messag/i, '成员通信', 'Messaging'],
      [/并行|并发|parallel/i, '并行执行', 'Parallel execution'],
      [/看板|监控|dashboard|monitor/i, '进度看板', 'Monitoring'],
    ],
  },
  {
    id: 'tasks', zh: '任务看板与跟进', en: 'Task Tracking',
    gate: /任务看板|待办看板|任务追踪|任务跟踪|跟踪任务|任务管理|任务账本|task (?:board|manager|tracker|tracking|ledger)|kanban/i,
    features: [
      [/会话|session/i, '关联会话', 'Sessions'], [/验收|核对|verification|acceptance/i, '验收', 'Verification'],
      [/分派|分配|assignee|assign/i, '分派', 'Assignment'], [/看板|kanban|board/i, '看板', 'Board'],
    ],
  },
  {
    id: 'memory', zh: '跨会话记忆', en: 'Long-term Memory',
    gate: /长期记忆|持久记忆|跨(?:项目|会话).{0,9}记忆|记忆(?:系统|召回|管理|检索|引擎|注入)|long.term memory|persistent memory|cross.session memor|memory (?:system|retrieval|manager)/i,
    features: [
      [/召回|检索|recall|retrieval/i, '检索召回', 'Retrieval'],
      [/提取|抽取|extract/i, '记忆提取', 'Extraction'],
      [/注入|inject/i, '注入上下文', 'Context injection'],
      [/跨会话|cross.session/i, '跨会话', 'Cross-session'],
      [/向量|vector/i, '向量搜索', 'Vector search'],
    ],
  },
  {
    id: 'usage', zh: '用量与费用追踪', en: 'Usage & Cost Tracking',
    gate: /余额|token 用量|用量统计|消耗统计|费用统计|成本统计|花费统计|token usage|usage (?:statistics|tracking)|cost (?:monitor|tracking)|api (?:cost|balance)/i,
    require: /统计|追踪|预算|监控|峰谷|计费|账单|展示|面板|查看|查询|显示|余额预警|余额挂件|实时余额|track|monitor|statistics|balance widget|budget/i,
    exclude: /减少.{0,8}token|节省.{0,8}token|reduce (?:the )?token usage|token savings/i,
    features: [
      [/余额|balance/i, '余额', 'Balance'], [/预算|budget/i, '预算', 'Budget'],
      [/峰谷|off.peak/i, '峰谷计价', 'Time-based pricing'], [/费用|花费|成本|cost/i, '费用', 'Cost'],
      [/token/i, 'Token 用量', 'Token usage'],
    ], min: 1,
  },
  {
    id: 'context', zh: '上下文压缩', en: 'Context Compression',
    gate: /上下文.{0,8}压缩|压缩.{0,8}上下文|context (?:compression|compaction)|compact(?:s|ing)? (?:the )?context/i,
    features: [
      [/自动|auto/i, '自动处理', 'Automation'], [/摘要|总结|summar/i, '摘要', 'Summaries'],
      [/阈值|threshold/i, '阈值设置', 'Thresholds'],
    ],
  },
  {
    id: 'browser', zh: '浏览器自动化', en: 'Browser Automation',
    gate: /浏览器自动化|浏览器操控|(?:控制|驱动|操作|接管).{0,15}(?:浏览器|chrome)|browser automation|control.{0,12}(?:chrome|browser)|playwright|\bcdp\b.{0,28}(?:自动化|控制|浏览器|browser|automation)/i,
    exclude: /浏览器扩展下载|仅打开浏览器|不能控制浏览器|不支持浏览器/i,
    features: [
      [/cdp/i, 'CDP', 'CDP'], [/playwright/i, 'Playwright', 'Playwright'],
      [/截图|screenshot/i, '截图', 'Screenshots'], [/点击|填表|click|fill forms/i, '页面交互', 'Page interaction'],
    ],
  },
  {
    id: 'search', zh: '联网搜索', en: 'Web Search',
    gate: /联网搜索|互联网搜索|多引擎搜索|搜索引擎聚合|搜索网页|web search|search the web|internet search|search engines/i,
    features: [
      [/多引擎|\d+ 个引擎|多个搜索引擎|multi.engine|search engines/i, '多引擎', 'Multiple engines'],
      [/免 key|无需.{0,5}key|keyless|no api key/i, '免密钥', 'Keyless'],
      [/抓取|正文|extract|fetch/i, '抓取网页', 'Fetch pages'],
    ],
  },
  {
    id: 'skills', zh: '技能管理', en: 'Skill Management',
    gate: /技能(?:管理|中心|市场|商店)|管理.{0,8}技能|skill(?:s)? (?:manager|management|marketplace|hub)|manage.{0,8}skills/i,
    features: [
      [/安装|install/i, '安装', 'Install'], [/搜索|检索|search/i, '搜索', 'Search'],
      [/创建|编写|create|authoring/i, '创建', 'Create'], [/禁用|停用|disable/i, '停用', 'Disable'],
    ],
  },
  {
    id: 'sessions', zh: '会话归档与找回', en: 'Session Archives',
    gate: /归档会话|已归档|会话归档|归档.{0,8}对话|archived (?:sessions|chats)|session archiv/i,
    features: [
      [/恢复|还原|restore/i, '恢复', 'Restore'], [/搜索|检索|search/i, '搜索', 'Search'],
      [/删除|delete/i, '删除', 'Delete'], [/批量|bulk/i, '批量操作', 'Batch actions'],
    ],
  },
  {
    id: 'pet', zh: '桌宠互动', en: 'Desktop Pets',
    gate: /桌面宠物|桌宠|桌面陪伴宠物|desktop pet|virtual pet|养亲密度/i,
    features: [
      [/喂|养成|feed/i, '养成', 'Pet care'], [/互动|交互|interact/i, '互动', 'Interaction'],
      [/状态|state|status/i, '状态联动', 'Status'], [/动画|animation/i, '动画', 'Animation'],
    ],
  },
  {
    id: 'slides', zh: '演示文稿制作', en: 'Presentation Authoring',
    gate: /幻灯片|演示文稿|\bpptx?\b|powerpoint|presentation slides/i,
    require: /生成|编辑|制作|导出|创建|生成器|generate|export|create|edit/i,
    features: [
      [/pptx/i, 'PPTX', 'PPTX'], [/html/i, 'HTML', 'HTML'],
      [/可编辑|编辑器|editable|editor/i, '可编辑', 'Editable'],
    ],
  },
  {
    id: 'speech', zh: '语音转文字', en: 'Speech to Text',
    gate: /语音(?:输入|识别|转写|转文字)|音频转写|听写|speech.to.text|speech recognition|dictation|\basr\b/i,
    features: [
      [/本地|离线|local|offline/i, '本地或离线', 'Local or offline'],
      [/实时|streaming|real.time/i, '实时', 'Real time'], [/whisper/i, 'Whisper', 'Whisper'],
    ],
  },
  {
    id: 'synthesis', zh: '文字转语音', en: 'Text to Speech',
    gate: /文字转语音|文本转语音|语音合成|朗读回复|朗读助手|text.to.speech|\btts\b/i,
    features: [
      [/朗读|read aloud/i, '朗读', 'Read aloud'], [/音色|声音克隆|voice clon/i, '音色', 'Voices'],
      [/离线|offline/i, '离线', 'Offline'],
    ],
  },
];
// One feature-only prior for all products. A title, author or product mapping cannot bypass this.
export function support(text) {
  return Object.fromEntries(rules.map(rule=>{
    const signal = rule.gate.test(text);
    const blocked = rule.exclude?.test(text) || (rule.require && !rule.require.test(text));
    const n = rule.features.filter(([re])=>re.test(text)).length;
    if(blocked)return [rule.id,-1];
    if(signal && n >= (rule.min || 0))return [rule.id,2];
    return [rule.id,signal || n>=2 ? 1 : 0];
  }));
}
