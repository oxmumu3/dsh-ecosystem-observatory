import { join } from 'node:path';
import { PROJECT_ROOT, atomicWriteText, readJson } from './lib/utils.mjs';

function safeEmbedJson(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildHtml(data) {
  const embedded = safeEmbedJson(data);
  const f = data.funnel;
  const desc = `DSH Ecosystem Observatory — ${f.community_total.toLocaleString('en-US')} community plugins, ${f.market_index_count.toLocaleString('en-US')} installable npm packages, ${f.host.stars.toLocaleString('en-US')} host stars. Snapshot ${data.meta.snapshot_date}.`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>DSH Ecosystem Observatory · DSH 插件生态日常观测台</title>
<!-- artifact-meta: local-v2 -->
<link rel="canonical" href="https://oxmumu3.github.io/dsh-ecosystem-observatory/" />
<meta name="description" content="${desc.replace(/"/g, '&quot;')}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://oxmumu3.github.io/dsh-ecosystem-observatory/" />
<meta property="og:title" content="DSH Ecosystem Observatory · DSH 插件生态日常观测台" />
<meta property="og:description" content="${desc.replace(/"/g, '&quot;')}" />
<meta property="og:image" content="https://oxmumu3.github.io/dsh-ecosystem-observatory/og-card.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="DSH Ecosystem Observatory" />
<meta name="twitter:description" content="${desc.replace(/"/g, '&quot;')}" />
<meta name="twitter:image" content="https://oxmumu3.github.io/dsh-ecosystem-observatory/og-card.png" />
<style>
:root {
  --canvas:#FAFAFA; --sheet:#FFFFFF; --subtle:#F4F5F7; --line:#E4E7EC; --line-strong:#171717;
  --ink:#111318; --ink-2:#3F4652; --muted:#667080;
  --signal-blue:#0062FF; --signal-teal:#0A8577; --signal-amber:#C2410C; --signal-green:#067647;
  --sans:Inter,-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  --mono:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;
  --rule:1px solid var(--line); --pad:24px;
}
[data-theme="dark"] {
  color-scheme:dark;
  --canvas:#08090B; --sheet:#0E1014; --subtle:#14171D; --line:#22262F; --line-strong:#ECEFF4;
  --ink:#F3F5F8; --ink-2:#B8C0CC; --muted:#788292;
  --signal-blue:#4D94FF; --signal-teal:#2DD4BF; --signal-amber:#FB923C; --signal-green:#34D399;
}
* { box-sizing:border-box; min-width:0 }
[hidden] { display:none !important }
body { margin:0; background:var(--canvas); color:var(--ink); font:13px/1.5 var(--sans); font-variant-numeric:tabular-nums; overflow-wrap:anywhere }
h1,h2,h3,p { margin:0 }
h1,h2,h3,strong,b { font-weight:600 }
h1 { display:flex; align-items:center; gap:10px; font-size:28px; line-height:1.2; letter-spacing:-.035em }
h1 svg { flex:none }
h2 { font-size:19px; letter-spacing:-.02em; line-height:1.3 }
h3 { font-size:13px; margin:15px 0 7px }
a { color:var(--signal-blue); text-decoration:none }
a:hover { text-decoration:underline }
button,input,select { font:inherit; color:inherit; background:var(--sheet); border:var(--rule); border-radius:3px; padding:5px 9px }
button,summary,select,.ev-pin { cursor:pointer }
:focus-visible { outline:2px solid var(--signal-blue); outline-offset:1px }
button:hover,summary:hover,tr:hover td { background:var(--subtle); color:var(--ink) }
code,.num,.axis { font-family:var(--mono); font-variant-numeric:tabular-nums }
small,.note,.legend,footer { color:var(--muted); font-size:12px }
.icon { vertical-align:-2px; flex:none }
.row,.legend,.head,.seg,.between { display:flex; align-items:center; gap:8px; flex-wrap:wrap }
.between,.head { justify-content:space-between }
.head { gap:10px 16px; margin-bottom:14px }
.deck { font-size:13px; color:var(--ink-2); margin-top:5px }
.legend { gap:6px 14px; margin-top:9px }
.legend span { display:inline-flex; gap:5px; align-items:center }
.key { display:inline-block; width:12px; height:3px; background:currentColor }
.dashed { height:0; border-top:2px dashed; background:none }
.diamond,.dot,.ring { width:8px; height:8px }
.diamond { transform:rotate(45deg) }
.dot,.ring { border-radius:50% }
.ring { border:2px solid; background:none }
.seg { max-width:100%; gap:2px; background:var(--subtle); padding:2px; border-radius:4px; font-size:12px }
.seg button { background:none; border:1px solid transparent; color:var(--ink-2); padding:4px 9px; line-height:1.45; font-weight:500; flex:auto }
.seg button:hover { color:var(--ink); border-color:var(--line) }
.seg button.active { color:var(--ink); background:var(--sheet); border-color:var(--line); font-weight:600 }
.tag { display:inline-block; padding:1px 6px; background:var(--subtle); border:var(--rule); font-size:11.5px; color:var(--ink-2); border-radius:3px }
.teal { color:var(--signal-teal) }
.amber { color:var(--signal-amber) }
.method-bar { position:sticky; top:0; z-index:5; background:var(--sheet); border-bottom:var(--rule); font-size:12px; color:var(--ink-2) }
.method-inner { max-width:1380px; margin:auto; padding:7px var(--pad) }
.shell { max-width:1380px; margin:0 auto; border-left:1px solid var(--line); border-right:1px solid var(--line); background:var(--sheet) }
.shell > * { border-bottom:var(--rule) }
.shell .masthead { padding:22px var(--pad); border-bottom:1px solid var(--line-strong) }
.host { font-size:12px; gap:12px }
.funnel,.band,.metrics,.hist { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)) }
.band { grid-template-columns:repeat(12,minmax(0,1fr)) }
.band > * { grid-column:span 6 }
.band > .wide { grid-column:span 7 }
.band > .narrow { grid-column:span 5 }
.band > * + *,.funnel > * + *,.metrics > * + * { border-left:var(--rule) }
.panel,.tier { padding:20px var(--pad) }
.tier { display:grid; gap:11px; align-content:start }
.tier-num { font-size:clamp(44px,3.8vw,54px); font-weight:600; letter-spacing:-.04em; line-height:1; font-variant-numeric:tabular-nums }
.track { height:6px; display:flex; background:var(--subtle) }
.track > span { display:block; height:100% }
.tier .track { height:8px }
.star-strip { padding:12px var(--pad); gap:12px 20px }
.stats { gap:16px }
.stats b { display:block; font-size:16px }
.hist { grid-template-columns:repeat(6,minmax(0,1fr)); gap:5px; flex:0 1 350px; text-align:center; align-items:end; font-size:11px; color:var(--muted) }
.hist i { display:block; background:var(--signal-blue); margin:0 auto 3px; width:76% }
.chart svg { width:100%; height:auto; display:block; font-size:11px; fill:var(--muted) }
.chart text { pointer-events:none }
.chart .direct { font:600 12px var(--mono); fill:var(--ink); paint-order:stroke; stroke:var(--sheet); stroke-width:3px; stroke-linejoin:round }
.chart .bub-pt.highlight,.bub-pt:focus,.chart .tl-pt:hover { stroke:var(--ink); stroke-width:2px; fill-opacity:1 }
.chart [data-tip] { cursor:crosshair }
.chart .ev-pin[data-tip] { cursor:pointer }
#tooltip { position:fixed; pointer-events:none; z-index:10; background:var(--ink); color:var(--sheet); padding:9px 12px; border-radius:3px; font-size:12px; max-width:min(320px,90vw); white-space:pre-line }
.drawer,.banner { background:var(--subtle); margin-top:12px; padding:11px 13px; font-size:12px; color:var(--ink-2) }
.banner { border-left:2px solid var(--signal-amber); margin-bottom:12px }
.entry { border-top:var(--rule); padding:7px 0; font-size:12px }
.entry:first-child { border:0 }
details { border-top:var(--rule) }
summary { list-style:none; padding:11px 0; display:flex; align-items:center; gap:9px }
summary::-webkit-details-marker { display:none }
summary::before { content:""; width:6px; height:6px; border:solid var(--muted); border-width:0 1px 1px 0; transform:rotate(-45deg); flex:none; margin:0 3px }
details[open] > summary::before { transform:rotate(45deg) }
summary b { flex:1 }
summary small { display:block; font-weight:400 }
summary .track { flex:0 0 30% }
.samples { max-height:210px; overflow:auto; background:var(--subtle); padding:0 10px }
.metrics { grid-template-columns:repeat(4,minmax(0,1fr)); border-block:var(--rule); margin-top:14px }
.metrics > div { padding:10px; font-size:12px; color:var(--ink-2) }
.metrics b { display:block; color:var(--ink); font-size:21px; letter-spacing:-.03em }
.pair { grid-template-columns:repeat(2,minmax(0,1fr)) }
.pair > div:nth-child(odd) { border-left:0 }
.pair > div:nth-child(n+3) { border-top:var(--rule) }
.tier-compare { display:grid; grid-template-columns:100px 1fr auto; align-items:center; gap:12px; font-size:12px }
.tier-compare .track + .track { margin-top:5px }
.tier-compare small { display:block }
.table-wrap { width:100%; max-width:100%; max-height:540px; overflow:auto; border-block:var(--rule); margin-top:12px }
.compact { max-height:410px }
table { width:100%; border-spacing:0; font-size:12.5px; text-align:left; overflow-wrap:normal }
th,td { padding:8px 10px; border-bottom:var(--rule); vertical-align:middle }
tr:last-child td { border-bottom:0 }
th { position:sticky; top:0; z-index:1; font-size:11.5px; font-weight:600; white-space:nowrap; color:var(--ink-2); background:var(--subtle) }
th button { background:none; border:0; padding:0 }
th button:hover { color:var(--signal-blue) }
.r { text-align:right; white-space:nowrap }
td.r { font:12px var(--mono) }
.compact td,.compact th { padding:6px 7px; font-size:11.5px }
td code { font-size:12px }
.compact code { white-space:nowrap; font-size:11.5px }
.measure { display:block; min-width:52px; font-weight:600 }
.measure .track { margin-top:3px; height:3px }
.pkg { min-width:265px; max-width:510px; overflow-wrap:anywhere }
.pkg small { display:block; margin-top:3px; line-height:1.45 }
#rad-tab-seg { gap:0 18px; background:none; padding:0; border-radius:0; border-bottom:var(--rule) }
#rad-tab-seg button { padding:8px 0; border:0; border-bottom:2px solid transparent; border-radius:0; font-size:13px; flex:none }
#rad-tab-seg button.active { border-color:var(--line-strong) }
.filters { margin-top:12px; font-size:12px }
.search { position:relative; flex:0 1 300px; max-width:100% }
.search svg { position:absolute; top:50%; left:9px; transform:translateY(-50%); color:var(--muted) }
.search input { width:100%; padding-left:29px }
.compat { margin-top:12px }
.compat .track { height:15px; margin-top:5px }
.fresh { display:flex; text-align:center; gap:6px; align-items:end; font-size:11.5px }
.fresh div { flex:1; color:var(--ink-2) }
.fresh i { display:block; margin:3px auto; width:70%; background:var(--signal-blue) }
.spectrum { display:grid; grid-template-columns:minmax(95px,1fr) 1fr 55px 70px 62px; align-items:center; gap:6px; border-bottom:var(--rule); padding:7px 0; font-size:12px }
footer { padding:18px var(--pad) 28px }
footer .row { margin-top:8px; gap:6px 16px }
@media (max-width: 1120px) {
  :root { --pad:18px }
  h1 { font-size:23px }
  .band,.funnel { grid-template-columns:minmax(0,1fr) }
  .band > :is(.panel,.wide,.narrow) { grid-column:1 }
  .band > * + *,.funnel > * + * { border-left:0; border-top:var(--rule) }
  .tier { grid-template-columns:minmax(138px,1fr) 2fr; gap:6px 14px; align-items:center; padding-block:13px }
  .tier-num { font-size:38px; grid-row:1/4 }
  .star-strip .hist { flex:1 1 300px }
  .panel { padding-block:17px }
}
@media (max-width: 600px) {
  :root { --pad:13px }
  .method-inner { gap:4px; padding-block:5px }
  .method-info { display:contents }
  .method-info > span:first-child { flex-basis:100% }
  .method-info .tag { border:0; padding:0; background:none; font-size:10.5px }
  .window-range { display:none }
  .seg button { padding:5px 7px }
  h1 { font-size:20px; gap:7px }
  h2 { font-size:17px }
  .shell .masthead { padding-block:16px }
  .host { gap:4px 10px }
  .tier { grid-template-columns:100px 1fr; gap:6px 9px }
  .tier-num { font-size:31px; grid-row:1/3 }
  .tier .note { grid-column:1/-1; font-size:11.5px }
  .tier .between { gap:2px 6px; font-size:12px }
  .stats { width:100%; justify-content:space-between; gap:5px }
  .hist { font-size:10px }
  .metrics > div { padding:7px 5px; font-size:11px }
  .metrics small { font-size:10.5px }
  .metrics b { font-size:17px }
  .spectrum { grid-template-columns:86px 1fr 43px 51px 47px; font-size:11px; gap:3px }
  #rad-tab-seg { gap:0 12px }
  #rad-tab-seg button { font-size:12px; flex:auto }
  .filters .search { flex:1 1 170px }
  .tier-compare { grid-template-columns:80px 1fr auto }
  summary .track { flex-basis:22% }
}
</style>
</head>
<body>
<header class="method-bar"><div class="method-inner between" id="method"></div></header>
<main class="shell">
  <section class="masthead between" id="masthead"></section>
  <section class="funnel" id="funnel-row"></section>
  <section class="star-strip between" id="star-strip"></section>
  <section class="panel" id="timeline"></section>
  <div class="band">
    <section class="panel wide" id="supply"></section>
    <section class="panel narrow" id="scenarios"></section>
  </div>
  <div class="band">
    <section class="panel" id="lorenz"></section>
    <section class="panel" id="creators"></section>
  </div>
  <section class="panel" id="radar"></section>
  <div class="band">
    <section class="panel" id="compat"></section>
    <section class="panel" id="security"></section>
  </div>
  <footer id="site-footer"></footer>
</main>
<div id="tooltip" role="tooltip" hidden></div>
<script id="obs-data" type="application/json">${embedded}</script>
<script>(${dashboard.toString()})();</script>
</body>
</html>
`;
}

// Serialize a self-contained client so Node also syntax-checks the embedded JavaScript.
function dashboard() {
  const $ = (id) => document.getElementById(id);
  const DATA = JSON.parse($('obs-data').textContent);
  const { meta, funnel: f, timeline, categories, creators, radar, compatibility, downloads } = DATA;
  const state = {
    lang: 'zh',
    theme: 'light',
    sm: 'unique_repos',
    tl: 'market',
    date: null,
    bub: 'mirror',
    view: 'plot',
    lor: 'stars',
    creator: 'tiers',
    tab: 'gems',
    security: 'flags',
    query: '',
    category: 'all',
  };
  const sort = { supply: ['count', -1], radar: ['downloads_mirror', -1], creators: ['count', -1] };
  const tr = (zh, en) => (state.lang === 'zh' ? zh : en);
  const fmt = (n) => (Number.isFinite(n) ? n.toLocaleString('en-US') : '—');
  const pct = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) + '%' : '—');
  const ratio = (n) => (Number.isFinite(n) ? n.toFixed(2) + '×' : '—');
  const share = (n, total) => (total ? (100 * n) / total : 0);
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  function safeHref(u) {
    try {
      const url = new URL(String(u));
      if (['https:', 'http:'].includes(url.protocol)) return url.href;
    } catch {}
    return '#';
  }
  const blue = 'var(--signal-blue)',
    teal = 'var(--signal-teal)',
    amber = 'var(--signal-amber)',
    green = 'var(--signal-green)',
    muted = 'var(--muted)',
    ink = 'var(--ink)',
    sheet = 'var(--sheet)';
  const icon = (name) => {
    const paths = {
      search: 'M10.5 10.5m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M16 16l5 5',
      external: 'M6 18 18 6M6 6h12v12',
      moon: 'M21 14a9 9 0 0 1-11-11A9.2 9.2 0 1 0 21 14Z',
      sun: 'M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5m13-13L20 4',
    };
    return `<svg class="icon" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  };
  const link = (url, label) =>
    safeHref(url) === '#'
      ? esc(label)
      : `<a href="${esc(safeHref(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('external')}</a>`;
  const head = (title, deck, controls = '') =>
    `<div class="head"><div><h2>${esc(title)}</h2><p class="deck">${esc(deck)}</p></div>${controls}</div>`;
  const seg = (key, options, id = key + '-mode-seg') =>
    `<div class="seg" role="group" id="${id}">${Object.entries(options)
      .map(
        ([k, label]) =>
          `<button ${key === 'lang' ? `id="btn-lang-${k}"` : ''} data-${key}="${k}" aria-pressed="${state[key] === k}" class="${state[key] === k ? 'active' : ''}">${esc(label)}</button>`,
      )
      .join('')}</div>`;
  const fill = (width, color, title = '') =>
    `<span style="width:${Math.min(100, Math.max(0, Number(width)))}%;background:${color}"${title ? ` title="${esc(title)}"` : ''}></span>`;
  const track = (width, color) => `<span class="track">${fill(width, color)}</span>`;
  const key = (label, col, shape = '') =>
    `<span><i class="key ${shape}" style="color:${col}"></i>${esc(label)}</span>`;
  const legend = (...keys) => `<div class="legend">${keys.join('')}</div>`;
  const metrics = (items, pair = false) =>
    `<div class="metrics${pair ? ' pair' : ''}">${items
      .map(([label, value, detail]) => `<div>${esc(label)}<b>${esc(value)}</b><small>${esc(detail)}</small></div>`)
      .join('')}</div>`;
  const ghOnly = () => tr('仅 GitHub', 'GH-only');
  const starLabel = () => tr('星标', 'Stars');
  const tip = (text) => `data-tip="${esc(text)}" aria-label="${esc(text)}" tabindex="0"`;
  const tooltip = $('tooltip');
  let highlighted;
  function showTip(e) {
    let node = e.target.closest('[data-tip]');
    if (!node) return;
    // Overlapping circles share the pointer area. Give the closest center priority.
    if (node.matches('.bub-pt') && e.type === 'pointermove') {
      const matrix = node.getScreenCTM?.();
      if (matrix) {
        const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
        let nearest = Infinity;
        for (const dot of node.ownerSVGElement.querySelectorAll('.bub-pt')) {
          const distance = Math.hypot(dot.cx.baseVal.value - point.x, dot.cy.baseVal.value - point.y);
          if (distance < nearest && distance <= dot.r.baseVal.value) {
            nearest = distance;
            node = dot;
          }
        }
      }
      highlighted?.classList.remove('highlight');
      highlighted = node;
      highlighted.classList.add('highlight');
    }
    tooltip.textContent = node.dataset.tip;
    tooltip.hidden = false;
    const rect = node.getBoundingClientRect();
    const x = e.clientX ?? rect.left,
      y = e.clientY ?? rect.bottom;
    tooltip.style.left = Math.max(6, Math.min(x + 12, innerWidth - tooltip.offsetWidth - 8)) + 'px';
    tooltip.style.top =
      Math.max(6, y + tooltip.offsetHeight + 18 > innerHeight ? y - tooltip.offsetHeight - 12 : y + 12) + 'px';
  }
  function hideTip() {
    tooltip.hidden = true;
    highlighted?.classList.remove('highlight');
  }
  document.addEventListener('pointermove', showTip);
  document.addEventListener('focusin', showTip);
  for (const event of ['pointerout', 'focusout', 'scroll', 'click'])
    document.addEventListener(event, hideTip, true);

  function header() {
    document.documentElement.lang = tr('zh-CN', 'en');
    document.documentElement.dataset.theme = state.theme;
    const light = state.theme === 'light',
      win = meta.downloads_window;
    $('method').innerHTML = `<div class="row method-info">
      <span>${tr('独立第三方观测 · 与 DeepSeek 无官方隶属关系', 'Independent observatory · Unaffiliated with DeepSeek')}</span>
      <span class="tag">${tr('快照', 'Snapshot')} ${esc(meta.snapshot_date)}</span>
      <span class="tag">${fmt(win.days)}${tr(' 天下载', 'd downloads')}<span class="window-range"> · ${esc(win.start.slice(5))} – ${esc(win.end.slice(5))}</span></span></div>
      <div class="row">${seg('lang', { zh: '中', en: 'EN' })}<button id="btn-theme">${icon(light ? 'moon' : 'sun')} ${light ? tr('深色', 'Dark') : tr('浅色', 'Light')}</button></div>`;
    $('masthead').innerHTML =
      `<h1><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M1 14C4 8 10 7 15 11Q21 16 23 10Q19 10 18 5Q22 5 24 8Q24 4 28 3Q28 9 25 11C24 21 16 25 8 21Q3 20 1 14ZM6 13a1 1 0 1 0 2 0 1 1 0 1 0-2 0ZM10 17Q15 21 20 16Q16 22 10 17Z"/></svg>${tr('DSH 插件生态日常观测台', 'DSH Ecosystem Observatory')}</h1>
      <div class="row host">${link('https://github.com/' + f.host.repo, f.host.repo)}
      <span>${starLabel()} <b>${fmt(f.host.stars)}</b></span><span>${tr('派生', 'Forks')} <b>${fmt(f.host.forks)}</b></span><code class="tag">${esc(f.host.latest_release)}</code></div>`;
    const base = f.github_topic_raw,
      indexed = pct(share(f.community_total, base)),
      installable = pct(share(f.market_index_count, f.community_total));
    const strata = [
      [
        'GitHub · topic:dsh-plugin',
        base,
        tr('主题仓库', 'Topic repos'),
        fill(100, ink),
        tr('含非插件仓库。各层比例为规模对比。', 'Includes non-plugin repos. Ratios compare layer sizes.'),
      ],
      [
        tr('社区收录', 'Community index'),
        f.community_total,
        tr(`收录比 ${indexed}`, `${indexed} indexed`),
        fill(share(f.has_npm_count, base), blue) + fill(share(f.github_only_count, base), muted),
        `${key('npm ' + fmt(f.has_npm_count), blue)}${key(ghOnly() + ' ' + fmt(f.github_only_count), muted)}`,
      ],
      [
        tr('可装索引', 'Installable index'),
        f.market_index_count,
        tr(`可装比 ${installable}`, `${installable} installable`),
        fill(share(f.market_index_count, base), teal),
        tr('标准 npm 安装目录', 'Standard npm catalog') + ' · index.json',
      ],
    ];
    $('funnel-row').innerHTML = strata
      .map(
        ([label, n, rate, bar, note], i) => `<div class="tier">
      <div class="between"><strong>${label}</strong><span style="color:${[muted, blue, teal][i]}">${rate}</span></div>
      <div class="tier-num">${fmt(n)}</div><div class="track">${bar}</div><div class="note legend" style="margin:0">${note}</div></div>`,
      )
      .join('');
  }
  function stars() {
    const s = DATA.stars[state.sm],
      q = s.quantiles,
      max = Math.max(...s.buckets.map((b) => b.count), 1);
    $('star-strip').innerHTML = `<div><div class="row"><strong>${starLabel()}</strong>${seg(
      'sm',
      {
        unique_repos: tr('仓库去重', 'Unique repos'),
        standalone_entries: tr('独立插件', 'Standalone'),
        raw_entries: tr('原始条目', 'Raw entries'),
      },
      'star-mode-seg',
    )}</div><small>${fmt(f.unique_github_repos)} ${tr('个独立仓库', 'unique repos')} · ${fmt(f.monorepo_entries)} ${tr('个单仓多包条目', 'monorepo entries')}</small></div>
    <div class="stats row">${[
      [tr('样本', 'Sample'), fmt(q.count)],
      [tr('中位数', 'Median'), fmt(q.median)],
      ['P90', fmt(q.p90)],
      ['P99', fmt(q.p99)],
      [tr('零星标', 'Zero stars'), pct(s.buckets[0].pct)],
    ]
      .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`)
      .join('')}</div>
    <div class="hist">${s.buckets.map((b) => `<div ${tip(`${b.bucket} ${starLabel()} · ${fmt(b.count)} (${pct(b.pct, 2)})`)}><i style="height:${Math.max(1, (30 * b.count) / max)}px"></i>${esc(b.bucket)}</div>`).join('')}</div>`;
  }

  // All chart coordinates are derived from the current column, including local previews.
  const width = (id, max) => Math.max(350, Math.min(max, $(id).clientWidth || max));
  const svg = (w, h, body, label) =>
    `<svg viewBox="0 0 ${w} ${h}" width="100%" aria-label="${esc(label)}">${body}</svg>`;
  const line = (x, y, u, v, color = 'var(--line)', weight = 1, dash = '') =>
    `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${weight}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const text = (x, y, label, anchor = 'middle', cls = 'axis') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(label)}</text>`;
  const ticks = (n, draw) => Array.from({ length: n + 1 }, (_, i) => draw(i / n)).join('');
  const day = (date) => Date.parse(date + 'T00:00:00Z') / 86400000;
  const dateLabel = (d) => new Date(d * 86400000).toISOString().slice(5, 10);
  const chartBox = (id) => `<div class="chart" id="${id}"></div>`;

  function historyChart() {
    const modes = {
      market: tr('可装索引', 'Installable Index'),
      topic: 'GitHub Topic',
      monthly: tr('月度收录', 'Monthly Wave'),
      added: tr('每日新增 · 60 天', 'Daily Added (60d)'),
    };
    $('timeline').innerHTML =
      head(tr('生态规模与新增', 'Growth and additions'), '', seg('tl', modes)) +
      chartBox('timeline-chart') +
      '<div id="timeline-legend"></div><div id="event-drawer" class="drawer" hidden></div>';
    const W = width('timeline-chart', 1340),
      left = 48,
      right = W - 24,
      span = right - left,
      top = 32,
      bottom = W < 560 ? 206 : 224;
    const monthly = state.tl === 'monthly',
      market = state.tl === 'market';
    let body = '',
      deck = '',
      keys = [],
      height = bottom + 35;
    function grid(lo, hi) {
      return ticks(4, (t) => {
        const y = bottom - t * (bottom - top);
        return line(left, y, right, y) + text(left - 7, y + 4, fmt(Math.round(lo + t * (hi - lo))), 'end');
      });
    }
    if (monthly || state.tl === 'added') {
      const rows = monthly ? timeline.monthly_added : timeline.daily_added_60d;
      const amount = (r) => (monthly ? r.total : r.count);
      const peak = rows.reduce((a, b) => (amount(a) > amount(b) ? a : b));
      const ceiling = Math.ceil(Math.max(1, amount(peak)) / (monthly ? 400 : 40)) * (monthly ? 400 : 40);
      const step = span / rows.length,
        bw = monthly ? Math.min(108, step * 0.62) : step * 0.78;
      body = grid(0, ceiling);
      const n = fmt(amount(peak)),
        when = monthly ? peak.month : peak.date;
      deck = tr(
        `按收录日期统计，${when} 新增最多，共 ${n} 条。目录截至 ${meta.plugins_updated}。`,
        `${when} led with ${n} additions by catalog entry date. Coverage through ${meta.plugins_updated}.`,
      );
      keys = monthly
        ? [
            key('npm', teal),
            key(ghOnly(), blue),
            tr('百分比为当月 npm 占比', 'Percentages show monthly npm share'),
          ]
        : [key(tr('按 added 字段还原每日收录量', 'Daily entries by added date'), blue)];
      rows.forEach((r, i) => {
        const x = left + (i + 0.5) * step,
          h = (amount(r) / ceiling) * (bottom - top),
          y = bottom - h;
        const shareText = pct(share(r.has_npm, r.total));
        const info = monthly
          ? `${r.month} · ${fmt(r.total)}\nnpm ${fmt(r.has_npm)} (${shareText}) · ${ghOnly()} ${fmt(r.github_only)}`
          : `${r.date} · ${tr('新增', 'Added')} ${fmt(r.count)}`;
        const bar = (y, h, col) => `<rect x="${x - bw / 2}" width="${bw}" y="${y}" height="${h}" fill="${col}"/>`;
        body += `<g class="tl-bar" ${tip(info)}>${bar(y, h, blue)}${monthly ? bar(bottom - (h * share(r.has_npm, r.total)) / 100, (h * share(r.has_npm, r.total)) / 100, teal) : ''}
          <rect x="${x - step / 2}" width="${step}" y="${top}" height="${bottom - top}" fill="transparent"/></g>`;
        if (monthly) {
          body +=
            text(x, y - 18, fmt(r.total), 'middle', 'direct') +
            text(x, y - 5, shareText) +
            text(x, bottom + 19, W < 520 ? r.month.slice(5) : r.month);
        } else {
          const last = rows.length - 1;
          if (i === last || i === 0 || i % (W < 600 ? 15 : 10) === 0)
            body += text(x, bottom + 19, r.date.slice(5));
          if (r === peak) body += text(x, y - 9, fmt(r.count), 'middle', 'direct');
        }
      });
    } else {
      const field = market ? 'market_index_count' : 'github_topic_raw';
      const pts = timeline.points.filter((p) => Number.isFinite(p[field]));
      if (!pts.length) {
        $('timeline-chart').textContent = tr('暂无观测', 'No observations');
        return;
      }
      const first = pts[0],
        last = pts.at(-1),
        start = day(first.date),
        end = day(last.date);
      const val = (p) => p[field],
        values = pts.map(val),
        unit = market ? 100 : 500;
      const lo = Math.max(0, Math.floor(Math.min(...values) / unit - 2) * unit);
      const hi = lo + Math.ceil((Math.max(...values) - lo + unit) / (4 * unit)) * 4 * unit;
      const x = (d) => left + (span * (d - start)) / Math.max(1, end - start);
      const y = (p) => bottom - ((bottom - top) * (val(p) - lo)) / (hi - lo);
      const col = market ? blue : teal;
      const delta = pct(share(val(last) - val(first), val(first)));
      const change = `${first.date.slice(5)} → ${last.date.slice(5)} · ${fmt(val(first))} → ${fmt(val(last))} (${delta})`;
      deck =
        change +
        tr(
          '。斜纹区间缺测，虚线仅连接两端。',
          ' · Hatched gaps have no observations. Dashed bridges connect endpoints only.',
        );
      body =
        `<defs><pattern id="gapHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="${muted}" stroke-opacity=".19" stroke-width="2"/></pattern></defs>` +
        grid(lo, hi);
      let segments = '';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          x1 = x(day(a.date)),
          x2 = x(day(b.date)),
          diffDays = day(b.date) - day(a.date);
        if (diffDays === 1) {
          segments += line(x1, y(a), x2, y(b), col, 2.5);
        } else {
          body += `<rect x="${x1}" y="${top}" width="${x2 - x1}" height="${bottom - top}" fill="url(#gapHatch)"/>`;
          if (x2 - x1 > 92)
            body += text(
              (x1 + x2) / 2,
              y(a) > bottom - 50 ? top + 18 : bottom - 10,
              tr(`缺测 ${diffDays - 1} 天`, `Data gap · ${diffDays - 1}d`),
              'middle',
              '',
            );
          segments += line(x1, y(a), x2, y(b), muted, 1.6, '5 5');
        }
      }
      body += segments;
      pts.forEach((p) => {
        const cx = x(day(p.date)),
          cy = y(p),
          proxy = p.is_npm_proxy && market;
        const info = [
          p.date + ' · ' + modes[state.tl] + ' ' + fmt(val(p)),
          proxy ? tr('npm 替代基线', 'npm proxy baseline') : '',
          p.community_total ? tr('社区收录 ', 'Indexed ') + fmt(p.community_total) : '',
          p.host_stars ? tr('宿主星标 ', 'Host stars ') + fmt(p.host_stars) : '',
          p.host_release_tag,
        ]
          .filter(Boolean)
          .join('\n');
        body += `<circle class="tl-pt" ${tip(info)} cx="${cx}" cy="${cy}" r="${p === last ? 5 : W < 560 ? 2.5 : 3.5}" stroke="${col}" stroke-width="1.7" fill="${proxy ? sheet : col}"/>`;
        if (p === first || p === last)
          body += text(cx, cy - (p === first ? 18 : 12), fmt(val(p)), p === first ? 'start' : 'end', 'direct');
      });
      const step = 7 * Math.max(1, Math.ceil(((end - start) * 52) / span / 7));
      for (let d = start; d < end; d += step)
        if (x(end) - x(d) > 44) body += text(x(d), bottom + 18, dateLabel(d));
      body += text(right, bottom + 18, dateLabel(end));

      // Separate release and feed marks even when both occur on one date.
      const events = Object.entries(timeline.events_by_date)
        .filter(([d]) => day(d) >= start && day(d) <= end)
        .sort(([a], [b]) => a.localeCompare(b));
      const release = events.filter(([, e]) => e.releases.length).at(-1);
      const trackY = bottom + 39,
        lanes = Math.ceil((12 * (end - start)) / span);
      height = trackY + 25 + lanes * 13;
      body += line(left, trackY, right, trackY);
      if (release) {
        const [date, event] = release,
          cx = x(day(date));
        const labelX = Math.min(cx, right - 58);
        body +=
          line(labelX, 16, cx, top, muted) +
          text(labelX, 12, `${date.slice(5)} · ${event.releases[0].tag}`, labelX > W / 2 ? 'end' : 'start', '');
      }
      for (const [date, event] of events) {
        const cx = x(day(date)),
          active = state.date === date;
        const info = [
          date,
          ...event.releases.map((r) => r.tag),
          event.feed_count ? tr(`${event.feed_count} 条社区动态`, `${event.feed_count} community events`) : '',
        ]
          .filter(Boolean)
          .join('\n');
        const pin = (cy, shape, color) =>
          `<g class="ev-pin" role="button" aria-expanded="${active}" ${tip(info)} data-date="${esc(date)}" transform="translate(${cx} ${cy})" fill="${active ? ink : color}"><rect x="-6" y="-6" width="12" height="12" fill="transparent"/>${shape}</g>`;
        if (event.releases.length) body += pin(trackY, '<path d="M0 -5L5 0 0 5 -5 0Z"/>', amber);
        if (event.feed_count)
          body += pin(trackY + 15 + ((day(date) - start) % lanes) * 13, '<circle r="3.5"/>', teal);
      }
      keys = [
        key(tr('连续日实测', 'Consecutive days'), col),
        key(tr('采集空窗', 'Data Gap'), muted, 'dashed'),
        market && first.is_npm_proxy ? key(tr('10-22 npm 替代基线', '10-22 npm proxy'), col, 'ring') : '',
        key(tr('宿主发布', 'Release'), amber, 'diamond'),
        key(tr('社区动态', 'Community event'), teal, 'dot'),
        tr('点选标记查看当日详情', 'Select a marker for details'),
      ];
    }
    $('timeline').querySelector('.deck').textContent = deck;
    $('timeline-chart').innerHTML = svg(W, height, body, modes[state.tl]);
    $('timeline-legend').innerHTML = legend(...keys);
    const ev = timeline.events_by_date[state.date],
      drawer = $('event-drawer');
    if (ev) {
      drawer.hidden = false;
      drawer.innerHTML = `<div class="between"><b>${esc(state.date)} · ${tr('当日记录', 'Daily record')}</b><button id="btn-close-ev">${tr('收起', 'Close')}</button></div>
        ${ev.releases.map((r) => link(r.url, r.tag)).join(' ')}
        ${ev.feed_items.map((i) => `<div class="entry">${link(i.url, i.title)}<p>${esc(i.why)}</p><small>${esc(i.tags.join(' · '))}</small></div>`).join('')}`;
    }
  }

  // Table column tuple: data key, heading, optional renderer, optional text alignment.
  function table(id, source, columns) {
    const [field, dir] = sort[id];
    const rows = [...source].sort((a, b) => {
      const x = a[field],
        y = b[field];
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      return dir * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y)));
    });
    const headers = columns
      .map(([k, label, , left]) => {
        const selected = field === k;
        const aria = selected ? ` aria-sort="${dir === 1 ? 'ascending' : 'descending'}"` : '';
        return `<th scope="col" class="${left ? '' : 'r'}"${aria}>${k ? `<button data-sk="${k}" data-table="${id}">${esc(label)}${selected ? (dir === 1 ? ' ↑' : ' ↓') : ''}</button>` : esc(label)}</th>`;
      })
      .join('');
    const body = rows
      .map(
        (r) =>
          '<tr>' +
          columns
            .map(([k, , render, left]) => `<td class="${left ? '' : 'r'}">${render ? render(r) : fmt(r[k])}</td>`)
            .join('') +
          '</tr>',
      )
      .join('');
    return `<table><thead><tr>${headers}</tr></thead><tbody>${body || `<tr><td colspan="${columns.length}">${tr('没有匹配的记录', 'No matching entries')}</td></tr>`}</tbody></table>`;
  }
  const measure = (value, max, col, label = fmt(value)) =>
    value == null ? '—' : `<span class="measure">${label}${track(share(value, max), col)}</span>`;
  const supplyName = () => tr('供给占比', 'Supply %');
  const mirrorLabel = () => tr('镜像下载', 'Mirror DL');
  const entriesLabel = () => tr('条目', 'Entries');
  const topLabel = () => tr('代表插件', 'Top plugin');
  function supply() {
    const mirror = state.bub === 'mirror',
      plot = state.view === 'plot';
    const remote = categories.find((c) => c.category === 'remote');
    const rawRatio = ratio(remote?.ratio_raw),
      mirrorRatio = ratio(remote?.ratio_mirror);
    const deck = tr(
      `remote 的下载份额是供给份额的 ${rawRatio}，只看镜像时为 ${mirrorRatio}。`,
      `For remote, download share is ${rawRatio} its supply share overall and ${mirrorRatio} on npmmirror.`,
    );
    $('supply').innerHTML =
      head(tr('类目供需', 'Supply and demand'), deck) +
      `<div class="between">
      ${seg('view', { plot: tr('象限图', 'Quadrant Plot'), ledger: tr(`${categories.length} 类明细`, `${categories.length}-Category Ledger`) })}
      ${seg('bub', { mirror: tr('npmmirror 净量', 'npmmirror Net'), raw: tr('原始总量', 'Raw Total') })}</div>`;
    if (!plot) {
      const max = Math.max(...categories.flatMap((c) => [c.ratio_mirror, c.ratio_raw]));
      const ratioCol = (k, label, col) => [
        k,
        label,
        (r) => measure(r[k], max, col, `<span class="tag">${ratio(r[k])}</span>`),
      ];
      const pairs = [
        ratioCol('ratio_mirror', tr('镜像比', 'Mirror ratio'), teal),
        ratioCol('ratio_raw', tr('原始比', 'Raw ratio'), blue),
      ];
      const cols = [
        ['category', tr('类目', 'Category'), (r) => `<code>${esc(r.category)}</code>`, true],
        ['count', tr('数量', 'Count')],
        ['supply_pct', supplyName(), (r) => pct(r.supply_pct, 2)],
        ...(mirror
          ? [['mirror_sum', mirrorLabel()], ...pairs]
          : [['downloads_sum', tr('总下载', 'Raw DL')], ...pairs.reverse(), ['mirror_sum', mirrorLabel()]]),
        ['median_mirror', tr('镜像中位', 'Median mirror')],
        ['top_plugin', topLabel(), (r) => `<code>${link(r.top_plugin_url, r.top_plugin)}</code>`, true],
        ...(mirror ? [['downloads_sum', tr('总下载', 'Raw DL')]] : []),
        ['npm_count', 'npm'],
      ];
      $('supply').insertAdjacentHTML(
        'beforeend',
        `<div class="table-wrap compact">${table('supply', categories, cols)}</div>`,
      );
      return;
    }
    $('supply').insertAdjacentHTML('beforeend', chartBox('bubble-chart'));
    const W = width('bubble-chart', 750),
      H = W < 480 ? 375 : 405,
      L = 41,
      R = W - 19,
      T = 25,
      B = H - 36;
    const yKey = mirror ? 'mirror_share_pct' : 'downloads_share_pct';
    const maxY = 4 * Math.ceil((Math.max(...categories.map((c) => c[yKey])) * 1.08) / 4);
    const maxX = 4 * Math.ceil((Math.max(...categories.map((c) => c.supply_pct)) * 1.06) / 4);
    const x = (v) => L + ((R - L) * v) / maxX,
      y = (v) => B - ((B - T) * v) / maxY;
    const parity = Math.min(maxX, maxY);
    let body = ticks(
      4,
      (t) =>
        line(L, y(maxY * t), R, y(maxY * t)) +
        text(L - 6, y(maxY * t) + 4, maxY * t + '%', 'end') +
        line(x(maxX * t), T, x(maxX * t), B) +
        text(x(maxX * t), B + 15, maxX * t + '%'),
    );
    body +=
      line(L, B, x(parity), y(parity), muted, 1.2, '4 4') +
      text(L, 14, tr('下载占比', 'Download share'), 'start', '') +
      text(R, H - 3, supplyName(), 'end', '');
    const maxN = Math.max(...categories.map((c) => c.npm_count));
    const dots = categories
      .map((c) => ({
        c,
        x: x(c.supply_pct),
        y: y(c[yKey]),
        r: 2 + Math.sqrt(c.npm_count / maxN) * Math.min(17, W / 40),
      }))
      .sort((a, b) => b.r - a.r);
    // Keep analytical coordinates fixed. Search for the nearest clear label rectangle.
    const labels = [];
    for (const name of [
      'market',
      'remote',
      'session',
      'ui',
      'tools',
      'browser',
      'fun',
      'memory',
      'model',
      'workflow',
    ]) {
      const p = dots.find((d) => d.c.category === name);
      if (!p) continue;
      const w = name.length * 4 + 4,
        h = 10;
      let best;
      for (let cy = T + h; cy < B - h; cy += 4) {
        for (let cx = L + w; cx < R - w; cx += 4) {
          const dx = cx - p.x,
            dy = cy - p.y;
          const cost = dx * dx + dy * dy + (dy > 0 ? 40 : 0);
          if (best && cost >= best.cost) continue;
          if (labels.some((l) => Math.abs(cx - l.cx) < w + l.w && Math.abs(cy - l.cy) < 2 * h)) continue;
          if (
            dots.some(
              (d) =>
                Math.hypot(Math.max(0, Math.abs(cx - d.x) - w), Math.max(0, Math.abs(cy - d.y) - h)) < d.r + 1,
            )
          )
            continue;
          best = { cx, cy, w, cost, p, name };
        }
      }
      if (best) labels.push(best);
    }
    for (const { cx, cy, p } of labels) body += line(p.x, p.y, cx, cy, muted, 0.85);
    for (const { c, x, y, r } of dots) {
      const v = mirror ? c.ratio_mirror : c.ratio_raw;
      const info = [
        c.category,
        `${entriesLabel()} ${fmt(c.count)} · ${supplyName()} ${pct(c.supply_pct, 2)} · npm ${fmt(c.npm_count)}`,
        `${mirrorLabel()} ${fmt(c.mirror_sum)} · ${pct(c.mirror_share_pct, 2)} · ${ratio(c.ratio_mirror)}`,
        `${tr('总下载', 'Raw DL')} ${fmt(c.downloads_sum)} · ${pct(c.downloads_share_pct, 2)} · ${ratio(c.ratio_raw)}`,
        `${tr('镜像中位数', 'Median mirror')} ${fmt(c.median_mirror)}`,
      ].join('\n');
      body += `<circle class="bub-pt" data-cat="${esc(c.category)}" ${tip(info)} cx="${x}" cy="${y}" r="${r}" fill="${v > 1.3 ? teal : v < 0.7 ? amber : blue}" fill-opacity=".8" stroke="${sheet}" stroke-width="1"/>`;
    }
    for (const l of labels) body += text(l.cx, l.cy + 4, l.name, 'middle', 'direct');
    $('bubble-chart').innerHTML =
      svg(W, H, body, tr('类目供需', 'Supply and demand')) +
      legend(
        key('> 1.3×', teal, 'dot'),
        key('0.7–1.3×', blue, 'dot'),
        key('< 0.7×', amber, 'dot'),
        key(tr('供需平衡 1×', 'Parity 1×'), muted, 'dashed'),
        tr('气泡大小表示 npm 包数', 'Size represents npm packages'),
      );
  }
  function scenarios() {
    const rows = [...DATA.scenarios].sort((a, b) => b.count - a.count);
    const infra = rows.find((r) => r.id === 'dev_infra'),
      v = pct(infra?.supply_pct);
    $('scenarios').innerHTML =
      head(
        tr(`${rows.length} 大使用场景`, `${rows.length} user scenarios`),
        tr(
          `开发与宿主工具占 ${v}。展开查看代表插件，右侧为镜像下载占比与供给占比之比。`,
          `Developer infrastructure accounts for ${v}. Expand for plugins. Ratios compare mirror share with supply share.`,
        ),
      ) +
      rows
        .map(
          (
            r,
          ) => `<details><summary class="sc-btn" data-sc="${esc(r.id)}"><b>${esc(tr(r.label_zh, r.label_en))}<small>${fmt(r.count)} · ${pct(r.supply_pct, 2)}</small></b>
        ${track(r.supply_pct, r === infra ? blue : teal)}<span class="tag num ${r.ratio_mirror > 1 ? 'teal' : ''}">${ratio(r.ratio_mirror)}</span></summary>
        <div class="samples">${r.top_plugins.map((p) => `<div class="entry between">${link(p.url, p.npm || p.name)}<small>${starLabel()} ${fmt(p.stars)} · ${mirrorLabel()} ${fmt(p.downloads_mirror)}</small></div>`).join('')}</div></details>`,
        )
        .join('');
  }

  function concentration() {
    const mode = state.lor;
    const [now, base, col] = {
      stars: [DATA.stars.unique_repos, DATA.stars.oct22_unique_repos, blue],
      mirror: [downloads.npmmirror, null, teal],
      raw: [downloads.raw_total, downloads.oct22_raw, blue],
    }[mode];
    const top = pct(now.pareto.top_1pct.pct);
    const unit = mode === 'stars' ? tr('仓库', 'repos') : tr('包', 'packages');
    const title = tr('集中度与洛伦兹曲线', 'Concentration and Lorenz curve');
    $('lorenz').innerHTML =
      head(
        title,
        tr(
          `头部 1% 的${unit}集中了 ${top} 的${mode === 'stars' ? '星标' : '下载量'}。`,
          `The top 1% of ${unit} account for ${top} of ${mode === 'stars' ? 'stars' : 'downloads'}.`,
        ),
        seg('lor', {
          stars: tr('仓库去重星标', 'Unique repo stars'),
          mirror: 'npmmirror',
          raw: tr('原始总量', 'Raw total'),
        }),
      ) + chartBox('lorenz-chart');
    const W = width('lorenz-chart', 660),
      x = (v) => 43 + ((W - 64) * v) / 100,
      y = (v) => 231 - 2.12 * v;
    const path = (series) => series.lorenz.map(([a, b], i) => (i ? 'L' : 'M') + x(a) + ',' + y(b)).join(' ');
    let body = ticks(
      4,
      (t) =>
        line(x(0), y(t * 100), x(100), y(t * 100)) +
        text(37, y(t * 100) + 4, t * 100 + '%', 'end') +
        text(x(t * 100), 249, t * 100 + '%'),
    );
    body +=
      `<path d="${path(now)}Z" fill="${col}" fill-opacity="0.08"/>` +
      line(x(0), y(0), x(100), y(100), muted, 1, '2 4');
    if (base)
      body += `<path d="${path(base)}" stroke="${muted}" stroke-width="2" stroke-dasharray="5 4" fill="none"/>`;
    body += `<path d="${path(now)}" stroke="${col}" stroke-width="2.5" fill="none"/>
      <text x="54" y="49" style="font-size:23px;font-weight:600;fill:${ink}">Gini ${now.gini.toFixed(3)}</text>`;
    if (base) body += text(54, 68, '10-22 · ' + base.gini.toFixed(3), 'start');
    $('lorenz-chart').innerHTML =
      svg(W, 258, body, title) +
      legend(
        key(meta.snapshot_date, col),
        base ? key('2026-10-22', muted, 'dashed') : tr('10-22 无镜像基线', 'No 10-22 mirror baseline'),
        tr(`横轴为${unit}累计占比，纵轴为累计份额`, `Cumulative share by ${unit}, lowest first`),
      ) +
      metrics(
        ['top_1pct', 'top_5pct', 'top_10pct', 'bottom_50pct'].map((k, i) => [
          [tr('前 1%', 'Top 1%'), tr('前 5%', 'Top 5%'), tr('前 10%', 'Top 10%'), tr('后 50%', 'Bottom 50%')][i],
          pct(now.pareto[k].pct),
          base ? '10-22 · ' + pct(base.pareto[k].pct) : fmt(now.pareto[k].count) + ' ' + unit,
        ]),
      );
  }
  function authorPanel() {
    const c = creators.cohort_retention,
      dates = `${c.baseline_date.slice(5)} → ${c.current_date.slice(5)}`;
    const n = fmt(c.oct22_owners_total),
      active = fmt(c.active_retained_owners);
    const prolific = state.creator === 'prolific';
    const deck = prolific
      ? tr('同仓多条目以底色标出，星标按仓库去重。', 'Shading marks shared repos. Stars count each repo once.')
      : `${dates} · ${tr(`${n} 位原作者中 ${active} 位新增或升级了插件`, `Of ${n} original owners, ${active} added or updated plugins`)} (${pct(c.active_retained_pct)})`;
    $('creators').innerHTML = head(
      tr('创作者结构', 'Creator activity'),
      deck,
      seg('creator', {
        tiers: tr('作者分层与 10-22 留存', 'Tiers & 10-22 Cohort'),
        prolific: tr('高产作者前 15', 'Top 15 Prolific'),
      }),
    );
    if (prolific) {
      const cols = [
        ['owner', tr('作者', 'Owner'), (r) => esc(r.owner), true],
        ['count', entriesLabel()],
        [
          'unique_repos',
          tr('独立仓库', 'Unique repos'),
          (r) =>
            r.unique_repos < r.count
              ? `<span class="tag teal">${fmt(r.unique_repos)}</span>`
              : fmt(r.unique_repos),
        ],
        ['npm_count', 'npm'],
        ['stars_sum', tr('去重星标', 'Deduped stars')],
        ['mirror_sum', mirrorLabel()],
        ['top_plugin', topLabel(), (r) => `<code>${esc(r.top_plugin || '—')}</code>`, true],
      ];
      $('creators').insertAdjacentHTML(
        'beforeend',
        `<div class="table-wrap compact">${table('creators', creators.top_prolific, cols)}</div>`,
      );
      return;
    }
    const tiers = creators.tiers
      .map((t) => {
        const old = creators.oct22_tiers.find((r) => r.tier === t.tier);
        const label = t.tier.split('_')[0];
        return `<div><b>${esc(label)} ${tr('款插件', label === '1' ? 'plugin' : 'plugins')}</b><small>${fmt(t.authors)}</small></div>
        <div>${track(t.authors_pct, blue)}${track(old?.authors_pct ?? 0, muted)}</div>
        <div class="r">${pct(t.authors_pct)}<small>${pct(old?.authors_pct)}</small></div>`;
      })
      .join('');
    $('creators').insertAdjacentHTML(
      'beforeend',
      `<div class="tier-compare">${tiers}</div>` +
        legend(
          key(`${c.current_date} · ${fmt(creators.unique_owners)}`, blue),
          key(`${c.baseline_date} · ${fmt(creators.oct22_unique_owners)}`, muted),
        ) +
        metrics(
          [
            [tr('基期作者', 'Baseline owners'), n, c.baseline_date],
            [tr('仍在目录', 'Still indexed'), pct(c.still_present_pct), fmt(c.still_present_owners)],
            [
              tr('活跃留存', 'Active retention'),
              pct(c.active_retained_pct),
              `${tr('新增', 'New')} ${fmt(c.shipped_new_plugin_owners)} · ${tr('升级', 'Updated')} ${fmt(c.bumped_version_owners)}`,
            ],
            [
              tr('原插件留存', 'Plugin survival'),
              pct(c.plugin_survival_pct),
              `${fmt(c.oct22_plugins_survived)} / ${fmt(c.oct22_plugins_total)}`,
            ],
          ],
          true,
        ),
    );
  }

  const radarLists = {
    gems: [radar.underwater_gems, 'downloads_mirror'],
    mirror: [radar.top_by_mirror, 'downloads_mirror'],
    stars: [radar.top_standalone_by_stars, 'stars'],
    raw: [radar.top_by_raw, 'downloads'],
    skew: [radar.channel_skew_watch, 'downloads'],
    collisions: [radar.short_name_collisions, 'combined_mirror'],
  };
  function radarPanel() {
    const dd = DATA.daily_diff;
    const badge = dd.has_prev_day
      ? `${tr('较', 'vs')} ${dd.prev_date} · +${fmt(dd.added_count)} / −${fmt(dd.removed_count)}`
      : tr('首日基线', 'First snapshot');
    const tabs = {
      gems: tr('高镜像低星标', 'High-Mirror Gems'),
      mirror: tr('镜像下载榜', 'Top npmmirror'),
      stars: tr('独立仓星标榜', 'Top Standalone Stars'),
      raw: tr('总下载榜', 'Top Raw Total'),
      skew: tr('渠道占比观察', 'Channel-Skew Watch'),
      collisions: tr('同短名包', 'Short-Name Collisions'),
    };
    const notes = {
      gems: tr(
        '星标低于 100，镜像下载至少 1,500 次，镜像占比至少 15%。',
        'Under 100 stars, at least 1,500 mirror downloads and at least 15% mirror share.',
      ),
      mirror: tr('按近 30 天 npmmirror 下载量排名。', 'Ranked by npmmirror downloads over 30 days.'),
      stars: tr(
        '独立仓按星标排名，未发 npm 的条目不计下载量。',
        'Ranked by repository stars, excluding monorepos. GH-only entries have no npm counts.',
      ),
      raw: tr(
        '近 30 天各渠道下载总量，包含自动化拉取。',
        'Total downloads across channels over 30 days, including automated pulls.',
      ),
      skew: tr(
        '星标低于 100，总下载至少 30,000 次，镜像占比低于 4%。渠道分布可能受地域和自动化拉取影响。',
        'Under 100 stars, at least 30,000 downloads and under 4% mirror share. Geography and automated pulls can affect the mix.',
      ),
      collisions: tr(
        `共 ${fmt(radar.short_name_collisions_total)} 组包去除作用域后同名，展示镜像下载靠前的 ${radar.short_name_collisions.length} 组。安装前请核对完整包名和作者。`,
        `${fmt(radar.short_name_collisions_total)} groups share names across scopes. Showing ${radar.short_name_collisions.length} by mirror volume. Check full names and owners before installing.`,
      ),
    };
    const coll = state.tab === 'collisions';
    const placeholder = coll
      ? tr('搜索短名、完整包名或作者', 'Search short name, package or owner')
      : tr('搜索插件、作者或描述', 'Search plugins, owners or descriptions');
    const all = tr('全部类目', 'All categories');
    $('radar').innerHTML =
      head(tr('生态雷达', 'Ecosystem radar'), notes[state.tab], `<span class="tag">${esc(badge)}</span>`) +
      seg('tab', tabs, 'rad-tab-seg') +
      `<div class="filters row">
      <label class="search">${icon('search')}<input type="search" id="rad-search" placeholder="${placeholder}" aria-label="${placeholder}"></label>
      <select id="rad-cat" aria-label="${all}" ${coll ? 'hidden' : ''}><option value="all">${all}</option>
      ${categories
        .map((c) => c.category)
        .sort()
        .map((c) => `<option value="${esc(c)}">${esc(c)}</option>`)
        .join('')}</select>
      <small id="result-count" aria-live="polite"></small></div><div class="table-wrap" id="radar-table-wrap"></div>`;
    $('rad-search').value = state.query;
    $('rad-cat').value = state.category;
    $('rad-search').oninput = (e) => {
      state.query = e.target.value;
      radarTable();
    };
    $('rad-cat').onchange = (e) => {
      state.category = e.target.value;
      radarTable();
    };
    radarTable();
  }
  function radarTable() {
    const [source, primary] = radarLists[state.tab],
      coll = state.tab === 'collisions';
    const q = state.query.trim().toLowerCase();
    const rows = source
      .filter((r) => {
        if (!coll && state.category !== 'all' && r.category !== state.category) return false;
        const fields = coll
          ? [r.short_name, ...r.packages.flatMap((p) => [p.pkg, p.owner])]
          : [r.name, r.npm, r.owner, r.desc_zh, r.desc_en];
        return fields.some((s) => s?.toLowerCase().includes(q));
      })
      .map((r) => (coll ? r : { ...r, plugin: r.npm || r.name }));
    const max = Math.max(1, ...rows.map((r) => r[primary] ?? 0));
    const numeric = (k, label, col) => [k, label, (r) => (k === primary ? measure(r[k], max, col) : fmt(r[k]))];
    const raw = tr('总下载 (30 天)', 'Total (30d)');
    const cols = coll
      ? [
          ['short_name', tr('短名', 'Short name'), (r) => `<code>${esc(r.short_name)}</code>`, true],
          ['package_count', tr('包数', 'Count')],
          [
            null,
            tr('完整包名与作者', 'Packages and owners'),
            (r) =>
              r.packages
                .map(
                  (p) =>
                    `<div class="pkg"><code>${link(p.url, p.pkg)}</code> · ${esc(p.owner)} · ${mirrorLabel()} ${fmt(p.downloads_mirror)}</div>`,
                )
                .join(''),
            true,
          ],
          numeric('combined_mirror', 'npmmirror', teal),
          ['combined_downloads', raw],
        ]
      : [
          [
            'plugin',
            tr('插件与说明', 'Plugin and description'),
            (r) => `<div class="pkg"><code>${link(r.url, r.plugin)}</code>
        ${r.npm == null ? `<span class="tag">${ghOnly()}</span>` : ''} · ${esc(r.owner)}
        <small>${esc(tr(r.desc_zh, r.desc_en))}</small></div>`,
            true,
          ],
          ['category', tr('类目', 'Category'), (r) => `<span class="tag">${esc(r.category)}</span>`, true],
          numeric('stars', starLabel(), blue),
          numeric('downloads_mirror', 'npmmirror', teal),
          numeric('downloads', raw, blue),
          [
            'mirror_ratio',
            tr('镜像占比', 'Mirror %'),
            (r) => (r.mirror_ratio == null ? '—' : pct(100 * r.mirror_ratio)),
          ],
          ['added', tr('收录日', 'Added'), (r) => esc(r.added || '—')],
        ];
    $('result-count').textContent = `${fmt(rows.length)} / ${fmt(source.length)}`;
    $('radar-table-wrap').innerHTML = table('radar', rows, cols);
    $('radar-table-wrap').scrollTop = 0;
  }

  function compat() {
    const c = compatibility,
      all = c.rc_wave_liveness_all,
      top = c.rc_wave_liveness_top200_mirror;
    const n = fmt(c.top_200_mirror.total),
      total = fmt(c.all_installable.total);
    const topLabel = tr(`镜像前 ${n}`, `Top ${n}`),
      allLabel = tr('全量', 'All');
    const buckets = [
      ['explicit_03x', green, tr('明确支持 0.3.x', 'Explicit 0.3.x')],
      ['open_legacy', blue, tr('开放旧区间', 'Open legacy')],
      ['capped_below_03', amber, tr('上限 <0.3.0', 'Cap <0.3.0')],
      ['undeclared', muted, tr('未声明', 'Undeclared')],
      ['other_or_unparsed', ink, tr('其他或未解析', 'Other or unparsed')],
    ];
    const bar = (
      label,
      obj,
    ) => `<div class="compat"><div class="between"><b>${label}</b><span class="teal">${tr('明确支持', 'Explicit')} ${pct(obj.pcts.explicit_03x)}</span></div>
      <div class="track">${buckets.map(([k, col, name]) => fill(share(obj[k], obj.total), col, `${name} · ${fmt(obj[k])} (${pct(obj.pcts[k], 2)})`)).join('')}</div></div>`;
    const fr = c.freshness,
      fresh = [
        ['≤24h', fr.h24],
        ['2–7d', fr.d7],
        ['8–30d', fr.d30],
        ['31–60d', fr.d60],
        ['>60d', fr.over60],
      ];
    if (fr.unknown) fresh.push([tr('未知', 'Unknown'), fr.unknown]);
    const max = Math.max(...fresh.map((a) => a[1]), 1);
    const liveness = all && top;
    const deck = liveness
      ? tr(
          `RC.1 发布后 7 天内，镜像前 ${n} 的发版比例为 ${pct(top.published_within_7d_pct)}，全量为 ${pct(all.published_within_7d_pct)}。`,
          `Within 7 days of RC.1, ${pct(top.published_within_7d_pct)} of the top ${n} by mirror volume published a version, versus ${pct(all.published_within_7d_pct)} overall.`,
        )
      : tr('按 engines.dsh 声明统计', 'Based on engines.dsh declarations');
    $('compat').innerHTML =
      head(tr('0.3.x 兼容性压力测试', '0.3.x compatibility stress test'), deck) +
      bar(`${allLabel} ${total}`, c.all_installable) +
      bar(tr(`镜像核心前 ${n}`, `Top ${n} Mirror Core`), c.top_200_mirror) +
      legend(...buckets.map(([, col, label]) => key(label, col))) +
      (liveness
        ? metrics(
            ['48h', '7d'].map((period) => [
              `${topLabel} · RC.1 + ${period}`,
              pct(top[`published_within_${period}_pct`]),
              `${allLabel} ${pct(all[`published_within_${period}_pct`])}`,
            ]),
            true,
          )
        : '') +
      `<h3>${tr('距最近发版', 'Time since publication')} · <code>publishTimestamp</code></h3>
      <div class="fresh">${fresh.map(([label, count]) => `<div>${fmt(count)}<i style="height:${(50 * count) / max}px"></i>${esc(label)}</div>`).join('')}</div>
      <h3>${tr('常见版本声明', 'Leading declarations')} · <code>engines.dsh</code></h3>
      <div class="row">${c.top_engine_declarations
        .slice(0, 6)
        .map(([s, n]) => `<span class="tag"><code>${esc(s)}</code> · ${fmt(n)}</span>`)
        .join('')}</div>`;
  }
  function security() {
    const s = DATA.security,
      caps = DATA.capabilities_spectrum,
      declared = state.security === 'caps';
    const count = fmt(caps.entries_with_capabilities),
      total = fmt(f.community_total);
    const deck = declared
      ? tr(
          `${total} 条记录中有 ${count} 条声明了能力（${pct(caps.scanned_pct)}），同一条可声明多项。`,
          `${count} of ${total} entries declare capabilities (${pct(caps.scanned_pct)}). Entries can declare several.`,
        )
      : tr(
          '静态扫描结果供复核，同一条目可能命中多组。每组最多展示 20 条。',
          'Static matches for review. Groups may overlap. Up to 20 examples per group.',
        );
    const heading = head(
      tr('能力声明与静态检查', 'Capabilities and static checks'),
      deck,
      seg('security', {
        flags: tr('静态红线标记', 'Static Red-Line Flags'),
        caps: tr('声明能力', 'Declared Capabilities'),
      }),
    );
    if (declared) {
      $('security').innerHTML =
        heading +
        `<div class="spectrum"><b>${tr('能力', 'Capability')}</b><span></span><b class="r">${tr('条目', 'Count')}</b>
        <b class="r">${tr('占扫描', 'Scanned %')}</b><b class="r">${tr('占全量', 'All %')}</b></div>` +
        caps.items
          .slice(0, 12)
          .map(
            (r) => `<div class="spectrum"><code>${esc(r.capability)}</code>${track(r.pct_of_scanned, teal)}
          <span class="r">${fmt(r.count)}</span><b class="r">${pct(r.pct_of_scanned, 2)}</b><span class="r">${pct(r.pct_of_total, 2)}</span></div>`,
          )
          .join('');
      return;
    }
    const raw = fmt(s.raw_flagged_entries),
      ex = fmt(s.excluded_schema_only_entries),
      hits = fmt(s.excluded_schema_flag_instances),
      net = fmt(s.denoised_flagged_entries);
    const groups = {
      postinstall: tr('安装脚本', 'Install script') + ' (postinstall)',
      cloud_metadata_ssrf: tr('云元数据地址', 'Cloud metadata IP') + ' · 169.254.169.254',
      cred_plus_network: tr('凭据读取与联网', 'Credential access and networking'),
      literal_ip_or_plaintext: tr('其他 IP 直连或明文 HTTP', 'Other literal IPs or plaintext HTTP'),
    };
    const flag = (v) =>
      tr(
        v
          .replace('runs code at install time', '安装时执行代码')
          .replace('reads credentials/secrets AND has network access', '可读取凭据或密钥并可联网')
          .replace('uses plaintext http:// to ', '明文 HTTP 目标 ')
          .replace('uses literal IP ', '直连 IP ')
          .replace(' for network access', ''),
        v,
      );
    $('security').innerHTML =
      heading +
      `<div class="banner">${tr(
        `原始标记 ${raw} 条，过滤 ${hits} 次 XML Schema 或文档地址误报，排除仅因此命中的 ${ex} 条，剩余 ${net} 条。`,
        `Of ${raw} flagged entries, ${ex} matched only XML Schema or documentation URLs. Filtering ${hits} such hits leaves ${net} entries.`,
      )}</div>` +
      Object.entries(groups)
        .map(
          (
            [k, label],
            i,
          ) => `<details class="sec-box" ${i === 0 ? 'open' : ''}><summary><b>${label}</b><span class="tag">${fmt(s.groups[k])}</span></summary>
        <div class="samples">${s.details[k]
          .map(
            (p) => `<div class="entry"><div class="between">${link(p.url, p.npm || p.name)}
          <small>${starLabel()} ${fmt(p.stars)} · ${mirrorLabel()} ${fmt(p.downloads_mirror)}</small></div>
          <p>${esc(p.flags.map(flag).join(' · '))}</p></div>`,
          )
          .join('')}</div></details>`,
        )
        .join('');
  }
  function footer() {
    const win = meta.downloads_window;
    $('site-footer').innerHTML = `<p>${tr(
      '公开口径 · 默认按 GitHub 仓库去重星标。滚动下载含自动化请求，无法据此推算独立用户数。兼容性依据版本声明，未做逐包运行测试。',
      'Open methodology · Stars default to unique GitHub repositories. Rolling downloads include automated requests and cannot identify unique users. Compatibility reflects declared ranges only.',
    )}</p>
      <div class="row">${esc(win.start)} – ${esc(win.end)} · ${tr('MIT 许可', 'MIT License')} · ${link('https://github.com/oxmumu3/dsh-ecosystem-observatory', 'GitHub')} · ${tr('数据来源', 'Sources')}
      ${meta.data_sources.map((s) => link(s.url, s.label)).join('')}</div>`;
  }

  function renderAll() {
    header();
    stars();
    historyChart();
    supply();
    scenarios();
    concentration();
    authorPanel();
    radarPanel();
    compat();
    security();
    footer();
  }
  const actions = {
    lang: renderAll,
    sm: stars,
    tl: historyChart,
    bub: supply,
    view: supply,
    lor: concentration,
    creator: authorPanel,
    tab: radarPanel,
    security,
  };
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button,.ev-pin');
    if (!button) return;
    const d = button.dataset;
    if (button.id === 'btn-theme') {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      header();
      return;
    }
    if (d.date || button.id === 'btn-close-ev') {
      state.date = d.date && d.date !== state.date ? d.date : null;
      historyChart();
      return;
    }
    if (d.sk) {
      const scrollLeft = button.closest('.table-wrap').scrollLeft;
      const [old, dir] = sort[d.table];
      sort[d.table] = [d.sk, old === d.sk ? -dir : -1];
      ({ supply, creators: authorPanel, radar: radarTable })[d.table]();
      const wrap = $(d.table).querySelector('.table-wrap');
      wrap.scrollLeft = scrollLeft;
      if (!e.detail) wrap.querySelector(`[data-sk="${d.sk}"]`).focus({ preventScroll: true });
      return;
    }
    for (const [k, render] of Object.entries(actions)) {
      if (!Object.hasOwn(d, k)) continue;
      state[k] = d[k];
      if (k === 'tl') state.date = null;
      if (k === 'tab') sort.radar = [radarLists[state.tab][1], -1];
      render();
      if (!e.detail) document.querySelector(`[data-${k}="${state[k]}"]`).focus({ preventScroll: true });
      break;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideTip();
    if (e.target.matches('.ev-pin') && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  renderAll();
  let lastWidth = innerWidth;
  window.addEventListener('resize', () => {
    if (innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    hideTip();
    historyChart();
    concentration();
    if (state.view === 'plot') supply();
  });
}

async function main() {
  const data = await readJson(join(PROJECT_ROOT, 'data/observatory-latest.json'));
  const html = buildHtml(data);

  const docsIndex = join(PROJECT_ROOT, 'docs/index.html');
  const standalone = join(PROJECT_ROOT, 'dashboard-standalone.html');

  await atomicWriteText(docsIndex, html, { checkPublic: true });
  await atomicWriteText(standalone, html, { checkPublic: true });

  console.log(JSON.stringify({
    ok: true,
    bytes: Buffer.byteLength(html, 'utf8'),
    outputs: ['docs/index.html', 'dashboard-standalone.html'],
  }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
