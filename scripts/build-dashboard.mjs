import { readFile } from 'node:fs/promises';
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

function buildHtml(data, coordBase64 = '') {
  const embedded = safeEmbedJson(data);
  const f = data.funnel;
  const desc = `DSH Ecosystem Observatory — ${f.community_total.toLocaleString('en-US')} community plugins, ${f.market_index_count.toLocaleString('en-US')} installable npm packages, ${f.host.stars.toLocaleString('en-US')} host stars. Snapshot ${data.meta.snapshot_date}.`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>DSH Ecosystem Observatory · DSH 生态观测台</title>
<!-- artifact-meta: local-v8 -->
<link rel="canonical" href="https://oxmumu3.github.io/dsh-ecosystem-observatory/" />
<meta name="description" content="${desc.replace(/"/g, '&quot;')}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://oxmumu3.github.io/dsh-ecosystem-observatory/" />
<meta property="og:title" content="DSH Ecosystem Observatory · DSH 生态观测台" />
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
  --canvas:#FAFAFA; --sheet:#FFFFFF; --subtle:#F4F4F5; --subtle-2:#EBEBEF;
  --line:#E4E4E7; --line-soft:#F0F0F2; --line-strong:#18181B;
  --ink:#09090B; --ink-2:#3F3F46; --muted:#71717A;
  --signal-blue:#0068D6; --signal-teal:#0D7A6B; --signal-amber:#B45309; --signal-green:#067647;
  --tint-blue:rgba(0,104,214,.08); --tint-teal:rgba(13,122,107,.08);
  --tint-amber:rgba(180,83,9,.08); --tint-green:rgba(6,118,71,.08);
  --sans:Inter,-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  --mono:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;
  --rule:1px solid var(--line);
  --rule-soft:1px solid var(--line-soft);
  --pad:24px;
}
[data-theme="dark"] {
  color-scheme:dark;
  --canvas:#090A0D; --sheet:#101217; --subtle:#161920; --subtle-2:#1E222B;
  --line:#222630; --line-soft:#1A1D26; --line-strong:#F4F5F8;
  --ink:#F4F5F8; --ink-2:#B4BCD0; --muted:#7E8698;
  --signal-blue:#5E9EFF; --signal-teal:#2DD4BF; --signal-amber:#F59E0B; --signal-green:#34D399;
  --tint-blue:rgba(94,158,255,.14); --tint-teal:rgba(45,212,191,.13);
  --tint-amber:rgba(245,158,11,.13); --tint-green:rgba(52,211,153,.13);
}
* { box-sizing:border-box; min-width:0 }
html { scroll-padding-top:68px }
@media (min-width:1080px) and (prefers-reduced-motion:no-preference) {
  html { scroll-behavior:smooth }
}
[hidden] { display:none !important }
body { margin:0; background:var(--canvas); color:var(--ink); font:13px/1.5 var(--sans); font-variant-numeric:tabular-nums; overflow-wrap:anywhere; -webkit-font-smoothing:antialiased }
h1,h2,h3,p { margin:0 }
h1,h2,h3,strong,b { font-weight:600 }
h2 { font-size:18px; letter-spacing:-.022em; line-height:1.3; color:var(--ink) }
h3 { font-size:12.5px; letter-spacing:-.005em; margin:16px 0 8px; color:var(--ink) }
a { color:var(--signal-blue); text-decoration:none }
a:hover { text-decoration:underline }
button,input,select { font:inherit; color:inherit; background:var(--sheet); border:var(--rule); border-radius:7px; padding:5px 10px }
input::placeholder { color:var(--muted); opacity:1 }
button,summary,select,.ev-pin,.bub-pt { cursor:pointer }
:focus-visible { outline:2px solid var(--signal-blue); outline-offset:2px }
button:hover,summary:hover { background:var(--subtle-2); color:var(--ink) }
tr:hover td { background:var(--subtle) }
code,.num,.axis { font-family:var(--mono); font-variant-numeric:tabular-nums }
small,.note,.legend,footer { color:var(--muted); font-size:12px }
.icon { vertical-align:-2px; flex:none }
.nowrap { white-space:nowrap; display:inline-block }
.row,.legend,.head,.seg,.between { display:flex; align-items:center; gap:8px; flex-wrap:wrap }
.between,.head { justify-content:space-between }
.head { gap:10px 16px; margin-bottom:14px }
.deck { font-size:12.5px; color:var(--muted); margin-top:4px; line-height:1.5 }
.legend { gap:6px 14px; margin-top:10px }
.legend span { display:inline-flex; gap:5px; align-items:center }
.key { display:inline-block; width:12px; height:3px; background:currentColor; border-radius:2px }
.dashed { height:0; border-top:2px dashed; background:none; border-radius:0 }
.diamond,.dot,.ring { width:8px; height:8px }
.diamond { transform:rotate(45deg); border-radius:1px }
.dot,.ring { border-radius:50% }
.ring { border:2px solid; background:none }
.seg { max-width:100%; gap:2px; background:var(--subtle); padding:3px; border-radius:8px; font-size:12px; border:0 }
.seg button { background:none; border:0; color:var(--ink-2); padding:4px 10px; border-radius:6px; line-height:1.4; font-weight:500; flex:auto; white-space:nowrap }
.seg button:hover { color:var(--ink); background:transparent }
.seg button.active { color:var(--ink); background:var(--sheet); font-weight:600 }
[data-theme="dark"] .seg button.active { background:var(--subtle-2) }
.teal { color:var(--signal-teal) }
.green { color:var(--signal-green) }
.blue { color:var(--signal-blue) }
.amber { color:var(--signal-amber) }

/* Borderless Soft-Tinted Pills (Zero Outline Confetti) */
.tag,.pill-compat,.ocean-pill,.status-pill,.delta-pill { display:inline-flex; align-items:center; gap:5px; padding:2px 9px; border:0; border-radius:999px; font-size:11.5px; font-weight:500; line-height:1.45; white-space:nowrap; background:var(--subtle); color:var(--ink-2) }
.dot-mark { width:6px; height:6px; border-radius:50%; background:currentColor; flex:none }
.tag.blue,.status-pill.is-blue { color:var(--signal-blue); background:var(--tint-blue) }
.tag.teal,.status-pill.is-teal { color:var(--signal-teal); background:var(--tint-teal) }
.tag.green,.status-pill.is-green { color:var(--signal-green); background:var(--tint-green) }
.tag.amber,.status-pill.is-amber { color:var(--signal-amber); background:var(--tint-amber) }
.pill-compat.is-ok { color:var(--signal-green); background:var(--tint-green) }
.pill-compat.is-open { color:var(--signal-blue); background:var(--tint-blue) }
.pill-compat.is-cap { color:var(--signal-amber); background:var(--tint-amber) }
.pill-compat.is-muted { color:var(--muted); background:var(--subtle) }
.ocean-pill.is-red { color:var(--signal-amber); background:var(--tint-amber) }
.ocean-pill.is-head { color:var(--ink-2); background:var(--subtle-2) }
.ocean-pill.is-blue { color:var(--signal-teal); background:var(--tint-teal) }
.ocean-pill.is-bal { color:var(--muted); background:var(--subtle) }
.delta-pill { font:500 11px/1.35 var(--mono); padding:2px 8px }
.delta-pill.is-up { color:var(--signal-teal); background:var(--tint-teal) }
.delta-pill.is-flat { color:var(--muted); background:var(--subtle) }

/* Unified 52px Sticky Topbar */
.topbar { position:sticky; top:0; z-index:30; background:var(--sheet); border-bottom:var(--rule); min-height:52px }
.topbar-inner { max-width:1280px; margin:0 auto; padding:0 var(--pad); min-height:52px; display:flex; align-items:center; justify-content:space-between; gap:14px }
.brand-group { display:flex; align-items:center; gap:10px; flex:none }
.brand-mark { display:inline-flex; align-items:center; gap:8px; flex:none; color:var(--ink); font-size:15px; font-weight:600; letter-spacing:-.022em; white-space:nowrap }
.brand-mark svg { flex:none; color:var(--ink) }
.host-pill { display:inline-flex; align-items:center; gap:5px; flex:none; padding:3px 10px; border-radius:999px; background:var(--subtle); font:11.5px var(--mono); color:var(--ink-2); white-space:nowrap }
.host-pill a { color:var(--ink); font-weight:500 }
.host-pill a:hover { color:var(--signal-blue); text-decoration:none }
.jump-nav { display:none }
@media (min-width:1080px) {
  .jump-nav { display:flex; align-self:stretch; gap:clamp(10px,1.25vw,18px); align-items:stretch; flex:0 1 auto }
  .jump-nav a { display:flex; align-items:center; color:var(--muted); font-size:12.5px; font-weight:500; padding:0 1px; border-bottom:2px solid transparent; margin-bottom:-1px; white-space:nowrap }
  .jump-nav a:hover { color:var(--ink); text-decoration:none }
  .jump-nav a[aria-current] { color:var(--ink); border-color:var(--ink) }
}
.topbar-right { display:flex; align-items:center; gap:8px; flex:none }
.prov-note { font-size:11.5px; color:var(--muted); white-space:nowrap }
.lang-seg { background:var(--subtle); border-radius:999px; padding:2px; gap:1px }
.lang-seg button { border-radius:999px; padding:2px 8px; font-size:11.5px }
.theme-btn { display:inline-flex; align-items:center; justify-content:center; width:32px; height:30px; padding:0; border:var(--rule); border-radius:8px; background:var(--sheet); color:var(--ink-2) }
.theme-btn:hover { background:var(--subtle); color:var(--ink) }

/* Breathable Centered Sheet Canvas */
.shell { max-width:1280px; margin:0 auto; padding:14px var(--pad) 64px; display:grid; gap:18px }
.card { background:var(--sheet); border:var(--rule); border-radius:12px; overflow:hidden }
.creator-dock.card { overflow:visible }
.creator-dock,.plugin-workbench,.macro-opener,.panel-anchor { scroll-margin-top:68px }

/* Command & Subscription Dock */
.dock-row { padding:14px var(--pad) 12px; display:flex; align-items:center; justify-content:space-between; gap:12px 24px; flex-wrap:wrap }
.dock-copy { flex:1 1 360px; min-width:0 }
.dock-headline { font-size:19px; line-height:1.28; letter-spacing:-.025em; font-weight:600; color:var(--ink) }
.dock-sub { font-size:12.5px; color:var(--muted); margin-top:4px; line-height:1.45 }
.global-search { position:relative; flex:0 1 460px; min-width:260px }
.global-search .search-wrap { position:relative }
.global-search .search-wrap svg { position:absolute; top:50%; left:13px; transform:translateY(-50%); color:var(--muted); pointer-events:none }
.global-search input { width:100%; height:42px; padding:0 40px 0 36px; font-size:13px; border:var(--rule); border-radius:8px; background:var(--subtle); color:var(--ink); transition:background-color .15s ease, border-color .15s ease }
.global-search input:hover { border-color:var(--muted) }
.global-search input:focus { background:var(--sheet); border-color:var(--signal-blue); outline:2px solid var(--tint-blue); outline-offset:0 }
.kbd-hint { position:absolute; right:11px; top:50%; transform:translateY(-50%); font:11px var(--mono); color:var(--muted); border:var(--rule); border-radius:5px; padding:1px 6px; line-height:1.4; pointer-events:none; background:var(--sheet) }
.global-search.pulse input { background:var(--sheet); border-color:var(--signal-blue); outline:2px solid var(--tint-blue) }
.search-drop { position:absolute; left:0; right:0; top:calc(100% + 6px); z-index:45; background:var(--sheet); border:var(--rule); border-radius:10px; max-height:410px; overflow:auto }
.drop-head { padding:8px 14px; background:var(--subtle); border-bottom:var(--rule-soft); display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; font-size:12px; color:var(--ink-2) }
.drop-head-actions { display:flex; align-items:center; gap:6px; flex-wrap:wrap }
.drop-item { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:8px 12px; align-items:center; padding:9px 14px; border-bottom:var(--rule-soft); cursor:pointer }
.drop-item:last-child { border-bottom:0 }
.drop-item:hover,.drop-item.active { background:var(--subtle) }
.drop-name { font:600 12.5px var(--mono); color:var(--ink); display:flex; align-items:center; gap:6px; flex-wrap:wrap }
.drop-sub { font-size:11.5px; color:var(--muted); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:flex; align-items:center; gap:5px }
.drop-metrics { text-align:right; font:11.5px var(--mono); color:var(--ink-2); white-space:nowrap }
.drop-metrics small { display:block; font-size:11px; color:var(--muted) }
.watch-mini { width:28px; height:28px; padding:0; display:inline-flex; align-items:center; justify-content:center; border:0; border-radius:7px; background:transparent; color:var(--muted) }
.watch-mini:hover { background:var(--subtle-2); color:var(--ink) }
.watch-mini.watched { background:var(--ink); color:var(--sheet) }
.drop-empty { padding:18px 14px; font-size:12.5px; color:var(--muted); text-align:center }
.drop-item-empty-hint { padding:7px 14px; background:var(--subtle); border-bottom:var(--rule-soft); font-size:11.5px; color:var(--muted) }

.watchlist-area { border-top:var(--rule-soft); padding:8px var(--pad) }
.sample-pill-bar { display:flex; align-items:center; justify-content:space-between; gap:8px 12px; flex-wrap:wrap }
.sample-pills { display:flex; align-items:center; gap:6px; flex-wrap:wrap }
.sample-label { font-size:12px; color:var(--muted); margin-right:2px; white-space:nowrap }
.sample-pill { display:inline-flex; align-items:center; gap:6px; padding:5px 12px; border:0; border-radius:999px; background:var(--subtle); color:var(--ink-2); font-size:12px; font-weight:500; white-space:nowrap; transition:background-color .14s ease, color .14s ease }
.sample-pill:hover { background:var(--subtle-2); color:var(--ink) }
.sample-pill.is-active { background:var(--ink); color:var(--sheet) }
.sample-pill code { font-size:11.5px; color:inherit; opacity:.85 }
.sample-pill.is-active code { opacity:.9 }
.btn-ghost { display:inline-flex; align-items:center; gap:5px; padding:5px 10px; border:0; border-radius:999px; background:transparent; color:var(--muted); font-size:12px; font-weight:500; white-space:nowrap }
.btn-ghost:hover { background:var(--subtle); color:var(--ink) }

.portfolio-rollup { display:flex; align-items:center; justify-content:space-between; gap:8px 18px; flex-wrap:wrap; padding:2px 0 }
.rollup-stats { display:flex; align-items:center; gap:8px 16px; flex-wrap:wrap }
.rollup-cell { display:inline-flex; align-items:baseline; gap:5px; font-size:12px; color:var(--muted); white-space:nowrap }
.rollup-cell b { font:600 13.5px var(--mono); color:var(--ink) }
.rollup-cell small { font:11px var(--mono); color:var(--muted) }
.rollup-cell small.teal { color:var(--signal-teal) }
.rollup-sep { width:1px; height:12px; background:var(--line); flex:none }
.watch-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin-top:12px; padding-top:12px; border-top:var(--rule-soft) }
.watch-tile { border:var(--rule-soft); border-radius:8px; padding:11px 13px; background:var(--canvas); cursor:pointer; display:grid; gap:6px; align-content:start; transition:background-color .14s ease, border-color .14s ease }
[data-theme="dark"] .watch-tile { background:var(--subtle) }
.watch-tile:is(:hover,:focus-visible) { background:var(--subtle); border-color:var(--line) }
.watch-tile.is-selected { border-color:var(--signal-blue); background:var(--tint-blue) }
.watch-tile-top { display:flex; align-items:flex-start; justify-content:space-between; gap:6px }
.watch-tile-name { font:600 12.5px var(--mono); color:var(--ink); overflow-wrap:anywhere; line-height:1.3 }
.watch-unpin { border:0; background:transparent; padding:2px; border-radius:5px; color:var(--muted); line-height:1; flex:none }
.watch-unpin:hover { color:var(--ink); background:var(--subtle-2) }
.watch-track-dot { display:inline-flex; align-items:center; gap:5px; font-size:11.5px; color:var(--muted) }
.watch-tile-nums { display:flex; align-items:baseline; justify-content:space-between; gap:8px; font:11.5px var(--mono); color:var(--ink-2) }
.watch-tile-nums b { color:var(--ink); font-weight:600 }
.watch-tile-delta { font:11px var(--mono); color:var(--muted) }
.watch-expand-bar { margin-top:10px; text-align:center }
.watch-expand-btn { display:inline-flex; align-items:center; gap:5px; padding:5px 14px; font-size:12px; font-weight:500; border:var(--rule); border-radius:999px; background:var(--sheet); color:var(--ink-2) }
.watch-expand-btn:hover { background:var(--subtle); color:var(--ink) }

/* Unified Plugin BI Sheet (4 Seamless Zones) */
@keyframes wbRefresh { from { opacity:.65 } to { opacity:1 } }
.plugin-workbench.is-refreshing { animation:wbRefresh 180ms ease-out }
@media (prefers-reduced-motion:reduce) { .plugin-workbench.is-refreshing { animation:none } }

.wb-head { padding:16px var(--pad) 13px; display:flex; align-items:flex-start; justify-content:space-between; gap:10px 20px; flex-wrap:wrap }
.wb-id { flex:1 1 460px; min-width:0 }
.wb-eyebrow { display:flex; align-items:center; gap:6px 8px; flex-wrap:wrap; margin-bottom:6px; font-size:12px; color:var(--muted) }
.owner-link { border:0; background:transparent; padding:0; color:var(--signal-blue); font:500 12px var(--mono) }
.owner-link:hover { background:transparent; text-decoration:underline; color:var(--signal-blue) }
.wb-title-row { display:flex; align-items:center; gap:8px 10px; flex-wrap:wrap }
.wb-title-row h2 { font:600 24px/1.2 var(--mono); letter-spacing:-.03em; margin:0 }
.wb-title-row h2 a { color:var(--ink); display:inline }
.wb-title-row h2 a .icon { width:15px; height:15px; color:var(--muted); margin-left:4px; vertical-align:-1px }
.wb-title-row h2 a:hover { color:var(--signal-blue); text-decoration:none }
.wb-actions { display:flex; align-items:center; gap:8px; flex-wrap:wrap; flex:none; padding-top:4px }
.wb-siblings { width:100%; margin-top:9px; padding-top:8px; border-top:var(--rule-soft); display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-size:12px; color:var(--muted) }
.sib-chip { border:0; border-radius:999px; padding:3px 10px; background:var(--subtle); color:var(--ink-2); font:11.5px var(--mono); white-space:nowrap; max-width:220px; overflow:hidden; text-overflow:ellipsis }
.sib-chip:hover { background:var(--subtle-2); color:var(--ink) }

/* Zone B: 4-Column Borderless Telemetry Strip */
.telemetry-strip { border-top:var(--rule-soft); display:grid; grid-template-columns:repeat(4,minmax(0,1fr)) }
.telemetry-cell { padding:13px var(--pad); display:grid; gap:4px; align-content:start }
.telemetry-cell + .telemetry-cell { border-left:var(--rule-soft) }
.tele-label { font-size:12px; color:var(--muted); display:flex; align-items:center; justify-content:space-between; gap:6px }
.tele-val-row { display:flex; align-items:baseline; gap:8px; flex-wrap:wrap }
.tele-val { font:600 28px/1.1 var(--mono); letter-spacing:-.035em; color:var(--ink) }
.tele-sub { font:11.5px/1.4 var(--mono); color:var(--muted) }
.tele-bar { position:relative; height:4px; border-radius:999px; background:var(--subtle-2); margin-top:2px; overflow:visible }
.tele-bar > span.fill { position:absolute; left:0; top:0; bottom:0; border-radius:999px; background:var(--signal-blue) }
.tele-bar > span.pin { position:absolute; top:-2px; width:2px; height:8px; border-radius:1px; background:var(--ink); transform:translateX(-1px) }

/* Zone C: 7/5 Visual Distribution/Trend & Peer Split */
.wb-split { border-top:var(--rule-soft); display:grid; grid-template-columns:repeat(12,minmax(0,1fr)) }
.wb-viz-col { grid-column:span 7; padding:16px var(--pad); display:grid; gap:10px; align-content:start }
.wb-peer-col { grid-column:span 5; border-left:var(--rule-soft); padding:16px var(--pad); display:grid; gap:10px; align-content:start }
.viz-head { display:flex; align-items:center; justify-content:space-between; gap:8px 12px; flex-wrap:wrap }
.viz-head strong { font-size:13px; color:var(--ink) }
.wb-trend-empty { padding:34px 16px; text-align:center; font-size:12.5px; color:var(--muted); background:var(--subtle); border-radius:8px; line-height:1.55 }

/* Connected Horizontal 5-Rung Milestone Track */
.milestone-wrap { border-top:var(--rule-soft); padding-top:12px; display:grid; gap:8px }
.milestone-head { display:flex; align-items:baseline; justify-content:space-between; gap:8px 14px; flex-wrap:wrap }
.milestone-head strong { font-size:12.5px; color:var(--ink) }
.milestone-callout { font:500 12px var(--mono); color:var(--signal-blue) }
.milestone-callout.is-leader { color:var(--signal-teal) }
.milestone-rail { position:relative; display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:4px; padding-top:16px }
.rail-track { position:absolute; left:10%; right:10%; top:25px; height:2px; background:var(--line); border-radius:2px }
.rail-progress { position:absolute; left:0; top:0; bottom:0; width:var(--rail-p,0%); height:100%; background:var(--signal-teal); border-radius:2px }
.ms-node { position:relative; z-index:1; display:flex; flex-direction:column; align-items:center; text-align:center; gap:5px }
.ms-gap { position:absolute; top:-18px; font:600 10.5px var(--mono); color:var(--signal-blue); white-space:nowrap }
.ms-circle { width:20px; height:20px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:var(--subtle-2); border:2px solid var(--line); color:var(--sheet) }
.ms-circle svg { width:11px; height:11px }
.ms-node.is-done .ms-circle { background:var(--signal-teal); border-color:var(--signal-teal) }
.ms-node.is-next .ms-circle { background:var(--sheet); border:2.5px solid var(--signal-blue) }
.ms-node.is-next .ms-circle::after { content:""; width:6px; height:6px; border-radius:50%; background:var(--signal-blue) }
.ms-label { font-size:11.5px; font-weight:600; color:var(--muted); line-height:1.25 }
.ms-node.is-done .ms-label { color:var(--ink) }
.ms-node.is-next .ms-label { color:var(--signal-blue) }
.ms-thresh { font:11px var(--mono); color:var(--muted) }
.milestone-sec { font:11px var(--mono); color:var(--muted) }

/* Right Peer Benchmark Column */
.bench-inline { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); padding:10px 0; border-block:var(--rule-soft) }
.bench-stat { display:grid; gap:2px; padding-right:10px }
.bench-stat + .bench-stat { padding-left:12px; border-left:var(--rule-soft) }
.bench-stat span { font-size:11px; color:var(--muted) }
.bench-stat b { font:600 14.5px var(--mono); color:var(--ink) }
.peer-list { display:grid }
.peer-row { display:grid; grid-template-columns:22px minmax(0,1fr) auto; gap:6px 10px; align-items:center; padding:10px 8px; margin:0 -8px; border-bottom:var(--rule-soft); border-radius:8px; cursor:pointer; transition:background-color .14s ease }
.peer-row:last-child { border-bottom:0 }
.peer-row:hover { background:var(--subtle) }
.peer-row.is-current { background:var(--tint-teal) }
.peer-row.is-current:hover { background:var(--tint-teal) }
.peer-rank { font:600 12px var(--mono); color:var(--muted); text-align:center }
.peer-main { min-width:0 }
.peer-top { display:flex; align-items:center; gap:6px; flex-wrap:wrap }
.peer-name { font:600 12.5px var(--mono); color:var(--ink); overflow-wrap:anywhere }
.peer-nums { font:11px/1.45 var(--mono); color:var(--ink-2); margin-top:2px }
.peer-desc { font-size:11.5px; color:var(--muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:1px }
.peer-action { font-size:11.5px; font-weight:500; padding:3px 9px; border-radius:999px; background:var(--subtle); color:var(--ink-2); white-space:nowrap }
.peer-row:hover .peer-action { background:var(--sheet); color:var(--ink) }

/* Zone D: Diagnosis & Zero-Key DSH Handoff */
.wb-diag { background:var(--subtle); border-top:var(--rule-soft); padding:20px var(--pad) }
.diag-cols { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:0 }
.diag-col { display:grid; gap:8px; align-content:start; font-size:12.5px; color:var(--ink-2); padding-right:22px }
.diag-col + .diag-col { padding-left:22px; border-left:var(--rule) }
.diag-title { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; font-weight:600; font-size:12.5px; color:var(--ink) }
.diag-chips { display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:2px }
.ocean-chip { font:500 11px var(--mono); padding:3px 9px; border:0; background:var(--tint-teal); color:var(--signal-teal); border-radius:999px; white-space:nowrap }
.ocean-chip:hover { background:var(--signal-teal); color:var(--sheet) }
.sc-chip { font-size:11px; padding:2px 8px; border-radius:999px; background:var(--sheet); color:var(--ink-2); white-space:nowrap }
.dsh-bar { border-top:var(--rule); margin-top:16px; padding-top:14px; display:grid; gap:8px }
.dsh-bar-row { display:flex; align-items:center; justify-content:space-between; gap:10px 16px; flex-wrap:wrap }
.dsh-bar-title { display:inline-flex; align-items:center; gap:7px; font-size:12.5px; font-weight:600; color:var(--ink) }
.prompt-preview { border:0 }
.prompt-preview summary { padding:2px 0; font-size:12px; color:var(--muted) }
.prompt-preview summary:hover { background:transparent; color:var(--ink) }
.prompt-preview textarea { width:100%; margin-top:6px; font:11.5px/1.5 var(--mono); background:var(--sheet); color:var(--ink-2); border:var(--rule); border-radius:8px; padding:10px 12px; resize:vertical }

/* Primary / Secondary Action Buttons */
.btn-primary { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; font-size:12.5px; font-weight:600; background:var(--ink); color:var(--sheet); border:1px solid var(--ink); border-radius:8px; white-space:nowrap }
.btn-primary:hover { background:var(--ink-2); border-color:var(--ink-2); color:var(--sheet) }
.btn-primary.is-watched { background:var(--tint-blue); color:var(--signal-blue); border-color:transparent }
.btn-primary.is-watched:hover { background:var(--signal-blue); color:var(--sheet) }
.btn-accent { display:inline-flex; align-items:center; gap:6px; padding:7px 14px; font-size:12.5px; font-weight:600; background:var(--signal-blue); color:#FFFFFF; border:0; border-radius:8px; white-space:nowrap }
.btn-accent:hover { opacity:.9; background:var(--signal-blue); color:#FFFFFF }
[data-theme="dark"] .btn-accent { color:#090A0D }
.btn-secondary { display:inline-flex; align-items:center; gap:5px; padding:6px 12px; font-size:12px; font-weight:500; background:var(--sheet); color:var(--ink-2); border:var(--rule); border-radius:8px; white-space:nowrap }
.btn-secondary:hover { background:var(--subtle); color:var(--ink); border-color:var(--line) }
.btn-xs { padding:4px 10px; font-size:11.5px; border-radius:7px }
.btn-inline-diag { display:inline-flex; align-items:center; gap:3px; margin-left:6px; padding:2px 8px; font:500 11.5px/1.4 var(--sans); vertical-align:middle; color:var(--signal-blue); background:var(--tint-blue); border:0; border-radius:999px; white-space:nowrap }
.btn-inline-diag:hover { background:var(--signal-blue); color:var(--sheet) }
.owner-btn { font:500 11.5px var(--mono); padding:2px 8px; background:var(--tint-blue); color:var(--signal-blue); border:0; border-radius:999px }
.owner-btn:hover { background:var(--signal-blue); color:var(--sheet) }

/* Act II Macro Section Opener */
.macro-opener { padding:14px 2px 0; display:flex; align-items:flex-end; justify-content:space-between; gap:10px 20px; flex-wrap:wrap }
.macro-opener h2 { font-size:20px; letter-spacing:-.025em; font-weight:600 }
.macro-opener p { font-size:13px; color:var(--muted); margin-top:4px }

/* Macro Overview Card */
.exec-strip { background:var(--subtle); display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); font-size:12.5px; color:var(--ink-2); border-bottom:var(--rule-soft) }
.exec-item { padding:16px var(--pad) }
.exec-item + .exec-item { border-left:var(--rule) }
.exec-item strong { display:flex; align-items:center; gap:10px; color:var(--ink); font-size:13px; line-height:1.3; margin-bottom:5px }
.exec-figure { flex:none; font:600 clamp(22px,1.8vw,26px)/1.1 var(--mono); letter-spacing:-.04em }
.funnel { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-bottom:var(--rule-soft) }
.tier { position:relative; display:grid; gap:8px; padding:16px var(--pad); align-items:center }
.tier + .tier { border-left:var(--rule-soft) }
.tier:not(.tier-muted)::before { content:""; position:absolute; inset:0 0 auto; height:2px; background:var(--tier-color) }
.tier .between { row-gap:2px }
.tier .between span { color:var(--tier-color); font-size:11.5px; font-weight:500 }
.tier.tier-muted .tier-num { color:var(--muted); font-size:clamp(30px,2.5vw,36px); font-weight:500 }
.tier-num { font-size:clamp(36px,3.1vw,44px); font-weight:600; letter-spacing:-.04em; line-height:1; white-space:nowrap }
.track { height:6px; display:flex; background:var(--subtle); border-radius:999px; overflow:hidden }
.track > span { display:block; height:100% }
.star-strip { padding:14px var(--pad); gap:12px 20px }
.stats { gap:18px }
.stats b { display:block; font:600 15.5px var(--mono); color:var(--ink) }
.hist { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:6px; flex:0 1 340px; text-align:center; align-items:end; font-size:11px; color:var(--muted) }
.hist i { display:block; background:var(--signal-blue); margin:0 auto 4px; width:72%; border-radius:3px 3px 0 0 }

/* Paired Architectural Cards */
.band { display:grid; grid-template-columns:repeat(12,minmax(0,1fr)) }
.band > * { grid-column:span 6 }
.band > .wide { grid-column:span 7 }
.band > .narrow { grid-column:span 5 }
.band > * + * { border-left:var(--rule-soft) }
.band.is-ledger > .wide,.band.is-ledger > .narrow { grid-column:1 / -1 }
.band.is-ledger > * + * { border-left:0; border-top:var(--rule-soft) }
.panel { padding:20px var(--pad) }

/* Charts, Tables & Tooltips */
.chart svg { width:100%; height:auto; display:block; font-size:11px; fill:var(--muted) }
.chart text { pointer-events:none }
.chart .direct { font:600 11.5px var(--mono); fill:var(--ink); paint-order:stroke; stroke:var(--sheet); stroke-width:3.5px; stroke-linejoin:round }
.chart .bub-pt.highlight,.bub-pt:focus,.chart .tl-pt:is(:hover,:focus) { stroke:var(--ink); stroke-width:2px; fill-opacity:1 }
.chart [data-tip] { cursor:crosshair }
.chart .ev-pin[data-tip],.chart .bub-pt[data-tip] { cursor:pointer }
#tooltip { position:fixed; pointer-events:none; z-index:60; background:var(--ink); color:var(--sheet); padding:8px 11px; border-radius:7px; font-size:12px; max-width:min(320px,90vw); white-space:pre-line; line-height:1.45 }
.drawer,.banner { background:var(--subtle); margin-top:12px; padding:11px 14px; border-radius:8px; font-size:12px; color:var(--ink-2) }
.banner { border-left:3px solid var(--signal-amber); margin-bottom:12px }
.entry { border-top:var(--rule-soft); padding:8px 0; font-size:12px }
.entry:first-child { border:0 }
details { border-top:var(--rule-soft) }
summary { list-style:none; padding:11px 0; display:flex; align-items:center; gap:9px }
summary::-webkit-details-marker { display:none }
summary::before { content:""; width:6px; height:6px; border:solid var(--muted); border-width:0 1.5px 1.5px 0; transform:rotate(-45deg); flex:none; margin:0 3px }
details[open] > summary::before { transform:rotate(45deg) }
summary b { flex:1; color:var(--ink) }
summary small { display:block; font-weight:400 }
summary .track { flex:0 0 28% }
.samples { max-height:220px; overflow:auto; background:var(--subtle); border-radius:8px; padding:2px 12px; margin-bottom:8px }
.metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-block:var(--rule-soft); margin-top:14px }
.metrics > div { padding:10px 12px; font-size:12px; color:var(--muted) }
.metrics > div + div { border-left:var(--rule-soft) }
.metrics b { display:block; color:var(--ink); font:600 19px var(--mono); letter-spacing:-.025em; margin:2px 0 }
.pair { grid-template-columns:repeat(2,minmax(0,1fr)) }
.pair > div:nth-child(odd) { border-left:0 }
.pair > div:nth-child(n+3) { border-top:var(--rule-soft) }
.vis-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-block:var(--rule-soft); margin-top:10px }
.vis-grid > div { padding:9px 10px; font-size:11.5px; color:var(--muted) }
.vis-grid > div + div { border-left:var(--rule-soft) }
.vis-grid b { display:block; font:600 15.5px var(--mono); color:var(--ink); margin:2px 0 }
.tier-compare { display:grid; grid-template-columns:100px 1fr auto; align-items:center; gap:8px 12px; font-size:12px }
.tier-compare .track + .track { margin-top:5px }
.tier-compare small { display:block }
.scroll-hint { display:none; font-size:11px; color:var(--muted); margin-top:8px }
.table-wrap { width:100%; max-width:100%; max-height:540px; overflow:auto; border-top:var(--rule-soft); margin-top:12px }
.compact { max-height:430px }
table { width:100%; border-spacing:0; font-size:12.5px; text-align:left; overflow-wrap:normal }
th,td { padding:9px 10px; border-bottom:var(--rule-soft); vertical-align:middle }
tr:last-child td { border-bottom:0 }
th { position:sticky; top:0; z-index:1; font-size:11.5px; font-weight:600; white-space:nowrap; color:var(--muted); background:var(--subtle) }
th button { background:none; border:0; padding:0; color:inherit }
th button:hover { color:var(--signal-blue); background:transparent }
.r { text-align:right; white-space:nowrap }
td.r { font:12px var(--mono) }
.compact td,.compact th { padding:7px 8px; font-size:11.5px }
td code { font-size:12px }
.compact code { white-space:nowrap; font-size:11.5px }
.measure,td .tag { vertical-align:middle }
.measure { position:relative; display:block; min-width:52px; font-weight:600 }
.measure .track { position:absolute; inset:auto 0 -5px; height:3px }
.measure.positive .track > span { min-width:2px }
td .tag.collapse { color:var(--signal-amber); background:var(--tint-amber); font-weight:600 }
.pkg { min-width:265px; max-width:510px; overflow-wrap:anywhere }
.pkg small { display:block; margin-top:3px; line-height:1.45 }
#rad-tab-seg { gap:0 20px; background:none; padding:0; border-radius:0; border-bottom:var(--rule-soft) }
#rad-tab-seg button { padding:9px 0; border:0; border-bottom:2px solid transparent; border-radius:0; font-size:13px; flex:none; color:var(--muted) }
#rad-tab-seg button:hover { color:var(--ink) }
#rad-tab-seg button.active { border-color:var(--ink); color:var(--ink); background:transparent }
.filters { margin-top:12px; font-size:12px }
.search { position:relative; flex:0 1 300px; max-width:100% }
.search svg { position:absolute; top:50%; left:10px; transform:translateY(-50%); color:var(--muted); pointer-events:none }
.search input { width:100%; padding-left:31px; border-radius:8px; background:var(--subtle); border:var(--rule-soft) }
.compat { margin-top:10px }
.compat .track { height:12px; margin-top:6px; border-radius:999px }
.fresh { display:flex; text-align:center; gap:8px; align-items:end; font-size:11.5px }
.fresh div { flex:1; color:var(--muted) }
.fresh i { display:block; margin:4px auto; width:68%; background:var(--signal-blue); border-radius:3px 3px 0 0 }
.spectrum { display:grid; grid-template-columns:minmax(95px,1fr) 1fr 55px 70px 62px; align-items:center; gap:8px; border-bottom:var(--rule-soft); padding:8px 0; font-size:12px }
.glossary { margin-top:8px; font-size:12px; color:var(--muted); line-height:1.65 }
.glossary b { color:var(--ink-2); font-weight:600 }
footer { padding:4px 4px 0; display:grid; gap:6px; font-size:12px; color:var(--muted) }
footer .row { margin-top:4px; gap:6px 16px }

@media (min-width:1121px) {
  .funnel { row-gap:6px }
  .tier { grid-row:span 4; grid-template-rows:subgrid }
  .tier .note { align-self:start }
  #timeline .head { display:grid; grid-template-columns:auto 1fr; gap:5px 16px; margin-bottom:8px }
  #timeline .head > div:first-child { display:contents }
  #timeline .deck { grid-area:2 / 1 / 3 / -1; margin:0 }
  #timeline .seg { justify-self:end }
  #creators .pair { grid-template-columns:repeat(4,minmax(0,1fr)) }
  #creators .pair > div:nth-child(3) { border-left:var(--rule-soft) }
  #creators .pair > div:nth-child(n+3) { border-top:0 }
}

@media (max-width: 1120px) {
  :root { --pad:18px }
  .shell { padding:16px 16px 56px; gap:18px }
  .global-search { flex:1 1 100%; min-width:0 }
  .telemetry-strip { grid-template-columns:repeat(2,minmax(0,1fr)) }
  .telemetry-cell:nth-child(3) { border-left:0 }
  .telemetry-cell:nth-child(n+3) { border-top:var(--rule-soft) }
  .wb-split,.band { grid-template-columns:minmax(0,1fr) }
  .wb-viz-col,.wb-peer-col,.band > :is(.panel,.wide,.narrow) { grid-column:1 }
  .wb-peer-col,.band > * + * { border-left:0; border-top:var(--rule-soft) }
  .diag-cols { grid-template-columns:minmax(0,1fr); gap:14px }
  .diag-col { padding:0 }
  .diag-col + .diag-col { padding-left:0; padding-top:14px; border-left:0; border-top:var(--rule) }
  .watch-grid { grid-template-columns:repeat(2,minmax(0,1fr)) }
  .funnel { grid-template-columns:repeat(2,minmax(0,1fr)) }
  .tier:nth-child(3) { border-left:0 }
  .tier:nth-child(n+3) { border-top:var(--rule-soft) }
  .tier { grid-template-columns:minmax(130px,auto) 1fr; gap:6px 14px; padding-block:14px }
  .tier-num { font-size:32px; grid-row:1/4 }
  .tier.tier-muted .tier-num { font-size:26px }
  .star-strip .hist { flex:1 1 280px }
  .rollup-sep { display:none }
  .exec-strip { grid-template-columns:minmax(0,1fr) }
  .exec-item { display:grid; grid-template-columns:76px 1fr; column-gap:12px; padding-block:12px }
  .exec-item + .exec-item { border-left:0; border-top:var(--rule-soft) }
  .exec-item strong { display:contents }
  .exec-figure { grid-row:1/3; align-self:center }
}

@media (max-width: 980px) {
  .host-pill { display:none }
}

@media (max-width: 720px) {
  .prov-note { display:none }
}

@media (max-width: 600px) {
  :root { --pad:14px }
  .topbar-inner { padding:0 12px; gap:8px }
  .host-pill { display:none }
  .shell { padding:12px 12px 48px; gap:16px }
  .dock-row { padding:16px var(--pad) 14px }
  .dock-headline { font-size:17px }
  .wb-title-row h2 { font-size:19px }
  .telemetry-strip,.watch-grid,.funnel { grid-template-columns:minmax(0,1fr) }
  .telemetry-cell + .telemetry-cell { border-left:0; border-top:var(--rule-soft) }
  .tele-val { font-size:24px }
  .tier + .tier { border-left:0; border-top:var(--rule-soft) }
  .tier { grid-template-columns:minmax(112px,auto) 1fr; gap:6px 10px }
  .tier-num { font-size:clamp(24px,7vw,30px); grid-row:1/3; white-space:nowrap }
  .tier.tier-muted .tier-num { font-size:clamp(22px,6.4vw,26px) }
  .tier .note { grid-column:1/-1; font-size:11.5px }
  .milestone-rail { grid-template-columns:minmax(0,1fr); gap:10px; padding-top:4px; padding-left:4px }
  .rail-track { left:13px; right:auto; top:14px; bottom:14px; width:2px; height:auto }
  .rail-progress { left:0; right:0; top:0; bottom:auto; width:100%; height:var(--rail-p,0%) }
  .ms-node { flex-direction:row; align-items:center; text-align:left; gap:10px }
  .ms-gap { position:static; margin-left:auto }
  .ms-thresh { margin-left:auto }
  .ms-node.is-next .ms-thresh { margin-left:6px }
  .bench-inline { grid-template-columns:repeat(3,minmax(0,1fr)) }
  .bench-stat b { font-size:13px }
  .stats { width:100%; justify-content:space-between; gap:6px }
  .hist { font-size:10px }
  .metrics > div { padding:8px 6px; font-size:11px }
  .metrics b { font-size:16px }
  .vis-grid { grid-template-columns:repeat(2,minmax(0,1fr)) }
  .vis-grid > div:nth-child(odd) { border-left:0 }
  .vis-grid > div:nth-child(n+3) { border-top:var(--rule-soft) }
  .pkg { min-width:170px; max-width:240px }
  .scroll-hint { display:block }
  .spectrum { grid-template-columns:86px 1fr 43px 51px 47px; font-size:11px; gap:4px }
  #rad-tab-seg { gap:0 12px }
  #rad-tab-seg button { font-size:12px; flex:auto }
  .filters .search { flex:1 1 170px }
  .tier-compare { grid-template-columns:80px 1fr auto }
  summary .track { flex-basis:22% }
  .kbd-hint { display:none }
  .global-search input { padding-right:12px }
  .seg button { padding:4px 8px; font-size:11.5px }
  .rollup-cell { white-space:normal }
}
</style>
</head>
<body>
<header class="topbar" id="masthead"><div class="topbar-inner" id="topbar-inner"></div></header>
<main class="shell">
  <section class="creator-dock card" id="creator-dock"></section>
  <section class="plugin-workbench card" id="plugin-workbench"></section>
  <div class="macro-opener" id="macro-scale"></div>
  <section class="card macro-overview-card">
    <section class="exec-strip" id="exec-strip"></section>
    <section class="funnel" id="funnel-row"></section>
    <section class="star-strip between" id="star-strip"></section>
  </section>
  <section class="card">
    <div class="band">
      <section class="panel wide" id="supply"></section>
      <section class="panel narrow" id="scenarios"></section>
    </div>
  </section>
  <section class="card panel" id="timeline"></section>
  <section class="card">
    <div class="band">
      <section class="panel" id="lorenz"></section>
      <section class="panel" id="creators"></section>
    </div>
  </section>
  <section class="card panel" id="radar"></section>
  <section class="card">
    <div class="band">
      <section class="panel" id="compat"></section>
      <section class="panel" id="security"></section>
    </div>
  </section>
  <footer id="site-footer"></footer>
</main>
<div id="tooltip" role="tooltip" hidden></div>
<script id="obs-data" type="application/json">${embedded}</script>
<script id="obs-coord-gz" type="text/plain">${coordBase64}</script>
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
    tl: 'cumulative',
    date: null,
    bub: 'mirror',
    view: 'plot',
    lor: 'mirror',
    creator: 'tiers',
    tab: 'gems',
    gemsMinStars: true,
    security: 'flags',
    query: '',
    category: 'all',
    globalQuery: '',
    activeKey: null,
    pendingKey: null,
    returnScrollY: null,
    copiedKey: null,
    sharedKey: null,
    wbviz: 'dist',
    dropOpen: false,
    dropIdx: 0,
    watchExpanded: false,
  };
  const WATCH_KEY = 'dsh_obs_watchlist_v1';
  const MAX_WATCH = 24;
  const memStore = new Map();
  function readStore(k) {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return memStore.get(k) ?? null;
    }
  }
  function writeStore(k, v) {
    memStore.set(k, v);
    try {
      window.localStorage.setItem(k, v);
    } catch {}
  }
  const coord = {
    status: 'loading',
    dates: [],
    latestDateIdx: 0,
    cats: [],
    compats: [],
    items: [],
    byKey: new Map(),
    ownerIndex: new Map(),
    gMirror: [],
    gRaw: [],
    gStars: [],
    catMirror: [],
    catRaw: [],
    catStars: [],
    watchlist: [],
    lastResults: [],
    lastAuthor: null,
  };
  function loadWatchlist() {
    try {
      const parsed = JSON.parse(readStore(WATCH_KEY) || '[]');
      if (Array.isArray(parsed)) {
        const seen = new Set();
        coord.watchlist = parsed
          .map((s) => String(s || '').trim().toLowerCase())
          .filter((k) => k && !seen.has(k) && (seen.add(k), true))
          .slice(0, MAX_WATCH);
      }
    } catch {
      coord.watchlist = [];
    }
  }
  function saveWatchlist() {
    writeStore(WATCH_KEY, JSON.stringify(coord.watchlist));
  }
  function isWatched(key) {
    return coord.watchlist.includes(key);
  }
  function toggleWatch(key) {
    if (!coord.byKey.has(key)) return;
    const idx = coord.watchlist.indexOf(key);
    if (idx >= 0) {
      coord.watchlist.splice(idx, 1);
      if (state.activeKey === key && coord.watchlist.length) {
        const nextValid = coord.watchlist.find((k) => coord.byKey.has(k));
        if (nextValid) state.activeKey = nextValid;
      }
    } else {
      if (coord.watchlist.length >= MAX_WATCH) coord.watchlist.pop();
      coord.watchlist.unshift(key);
    }
    saveWatchlist();
    renderWatchlist();
    if (state.dropOpen) renderSearchDrop();
    updateWorkbenchWatchButtons();
  }
  function watchOwner(ownerName) {
    const ownerLower = String(ownerName || '').trim().toLowerCase();
    const indices = coord.ownerIndex.get(ownerLower) || [];
    if (!indices.length) return;
    const owned = indices
      .map((i) => coord.items[i])
      .sort((a, b) => b.dlMirror - a.dlMirror || b.stars - a.stars)
      .slice(0, MAX_WATCH);
    const ownedKeys = owned.map((p) => p.key);
    const seen = new Set(ownedKeys);
    const kept = coord.watchlist.filter((k) => !seen.has(k) && coord.byKey.has(k));
    coord.watchlist = [...ownedKeys, ...kept].slice(0, MAX_WATCH);
    saveWatchlist();
    state.watchExpanded = false;
    state.dropOpen = false;
    state.activeKey = ownedKeys[0];
    renderSearchDrop();
    renderWatchlist();
    renderPluginWorkbench(true);
    scrollToWorkbench();
  }
  loadWatchlist();
  const sort = { supply: ['count', -1], radar: ['downloads_mirror', -1], creators: ['count', -1] };
  const tr = (zh, en) => (state.lang === 'zh' ? zh : en);
  const fmt = (n) => (Number.isFinite(n) ? n.toLocaleString('en-US') : '—');
  const fmtK = (n) => (Number.isFinite(n) ? (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(n)) : '—');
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
      arrow: 'M4 12h16m-6-6 6 6-6 6',
      arrowUp: 'M12 19V5m-6 6 6-6 6 6',
      arrowDown: 'M12 5v14m-6-6 6 6 6-6',
      external: 'M6 18 18 6M6 6h12v12',
      moon: 'M21 14a9 9 0 0 1-11-11A9.2 9.2 0 1 0 21 14Z',
      sun: 'M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5m13-13L20 4',
      bookmark: 'M6 3h12v18l-6-4-6 4V3Z',
      close: 'M6 6l12 12M18 6 6 18',
      shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
      copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
      share: 'M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13',
      check: 'M4 12.5 9.5 18 20 6.5',
      terminal: 'M4 6l6 6-6 6M12 18h8',
    };
    const fillAttr = name === 'bookmarkFill' ? 'currentColor' : 'none';
    const d = name === 'bookmarkFill' ? paths.bookmark : paths[name];
    return `<svg class="icon" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="${fillAttr}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  };
  const link = (url, label) =>
    safeHref(url) === '#'
      ? esc(label)
      : `<a href="${esc(safeHref(url))}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('external')}</a>`;
  const head = (title, deck, controls = '') =>
    `<div class="head"><div><h2>${esc(title)}</h2><p class="deck">${esc(deck)}</p></div>${controls}</div>`;
  const seg = (key, options, id = key + '-mode-seg', extraCls = '') =>
    `<div class="seg${extraCls ? ' ' + extraCls : ''}" role="group" id="${id}">${Object.entries(options)
      .map(
        ([k, label]) =>
          `<button ${key === 'lang' ? `id="btn-lang-${k}"` : ''} data-${key}="${k}" aria-pressed="${state[key] === k}" class="${state[key] === k ? 'active' : ''}">${esc(label)}</button>`,
      )
      .join('')}</div>`;
  const fill = (width, color, title = '') =>
    `<span style="width:${Math.min(100, Math.max(0, Number(width)))}%;background:${color}"${title ? ` title="${esc(title)}"` : ''}></span>`;
  const track = (width, color) => `<span class="track">${fill(width, color)}</span>`;
  const key = (label, col, shape = '') =>
    `<i class="key ${shape}" style="color:${col}"></i>${esc(label)}`;
  const legendItems = (...keys) => keys.filter(Boolean).map((item) => `<span>${item}</span>`).join('');
  const legend = (...keys) => `<div class="legend">${legendItems(...keys)}</div>`;
  const metrics = (items, pair = false) =>
    `<div class="metrics${pair ? ' pair' : ''}">${items
      .map(([label, value, detail]) => `<div>${esc(label)}<b>${esc(value)}</b><small>${esc(detail)}</small></div>`)
      .join('')}</div>`;
  const ghOnly = () => tr('仅 GitHub', 'GH-only');
  const starLabel = () => tr('星标', 'Stars');
  const tip = (text) => `data-tip="${esc(text)}" aria-label="${esc(text)}" tabindex="0"`;
  const tooltip = $('tooltip');
  let highlighted, crosshair;
  function showTip(e) {
    let node = e.target.closest('[data-tip]');
    if (!node) return;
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
    if (node.matches('.tl-pt')) {
      crosshair = node.ownerSVGElement.querySelector('.tl-crosshair');
      if (crosshair) {
        crosshair.setAttribute('transform', `translate(${node.getAttribute('cx')} 0)`);
        crosshair.setAttribute('visibility', 'visible');
      }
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
    crosshair?.setAttribute('visibility', 'hidden');
    highlighted?.classList.remove('highlight');
  }
  document.addEventListener('pointermove', showTip);
  document.addEventListener('focusin', showTip);
  for (const event of ['pointerout', 'focusout', 'scroll', 'click'])
    document.addEventListener(event, hideTip, true);

  const sections = [
    ['creator-dock', '插件工作台', 'Workbench'],
    ['macro-scale', '生态大盘', 'Overview'],
    ['supply', '红蓝海供需', 'Supply & Gaps'],
    ['lorenz', '创作者与集中度', 'Creators'],
    ['radar', '生态雷达', 'Radar'],
    ['compat', '0.3.x 兼容', '0.3.x Compat'],
  ];
  function updateNav() {
    if (innerWidth < 1080) return;
    const bar = $('masthead');
    const edge = (bar?.offsetHeight || 52) + 20;
    const atEnd = scrollY > 40 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const active = atEnd ? sections.at(-1) : sections.findLast(([id]) => $(id) && $(id).getBoundingClientRect().top <= edge);
    for (const a of bar.querySelectorAll('.jump-nav a')) {
      if (a.hash === '#' + (active || sections[0])[0]) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', updateNav, { passive: true });

  function header() {
    document.documentElement.lang = tr('zh-CN', 'en');
    document.documentElement.dataset.theme = state.theme;
    const light = state.theme === 'light',
      win = meta.downloads_window;
    const provTitle = tr(
      `独立第三方观测 · 与 DeepSeek 无官方隶属关系 · 快照 ${meta.snapshot_date} · ${win.days} 天滚动窗口 (${win.start} – ${win.end})`,
      `Independent third-party observatory · Unaffiliated with DeepSeek · Snapshot ${meta.snapshot_date} · ${win.days}d window (${win.start} – ${win.end})`,
    );
    $('topbar-inner').innerHTML = `<div class="brand-group">
      <div class="brand-mark">
        <svg width="20" height="20" viewBox="0 0 28 28" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M1 14C4 8 10 7 15 11Q21 16 23 10Q19 10 18 5Q22 5 24 8Q24 4 28 3Q28 9 25 11C24 21 16 25 8 21Q3 20 1 14ZM6 13a1 1 0 1 0 2 0 1 1 0 1 0-2 0ZM10 17Q15 21 20 16Q16 22 10 17Z"/></svg>
        <span>${tr('DSH 生态观测台', 'DSH Observatory')}</span>
      </div>
      <div class="host-pill"><a href="${esc(safeHref('https://github.com/' + f.host.repo))}" target="_blank" rel="noopener noreferrer" title="${esc(f.host.repo)}">★ ${fmtK(f.host.stars)}</a><span>·</span><span>${esc(f.host.latest_release.replace(/^dsh-/, ''))}</span></div>
    </div>
    <nav class="jump-nav" aria-label="${tr('跳转到章节', 'Sections')}">${sections
      .map(([id, zh, en]) => `<a href="#${id}">${tr(zh, en)}</a>`)
      .join('')}</nav>
    <div class="topbar-right">
      <span class="prov-note" title="${esc(provTitle)}">${tr(`快照 ${meta.snapshot_date.slice(5)} · 独立观测`, `Snap ${meta.snapshot_date.slice(5)} · Independent`)}</span>
      ${seg('lang', { zh: '中', en: 'EN' }, 'lang-mode-seg', 'lang-seg')}
      <button type="button" id="btn-theme" class="theme-btn" aria-label="${esc(light ? tr('切换深色主题', 'Switch to dark theme') : tr('切换浅色主题', 'Switch to light theme'))}" title="${esc(light ? tr('深色', 'Dark') : tr('浅色', 'Light'))}">${icon(light ? 'moon' : 'sun')}</button>
    </div>`;
    updateNav();

    $('macro-scale').innerHTML = `<div>
      <h2>${tr('全生态供需大盘与历史基线', 'Ecosystem Overview & Historical Baseline')}</h2>
      <p>${tr(`独立第三方观测 · ${win.days} 天滚动下载窗口（${win.start} – ${win.end}）· 覆盖规模漏斗、红蓝海象限、创作者结构与 0.3.x 兼容体检`, `Independent observatory · ${win.days}d rolling window (${win.start} – ${win.end}) · Funnel, supply-demand, creators & 0.3.x compat`)}</p>
    </div>
    <button type="button" class="btn-secondary" id="btn-jump-top-wb">${icon('arrowUp')} ${tr('回到插件工作台', 'Back to Workbench')}</button>`;

    const base = f.github_topic_raw,
      indexed = pct(share(f.community_total, base)),
      npmRate = pct(share(f.market_index_count, f.community_total));
    const vis = DATA.visibility;
    const vis31 = vis?.cohorts?.find((c) => c.id === '31-60d');
    const vis60 = vis?.cohorts?.find((c) => c.id === '60d+');
    const mktCat = categories.find((c) => c.category === 'market');
    const remCat = categories.find((c) => c.category === 'remote');
    const uiCat = categories.find((c) => c.category === 'ui');
    const usageCat = categories.find((c) => c.category === 'usage');
    const agiCat = categories.find((c) => c.category === 'agi');
    const lifeSc = (DATA.scenarios || []).find((s) => s.id === 'life_family');
    const threshold = fmt(vis?.threshold ?? 500);
    const medians = vis?.cohorts.map((c) => c.median_mirror).filter(Number.isFinite) || [];
    const spread = medians.length ? `${fmt(Math.min(...medians))}–${fmt(Math.max(...medians))}` : '—';
    $('exec-strip').innerHTML = [
      [
        pct(vis?.effective_plugins_pct), green, tr('有效活跃包占比', 'Active package share'),
        tr(
          `有镜像数据的 ${fmt(vis?.tracked_npm)} 个 npm 包中，${fmt(vis?.effective_plugins_count)} 个近 30 天下载 ≥${threshold} 次。各上架时长组中位数为 ${spread} 次。`,
          `${fmt(vis?.effective_plugins_count)} of ${fmt(vis?.tracked_npm)} tracked npm packages reached ${threshold} mirror downloads in 30d. Age medians span ${spread}.`,
        ),
      ],
      [
        pct(vis31?.over_threshold_pct), amber, tr('31–60 天新包被看见率', 'Visibility at 31–60 days'),
        tr(
          `该组 ${fmt(vis31?.over_threshold)} 个包达 ${threshold} 次；满 60 天后达标率仅 ${pct(vis60?.over_threshold_pct)}。用红蓝海底牌帮创作者避开盲目内卷。`,
          `${fmt(vis31?.over_threshold)} reached ${threshold} pulls (${pct(vis60?.over_threshold_pct)} at 60d+). Transparent supply-demand signals reduce blind shipping.`,
        ),
      ],
      [
        ratio(agiCat?.ratio_mirror_ex_top3 ?? mktCat?.ratio_mirror_ex_top3), teal, tr('红蓝海严重错配（去 Top3）', 'Red vs Blue Ocean (ex-Top3)'),
        tr(
          `红海 ui ${fmt(uiCat?.count)} 款 (${ratio(uiCat?.ratio_mirror_ex_top3)}) / usage ${fmt(usageCat?.count)} 款 (${ratio(usageCat?.ratio_mirror_ex_top3)})；蓝海 agi ${fmt(agiCat?.count)} 款 (${ratio(agiCat?.ratio_mirror_ex_top3)}) / remote (${ratio(remCat?.ratio_mirror_ex_top3)})，生活家庭场景仅 ${pct(lifeSc?.supply_pct)}。`,
          `Red: ui ${fmt(uiCat?.count)} (${ratio(uiCat?.ratio_mirror_ex_top3)}) & usage ${fmt(usageCat?.count)} (${ratio(usageCat?.ratio_mirror_ex_top3)}). Blue: agi (${ratio(agiCat?.ratio_mirror_ex_top3)}) & remote (${ratio(remCat?.ratio_mirror_ex_top3)}); life/family ${pct(lifeSc?.supply_pct)}.`,
        ),
      ],
    ]
      .map(([figure, color, title, body]) => `<div class="exec-item"><strong><span class="exec-figure" style="color:${color}">${esc(figure)}</span><span>${esc(title)}</span></strong><span>${esc(body)}</span></div>`)
      .join('');
    const strata = [
      [
        'GitHub · topic:dsh-plugin',
        base,
        tr('外围参考', 'Outer topic'),
        fill(100, muted),
        tr('含非插件与空壳仓库，仅作外围热度参考。', 'Includes non-plugin repos; outer reference only.'),
        true,
      ],
      [
        tr('社区收录', 'Community catalog'),
        f.community_total,
        tr(`收录比 ${indexed}`, `${indexed} of topic`),
        fill(share(f.has_npm_count, base), blue) + fill(share(f.github_only_count, base), muted),
        legendItems(key('npm ' + fmt(f.has_npm_count), blue), key(ghOnly() + ' ' + fmt(f.github_only_count), muted)),
        false,
      ],
      [
        tr('npm 标准包', 'npm Standard Catalog'),
        f.market_index_count,
        tr(`占社区 ${npmRate}`, `${npmRate} of catalog`),
        fill(share(f.market_index_count, f.community_total), teal),
        tr('index.json 标准包（纯 GitHub 条目也提供安装命令）', 'index.json packages (GH-only entries also ship install commands)'),
        false,
      ],
      [
        tr('有效活跃包', 'Active Packages (≥500)'),
        vis?.effective_plugins_count ?? 0,
        tr(`占可测包 ${pct(vis?.effective_plugins_pct)}`, `${pct(vis?.effective_plugins_pct)} tracked`),
        fill(vis?.effective_plugins_pct ?? 0, green),
        tr(`30 天 npmmirror ≥ ${threshold} 次（高于约 80 次同步底数）`, `30d npmmirror ≥ ${threshold} (above ~80 baseline)`),
        false,
      ],
    ];
    $('funnel-row').innerHTML = strata
      .map(
        ([label, n, rate, bar, note, isMuted], i) => `<div class="tier${isMuted ? ' tier-muted' : ''}" style="--tier-color:${[muted, blue, teal, green][i]}">
      <div class="between"><strong>${label}</strong><span>${rate}</span></div>
      <div class="tier-num">${fmt(n)}</div><div class="track">${bar}</div><div class="note legend" style="margin:0">${note}</div></div>`,
      )
      .join('');
  }

  function fmtYYMMDD(s) {
    return s && s.length === 6 ? `20${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}` : '';
  }
  function rankStats(val, arr) {
    const total = arr.length;
    if (!total || val < 0 || !Number.isFinite(val)) return null;
    let lo = 0,
      hi = total;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (arr[mid] > val) lo = mid + 1;
      else hi = mid;
    }
    const rank = lo + 1;
    const topPct = Math.min(100, Math.max(0.1, Math.round((rank / total) * 1000) / 10));
    return { rank, total, topPct };
  }
  function stepUpLadder5(val, arr, activeFloor = 500) {
    const s = rankStats(val, arr);
    if (!s) return null;
    const { rank, total, topPct } = s;
    const r25 = Math.max(1, Math.ceil(total * 0.25));
    const r10 = Math.max(1, Math.ceil(total * 0.1));
    const t25 = arr[r25 - 1];
    const t10 = arr[r10 - 1];
    const t3 = arr[Math.min(2, total - 1)];
    const t1 = arr[0];
    const order = { active: 0, top25: 1, top10: 2, top3: 3, top1: 4 };
    const rungs = [
      { id: 'active', threshold: activeFloor, reached: val >= activeFloor },
      { id: 'top25', threshold: t25, reached: rank <= r25 },
      { id: 'top10', threshold: t10, reached: rank <= r10 },
      { id: 'top3', threshold: t3, reached: rank <= 3 },
      { id: 'top1', threshold: t1, reached: rank === 1 },
    ].sort((a, b) => a.threshold - b.threshold || order[a.id] - order[b.id]);
    const nextRung = rungs.find((r) => !r.reached) || null;
    return {
      rank,
      total,
      topPct,
      rungs,
      nextTier: nextRung ? nextRung.id : 'leader',
      nextThreshold: nextRung ? nextRung.threshold : val,
      gap: nextRung ? Math.max(1, nextRung.threshold - val) : 0,
    };
  }
  function rungLabel(id, isMirror = true) {
    const map = {
      active: isMirror ? tr('有效线', 'Active') : tr('起步线', 'Starter'),
      top25: 'Top 25%',
      top10: 'Top 10%',
      top3: 'Top 3',
      top1: tr('榜首 #1', '#1'),
    };
    return map[id] || id;
  }
  function ladderText(ladder, cat, metricLabel, isMirror = true) {
    if (!ladder) return tr('发布 npm 后开启类目排位阶梯', 'Publish to npm to unlock rank ladder');
    if (ladder.nextTier === 'leader') return tr(`当前类目 ${cat} 榜首 #1`, `Category ${cat} leader (#1)`);
    return tr(
      `下一目标：距 ${rungLabel(ladder.nextTier, isMirror)} 还差 +${fmt(ladder.gap)} ${metricLabel}（门槛 ${fmt(ladder.nextThreshold)}）`,
      `Next target: +${fmt(ladder.gap)} ${metricLabel} to ${rungLabel(ladder.nextTier, isMirror)} (min ${fmt(ladder.nextThreshold)})`,
    );
  }
  const catLookup = new Map(categories.map((c) => [c.category, c]));
  function oceanMeta(tier) {
    const map = {
      red_crowded: [tr('高拥挤红海', 'Red · Crowded'), 'is-red', tr('红海', 'Red'), amber],
      head_monopoly: [tr('头部垄断型', 'Head Monopoly'), 'is-head', tr('垄断', 'Head'), muted],
      blue_gap: [tr('高缺口蓝海', 'Blue · Gap'), 'is-blue', tr('蓝海', 'Blue'), teal],
      balanced: [tr('供需均衡', 'Balanced'), 'is-bal', tr('均衡', 'Bal'), muted],
    };
    return map[tier] || map.balanced;
  }
  function compatAdvice(p) {
    if (!p.npm) {
      return {
        label: tr('建议发 npm', 'Publish npm'),
        tone: 'amber',
        detail: tr(
          '当前仅收录 GitHub 仓，未能进入 index.json 标准市场索引；发布 npm 包后可显著降低普通用户安装与更新门槛。',
          'GitHub-only entry missing from index.json. Publishing a standard npm package lowers install friction.',
        ),
      };
    }
    if (p.compat === 'explicit_03x') {
      return {
        label: tr('已适配 0.3.x', '0.3.x Ready'),
        tone: 'green',
        detail: tr(
          `当前声明 ${p.engine}，覆盖 0.3.x 宿主版本。`,
          `Declared range ${p.engine} explicitly supports 0.3.x.`,
        ),
      };
    }
    if (p.compat === 'capped_below_03') {
      return {
        label: tr('锁死 <0.3.0', 'Cap <0.3.0'),
        tone: 'amber',
        detail: tr(
          `当前 ${p.engine} 将 0.3.x 用户拦截在外。验证兼容后建议改为 ">=0.3.0-rc.1 <0.4.0-0"。`,
          `Current range ${p.engine} blocks 0.3.x hosts. After testing, adopt ">=0.3.0-rc.1 <0.4.0-0".`,
        ),
      };
    }
    return {
      label: tr('建议声明区间', 'Declare range'),
      tone: 'muted',
      detail: tr(
        `当前${p.engine ? `声明 ${p.engine}` : '未声明 engines.dsh'}，宿主升级时易出现兼容告警；验证后建议在 package.json 补齐 "engines": { "dsh": ">=0.3.0-rc.1 <0.4.0-0" }。`,
        `Currently ${p.engine ? p.engine : 'undeclared'}. After verification, declare "engines": { "dsh": ">=0.3.0-rc.1 <0.4.0-0" }.`,
      ),
    };
  }
  function deliveryAdvice(p) {
    if (!p.npm) {
      return {
        label: tr('仅 GitHub', 'GH-only'),
        tone: 'amber',
        detail: tr('未发布 npm 包，暂时无法统计 npmmirror 下载与进入标准包市场索引。', 'No npm package yet; excluded from npmmirror metrics and standard catalog.'),
      };
    }
    const visThreshold = DATA.visibility?.threshold ?? 500;
    if (p.dlMirror >= visThreshold) {
      return {
        label: tr(`达 ≥${fmt(visThreshold)} 活跃线`, `≥${fmt(visThreshold)} Active`),
        tone: 'green',
        detail: tr(
          `位于全网约前 ${pct(DATA.visibility?.effective_plugins_pct)} 的有效活跃 npm 包队列，已明显高于 60–94 同步底数。`,
          `Inside the top ~${pct(DATA.visibility?.effective_plugins_pct)} active npm tier, clearly above the 60–94 sync baseline.`,
        ),
      };
    }
    return {
      label: tr(`底数区 (<${fmt(visThreshold)})`, `Baseline (<${fmt(visThreshold)})`),
      tone: 'muted',
      detail: tr(
        `当前 30d npmmirror 为 ${p.dlMirror >= 0 ? fmt(p.dlMirror) : '—'}（各上架时长中位数 60–94 属镜像同步底数），建议结合红蓝海差异化定位提升首次装机。`,
        `Current 30d npmmirror is ${p.dlMirror >= 0 ? fmt(p.dlMirror) : '—'} (60–94 median reflects sync baseline). Differentiating into underserved niches improves discovery.`,
      ),
    };
  }
  function getArchetypePresets() {
    if (coord.status !== 'ready') return [];
    const pick = (preferredKeys, fallbackFn) => {
      for (const raw of preferredKeys) {
        const k = raw.toLowerCase();
        if (coord.byKey.has(k)) return coord.byKey.get(k);
      }
      return coord.items
        .filter(fallbackFn)
        .sort((a, b) => b.dlMirror - a.dlMirror || b.stars - a.stars)[0] || null;
    };
    const defs = [
      { id: 'red-usage', zh: '红海突围', en: 'Red Breakout', item: pick(['kenz1117/dsh-ui-usage-billing'], (it) => it.cat === 'usage') },
      { id: 'blue-agi', zh: '蓝海领跑', en: 'Blue Leader', item: pick(['michengai/dsh-pua'], (it) => it.cat === 'agi') },
      { id: 'uw-remote', zh: '水下高装', en: 'High-Mirror', item: pick(['wnluo/dsh-mobile-plugin', 'iasiv5/dsh-m'], (it) => it.cat === 'remote' || it.cat === 'market') },
      { id: 'gh-only', zh: '待发 npm', en: 'Pre-npm', item: pick(['qingyuna/answer-me-with-html'], (it) => !it.npm && it.stars >= 20) },
    ];
    const seen = new Set();
    return defs
      .filter((d) => d.item && !seen.has(d.item.key) && (seen.add(d.item.key), true))
      .map((d) => ({ id: d.id, prefix: tr(d.zh, d.en), key: d.item.key, item: d.item }));
  }
  function getSamplePool() {
    const preferred = [
      'kenz1117/dsh-ui-usage-billing',
      'michengai/dsh-pua',
      'wnluo/dsh-mobile-plugin',
      'qingyuna/answer-me-with-html',
      'microqian2th/dsh-codex-effort-slider',
      'furongjun-1999/dsh-memory',
      'iasiv5/dsh-m',
      'ranxianglei/billion-context',
      'omdsh-dev/dsh-mnemon',
      'regrevia/dsh-fast-mode',
      'yinkaiyu/chat-in-dsh',
      'drscrewdriver/dsh-prime-memory',
      'stardustlc666/dsh-ppt',
      'hsiangnianian/dsh-auto-continue',
      'chenkezhen480/dsh-world',
      'lhuans/dsh-genui',
    ];
    const pool = preferred.filter((k) => coord.byKey.has(k));
    if (!pool.length) {
      return coord.items
        .filter((it) => it.dlMirror >= 500 || it.stars >= 50)
        .slice(0, 12)
        .map((it) => it.key);
    }
    return pool;
  }
  function shuffleSampleKey(currentKey) {
    const pool = getSamplePool();
    if (!pool.length) return null;
    if (pool.length === 1) return pool[0];
    const others = pool.filter((k) => k !== currentKey);
    return others[Math.floor(Math.random() * others.length)];
  }
  function resolvePeerKey(peer) {
    if (peer.key && coord.byKey.has(peer.key.toLowerCase())) return peer.key.toLowerCase();
    const rawCombo = `${String(peer.owner || '').trim().toLowerCase()}/${String(peer.raw_name || peer.name || '').trim().toLowerCase()}`;
    if (coord.byKey.has(rawCombo)) return rawCombo;
    const ownerIndices = coord.ownerIndex.get(String(peer.owner || '').trim().toLowerCase()) || [];
    const targetName = String(peer.name || '').trim().toLowerCase();
    const foundIdx = ownerIndices.find((idx) => {
      const it = coord.items[idx];
      return it.npmLower === targetName || it.nameLower === targetName;
    });
    return foundIdx !== undefined ? coord.items[foundIdx].key : null;
  }
  function buildDshPrompt(p) {
    const catObj = catLookup.get(p.cat) || {};
    const [ocLabel] = oceanMeta(catObj.ocean_tier);
    const gm = rankStats(p.dlMirror, coord.gMirror);
    const cm = rankStats(p.dlMirror, coord.catMirror[p.catIdx] || []);
    const gs = rankStats(p.stars, coord.gStars);
    const cs = rankStats(p.stars, coord.catStars[p.catIdx] || []);
    const visThreshold = DATA.visibility?.threshold ?? 500;
    const lad = p.dlMirror >= 0
      ? stepUpLadder5(p.dlMirror, coord.catMirror[p.catIdx] || [], visThreshold)
      : stepUpLadder5(p.stars, coord.catStars[p.catIdx] || [], 10);
    const peers = (catObj.top_exemplars || [])
      .slice(0, 4)
      .map((x, i) => `  ${i + 1}. ${x.name} (@${x.owner}, Mirror ${fmt(x.downloads_mirror)}, ★${fmt(x.stars)}) — ${x.desc_zh || x.desc_en || '无简介'}`)
      .join('\n');
    const blueCats = (DATA.blue_ocean_guide?.blue_categories || [])
      .slice(0, 3)
      .map((b) => `${b.category} (${fmt(b.count)} 款, 去 Top3 ${ratio(b.ratio_mirror_ex_top3)})`)
      .join('；');
    const blueSc = (DATA.blue_ocean_guide?.underserved_scenarios || [])
      .slice(0, 4)
      .map((s) => `${s.label_zh} (${pct(s.supply_pct)})`)
      .join('、');
    const compat = compatAdvice(p);
    return [
      `我正在使用 DeepSeek Harness 优化我的插件（或选题），以下是 DSH Ecosystem Observatory（快照 ${meta.snapshot_date}，全网 ${fmt(f.community_total)} 款）导出的客观数据，请结合这些事实（如当前在插件源码目录，请先读 package.json 和 README.md）帮我深挖差异化细分切口：`,
      '',
      `【我的插件现状】`,
      `- 插件：${p.display}（@${p.owner}）${p.version ? ` v${p.version}` : ''}`,
      `- 分发与兼容：${p.npm ? '已发 npm' : '仅 GitHub（未发 npm）'} ｜ ${compat.label}${p.engine ? ` (${p.engine})` : ''}`,
      `- 绝对数据：30d npmmirror ${p.dlMirror >= 0 ? fmt(p.dlMirror) : '无'} / 总下载 ${p.dlRaw >= 0 ? fmt(p.dlRaw) : '无'} / GitHub Stars ${fmt(p.stars)}`,
      `- 相对坐标：${gm ? `全网镜像 Top ${gm.topPct}% (#${gm.rank}/${gm.total})、类目内镜像 Top ${cm.topPct}% (#${cm.rank}/${cm.total})、` : ''}全网星标 Top ${gs?.topPct ?? '—'}%、类目内星标 Top ${cs?.topPct ?? '—'}%`,
      `- 晋级阶梯：${ladderText(lad, p.cat, p.dlMirror >= 0 ? '镜像下载' : 'Stars', p.dlMirror >= 0)}`,
      '',
      `【所属赛道「${p.cat}」供需底牌】`,
      `- 定位：${ocLabel}（供给 ${fmt(catObj.count)} 款，占全网 ${pct(catObj.supply_pct)}${catObj.active_500_pct != null ? `，≥500 达标率 ${pct(catObj.active_500_pct)}` : ''}）`,
      `- 镜像供需比：总体 ${ratio(catObj.ratio_mirror)}，去掉前 3 名后 ${ratio(catObj.ratio_mirror_ex_top3)}，Top1 占类目 ${pct(catObj.top1_mirror_share_pct, 1)}`,
      `- 同赛道头部代表样本：\n${peers || '  （暂无）'}`,
      '',
      `【全网蓝海缺口参考】`,
      `- 高缺口韧性蓝海类目：${blueCats || '（暂无）'}`,
      `- 低饱和大众场景：${blueSc || '（暂无）'}`,
      '',
      `【请给我 3 份具体可落地的建议】`,
      `1. 对比上述头部样本，指出我所在赛道「${p.cat}」已经被做烂的功能 vs 仍未被满足的细分微切口；`,
      `2. 如果保持现有核心能力，如何向「${(DATA.blue_ocean_guide?.underserved_scenarios || [])[0]?.label_zh || '低饱和'} / ${blueCats.split(' ')[0] || '蓝海'}」等高缺口场景嫁接，做成更轻量或更垂直的差异化版本；`,
      `3. 给出接下来 7 天优先级最高的 3 个动作（含兼容区间 >=0.3.0-rc.1 <0.4.0-0 与分发/文档改进）。`,
    ].join('\n');
  }
  async function copyTextSafe(text) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }
  function compatMeta(code) {
    const map = {
      explicit_03x: [tr('支持 0.3.x', '0.3.x Ready'), 'is-ok'],
      open_legacy: [tr('开放旧区间', 'Open legacy'), 'is-open'],
      capped_below_03: [tr('上限 <0.3.0', 'Cap <0.3.0'), 'is-cap'],
      undeclared: [tr('未声明区间', 'Undeclared'), 'is-muted'],
      gh_only: [ghOnly(), 'is-muted'],
      other_or_unparsed: [tr('其他区间', 'Other range'), 'is-muted'],
    };
    return map[code] || map.undeclared;
  }
  function pluginSeries(p) {
    const pts = [];
    if (Array.isArray(p.hist)) {
      for (const h of p.hist) {
        const d = coord.dates[h[0]];
        if (d) pts.push({ dateIdx: h[0], date: d, stars: h[1], mirror: h[2], raw: h[3] });
      }
    }
    const latestDate = coord.dates[coord.latestDateIdx] || meta.snapshot_date;
    pts.push({
      dateIdx: coord.latestDateIdx,
      date: latestDate,
      stars: p.stars,
      mirror: p.dlMirror,
      raw: p.dlRaw,
    });
    pts.sort((a, b) => a.date.localeCompare(b.date));
    return pts;
  }
  function signedDelta(n) {
    if (!Number.isFinite(n)) return '—';
    return (n > 0 ? '+' : n < 0 ? '−' : '±') + fmt(Math.abs(n));
  }
  function pluginMetricDelta(p, metric) {
    const pts = pluginSeries(p).filter((pt) => Number.isFinite(pt[metric]) && pt[metric] >= 0);
    if (pts.length < 2) return null;
    const prev = pts[pts.length - 2];
    const curr = pts[pts.length - 1];
    return { ref: prev.date.slice(5), diff: curr[metric] - prev[metric] };
  }
  function pluginDeltaText(p) {
    const pts = pluginSeries(p);
    if (pts.length < 2) return tr('首日基线', 'Day 1 baseline');
    const prev = pts[pts.length - 2];
    const curr = pts[pts.length - 1];
    const parts = [];
    if (prev.mirror >= 0 && curr.mirror >= 0) parts.push(`M ${signedDelta(curr.mirror - prev.mirror)}`);
    if (prev.stars >= 0 && curr.stars >= 0) parts.push(`★ ${signedDelta(curr.stars - prev.stars)}`);
    return `${tr('较', 'vs')} ${prev.date.slice(5)} · ${parts.join(' · ')}`;
  }
  function subseqScore(query, target) {
    let qi = 0,
      first = -1,
      last = -1;
    for (let ti = 0; ti < target.length && qi < query.length; ti++) {
      if (target[ti] === query[qi]) {
        if (first < 0) first = ti;
        last = ti;
        qi++;
      }
    }
    if (qi < query.length) return 0;
    const span = Math.max(query.length, last - first + 1);
    return 140 + Math.round((query.length / span) * 60);
  }
  function searchCoord(rawQuery, limit = 12) {
    const raw = rawQuery.trim().toLowerCase();
    if (!raw || coord.status !== 'ready') return { results: [], author: null };
    const atMode = raw.startsWith('@');
    const clean = atMode ? raw.slice(1).trim() : raw;
    if (!clean) return { results: [], author: null };
    const tokens = clean.split(/\s+/).filter(Boolean);
    const hits = [];
    let bestAuthor = null;
    if (tokens.length === 1) {
      const exactList = coord.ownerIndex.get(tokens[0]);
      const minCount = atMode ? 1 : 2;
      if (exactList && exactList.length >= minCount) {
        bestAuthor = { owner: coord.items[exactList[0]].owner, count: exactList.length };
      } else if (tokens[0].length >= 2) {
        let bestCount = 0;
        for (const [ow, list] of coord.ownerIndex.entries()) {
          if (list.length >= minCount && ow.startsWith(tokens[0]) && list.length > bestCount) {
            bestCount = list.length;
            bestAuthor = { owner: coord.items[list[0]].owner, count: list.length };
          }
        }
      }
    }
    for (let i = 0; i < coord.items.length; i++) {
      const p = coord.items[i];
      let score = 0;
      if (atMode) {
        const ownerToken = tokens[0];
        const rest = tokens.slice(1).join(' ');
        if (p.ownerLower === ownerToken) score = 900;
        else if (p.ownerLower.startsWith(ownerToken)) score = 680;
        else if (p.ownerLower.includes(ownerToken)) score = 420;
        else continue;
        if (rest) {
          if (p.nameLower.includes(rest) || p.npmLower.includes(rest)) score += 220;
          else continue;
        }
      } else if (tokens.length > 1) {
        const hay = `${p.nameLower} ${p.npmLower} ${p.ownerLower} ${p.catLower}`;
        if (!tokens.every((t) => hay.includes(t))) continue;
        score = 520;
        if (p.ownerLower === tokens[0]) score += 160;
      } else {
        const q = tokens[0];
        if (p.nameLower === q || p.npmLower === q || p.key === q) score = 1000;
        else if (p.ownerLower === q) score = 840;
        else if (p.nameLower.startsWith(q) || p.npmLower.startsWith(q)) score = 700;
        else if (p.ownerLower.startsWith(q)) score = 610;
        else if (p.nameLower.includes(q) || p.npmLower.includes(q)) score = 460;
        else if (p.ownerLower.includes(q)) score = 380;
        else if (q.length >= 3) {
          const s1 = subseqScore(q, p.nameLower);
          const s2 = p.npmLower && p.npmLower !== p.nameLower ? subseqScore(q, p.npmLower) : 0;
          score = Math.max(s1, s2);
        }
      }
      if (score > 0) {
        const pop = Math.log10(Math.max(1, p.dlMirror + 1)) * 18 + Math.log10(Math.max(1, p.stars + 1)) * 10;
        hits.push([score + pop, p]);
      }
    }
    hits.sort((a, b) => b[0] - a[0]);
    return { results: hits.slice(0, limit).map((h) => h[1]), author: bestAuthor };
  }
  function creatorDock() {
    const dock = $('creator-dock');
    if (!dock) return;
    const placeholder = tr(
      '搜索插件名、npm 包或 @作者',
      'Search plugin, npm, or @owner',
    );
    dock.innerHTML = `<div class="dock-row">
      <div class="dock-copy">
        <h1 class="dock-headline">${tr('查清插件生态坐标，避开拥挤红海', 'Find your plugin’s coordinates. Avoid crowded tracks.')}</h1>
        <p class="dock-sub">${tr(
          `检索全网 ${fmt(f.community_total)} 款社区收录与 ${fmt(f.market_index_count)} 款 npm 标准包 · 对标赛道水位与供需缺口`,
          `Search ${fmt(f.community_total)} community entries & ${fmt(f.market_index_count)} npm packages · Benchmark track distribution & gaps`,
        )}</p>
      </div>
      <div class="global-search" id="global-search-box">
        <div class="search-wrap">
          ${icon('search')}
          <input type="search" id="global-search-input" aria-keyshortcuts="/" autocomplete="off" spellcheck="false"
            placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}"
            aria-expanded="${state.dropOpen}" aria-controls="global-search-drop">
          <kbd class="kbd-hint" id="global-kbd-hint" title="${tr('按 / 聚焦搜索', 'Press / to search')}"${state.globalQuery ? ' hidden' : ''}>/</kbd>
        </div>
        <div class="search-drop" id="global-search-drop" role="listbox" ${state.dropOpen ? '' : 'hidden'}></div>
      </div>
    </div>
    <div class="watchlist-area" id="watchlist-area"></div>`;
    const input = $('global-search-input');
    input.value = state.globalQuery;
    input.oninput = (e) => {
      state.globalQuery = e.target.value;
      state.dropIdx = 0;
      state.dropOpen = true;
      $('global-kbd-hint').hidden = Boolean(state.globalQuery);
      renderSearchDrop();
    };
    input.onfocus = () => {
      $('global-kbd-hint').hidden = true;
      state.dropOpen = true;
      renderSearchDrop();
    };
    input.onblur = () => {
      $('global-kbd-hint').hidden = Boolean(state.globalQuery);
    };
    renderSearchDrop();
    renderWatchlist();
  }
  function renderSearchDrop() {
    const drop = $('global-search-drop');
    const input = $('global-search-input');
    if (!drop) return;
    if (!state.dropOpen) {
      drop.hidden = true;
      input?.setAttribute('aria-expanded', 'false');
      return;
    }
    drop.hidden = false;
    input?.setAttribute('aria-expanded', 'true');
    if (coord.status !== 'ready') {
      drop.innerHTML = `<div class="drop-empty">${tr('正在解压全量索引…', 'Decoding index…')}</div>`;
      return;
    }
    const qEmpty = !state.globalQuery.trim();
    let results, author;
    if (qEmpty) {
      results = getSamplePool().slice(0, 8).map((k) => coord.byKey.get(k)).filter(Boolean);
      author = null;
    } else {
      ({ results, author } = searchCoord(state.globalQuery, 12));
    }
    coord.lastResults = results;
    coord.lastAuthor = author;
    if (state.dropIdx >= results.length) state.dropIdx = 0;
    if (!results.length) {
      drop.innerHTML = `<div class="drop-empty">${tr('未找到匹配的插件或作者', 'No matching plugins or owners')}</div>`;
      return;
    }
    const capSuffix = author && author.count > MAX_WATCH ? ` (${tr(`前 ${MAX_WATCH}`, `top ${MAX_WATCH}`)})` : '';
    const headBar = qEmpty
      ? `<div class="drop-item-empty-hint">${tr('代表性样本 · 输入包名或 @GitHub名 即可一键认领名下全部插件', 'Sample plugins · Type any package or @owner to claim all')}</div>`
      : author
        ? `<div class="drop-head"><span>${tr('匹配作者', 'Matched')} <code>@${esc(author.owner)}</code> · ${fmt(author.count)} ${tr('款', 'plugins')}</span>
            <div class="drop-head-actions">
              <button type="button" class="btn-primary btn-xs" data-watch-owner="${esc(author.owner)}">${icon('bookmarkFill')} ${tr(`一键订阅 @${author.owner} 全部 ${author.count} 款`, `Watch all ${author.count} by @${author.owner}`)}${esc(capSuffix)}</button>
              <button type="button" class="btn-ghost" data-search-owner="${esc(author.owner)}">${tr('仅看该作者', 'Filter owner')}</button>
            </div></div>`
        : '';
    drop.innerHTML =
      headBar +
      results
        .map((p, idx) => {
          const [cLabel, cCls] = compatMeta(p.compat);
          const watched = isWatched(p.key);
          const mRank = rankStats(p.dlMirror, coord.gMirror);
          const sRank = rankStats(p.stars, coord.gStars);
          const rankLine = mRank
            ? `M ${fmt(p.dlMirror)} · Top ${mRank.topPct}%`
            : `${ghOnly()} · ★ ${fmt(p.stars)}${sRank ? ` (Top ${sRank.topPct}%)` : ''}`;
          return `<div class="drop-item${idx === state.dropIdx ? ' active' : ''}" role="option" aria-selected="${idx === state.dropIdx}" data-open-coord="${esc(p.key)}">
            <div>
              <div class="drop-name"><span>${esc(p.display)}</span>${p.isMono ? `<span class="tag">Mono</span>` : ''}</div>
              <div class="drop-sub">@${esc(p.owner)} · ${esc(p.cat)} · <span class="pill-compat ${cCls}">${esc(cLabel)}</span></div>
            </div>
            <div class="drop-metrics"><div>${esc(rankLine)}</div><small>★ ${fmt(p.stars)}${p.version ? ` · v${esc(p.version)}` : ''}</small></div>
            <button type="button" class="watch-mini${watched ? ' watched' : ''}" data-watch-key="${esc(p.key)}" aria-label="${esc(watched ? tr('取消订阅', 'Unwatch') : tr('订阅追踪', 'Watch'))}" title="${esc(watched ? tr('取消订阅', 'Unwatch') : tr('订阅追踪', 'Watch'))}">${icon(watched ? 'bookmarkFill' : 'bookmark')}</button>
          </div>`;
        })
        .join('');
  }
  function renderWatchlist() {
    const area = $('watchlist-area');
    if (!area) return;
    const valid = coord.watchlist.map((k) => coord.byKey.get(k)).filter(Boolean);
    if (coord.status === 'ready' && valid.length !== coord.watchlist.length) {
      coord.watchlist = valid.map((p) => p.key);
      saveWatchlist();
    }
    if (!valid.length) {
      const presets = getArchetypePresets();
      area.innerHTML = `<div class="sample-pill-bar">
        <div class="sample-pills" role="tablist" aria-label="${esc(tr('典型样本', 'Sample archetypes'))}">
          <span class="sample-label">${tr('典型样本：', 'Samples:')}</span>
          ${presets.length
            ? presets
                .map((pr) => {
                  const isAct = pr.key === state.activeKey;
                  return `<button type="button" role="tab" aria-selected="${isAct}" class="sample-pill${isAct ? ' is-active' : ''}" data-select-plugin="${esc(pr.key)}">${esc(pr.prefix)} · <code>${esc(pr.item.display.replace(/^@[^/]+\//, ''))}</code></button>`;
                })
                .join('')
            : `<small>${tr('正在准备样本…', 'Loading samples…')}</small>`}
        </div>
        <button type="button" id="btn-shuffle-sample" class="btn-ghost">${icon('shuffle')} ${tr('随机换一款', 'Shuffle')}</button>
      </div>`;
      return;
    }
    const visThreshold = DATA.visibility?.threshold ?? 500;
    let mirrorSum = 0, mirrorTracked = 0, mirrorDelta = 0, mirrorDeltaCount = 0;
    let starsSum = 0, starsDelta = 0, starsDeltaCount = 0;
    let activeCount = 0, compatCount = 0;
    for (const p of valid) {
      if (p.dlMirror >= 0) {
        mirrorSum += p.dlMirror;
        mirrorTracked += 1;
        if (p.dlMirror >= visThreshold) activeCount += 1;
        const dm = pluginMetricDelta(p, 'mirror');
        if (dm) { mirrorDelta += dm.diff; mirrorDeltaCount += 1; }
      }
      if (p.stars >= 0) {
        starsSum += p.stars;
        const ds = pluginMetricDelta(p, 'stars');
        if (ds) { starsDelta += ds.diff; starsDeltaCount += 1; }
      }
      if (p.compat === 'explicit_03x') compatCount += 1;
    }
    const mDeltaStr = mirrorDeltaCount ? `<small class="${mirrorDelta > 0 ? 'teal' : ''}">${signedDelta(mirrorDelta)}</small>` : '';
    const sDeltaStr = starsDeltaCount ? `<small class="${starsDelta > 0 ? 'teal' : ''}">${signedDelta(starsDelta)}</small>` : '';
    const WATCH_PREVIEW = 8;
    const hasOverflow = valid.length > WATCH_PREVIEW;
    const shownWatch = hasOverflow && !state.watchExpanded ? valid.slice(0, WATCH_PREVIEW) : valid;
    const hiddenCount = valid.length - shownWatch.length;
    area.innerHTML = `<div class="portfolio-rollup">
      <div class="rollup-stats">
        <span class="rollup-cell">${tr('已订阅', 'Watched')} <b>${valid.length}</b> ${tr('款', '')}</span>
        <span class="rollup-sep" aria-hidden="true"></span>
        <span class="rollup-cell">${tr('30d 镜像', '30d Mirror')} <b>${mirrorTracked ? fmt(mirrorSum) : '—'}</b> ${mDeltaStr}</span>
        <span class="rollup-sep" aria-hidden="true"></span>
        <span class="rollup-cell">${tr('星标', 'Stars')} <b>${fmt(starsSum)}</b> ${sDeltaStr}</span>
        <span class="rollup-sep" aria-hidden="true"></span>
        <span class="rollup-cell">≥${fmt(visThreshold)} ${tr('活跃', 'active')} <b class="${activeCount ? 'green' : ''}">${activeCount}/${valid.length}</b></span>
        <span class="rollup-sep" aria-hidden="true"></span>
        <span class="rollup-cell">0.3.x <b class="${compatCount ? 'green' : ''}">${compatCount}/${valid.length}</b></span>
      </div>
      <div class="row" style="gap:4px">
        <button type="button" id="btn-focus-my-plugin" class="btn-ghost">${tr('+ 添加插件', '+ Add')}</button>
        <button type="button" class="btn-ghost" data-open-random="1">${icon('shuffle')} ${tr('随机试看', 'Random')}</button>
        <button type="button" class="btn-ghost" id="btn-clear-watch">${tr('清空', 'Clear')}</button>
      </div>
    </div>
    <div class="watch-grid">${shownWatch
      .map((p) => {
        const catObj = catLookup.get(p.cat) || {};
        const [, , ocShort, ocColor] = oceanMeta(catObj.ocean_tier);
        const gm = rankStats(p.dlMirror, coord.gMirror);
        const isSel = p.key === state.activeKey;
        return `<article class="watch-tile${isSel ? ' is-selected' : ''}" tabindex="0" data-select-plugin="${esc(p.key)}">
          <div class="watch-tile-top">
            <div class="watch-tile-name">${esc(p.display)}</div>
            <button type="button" class="watch-unpin" data-watch-key="${esc(p.key)}" aria-label="${esc(tr('取消订阅', 'Unwatch'))}" title="${esc(tr('取消订阅', 'Unwatch'))}">${icon('close')}</button>
          </div>
          <div class="watch-track-dot"><span class="dot-mark" style="background:${ocColor}"></span><span>${esc(ocShort)} · ${esc(p.cat)}</span></div>
          <div class="watch-tile-nums">
            <span>${tr('镜像', 'M')} <b>${p.dlMirror >= 0 ? fmt(p.dlMirror) : '—'}</b>${gm ? ` · ${gm.topPct}%` : ''}</span>
            <span>★ <b>${fmt(p.stars)}</b></span>
          </div>
          <div class="watch-tile-delta">${esc(pluginDeltaText(p))}</div>
        </article>`;
      })
      .join('')}</div>
    ${hasOverflow
      ? `<div class="watch-expand-bar"><button type="button" id="btn-toggle-watch-expand" class="watch-expand-btn" aria-expanded="${state.watchExpanded}">${state.watchExpanded
          ? `${icon('arrowUp')} ${tr(`收起至前 ${WATCH_PREVIEW} 款`, `Collapse to first ${WATCH_PREVIEW}`)}`
          : `${icon('arrowDown')} ${tr(`展开全部 ${valid.length} 款（还有 ${hiddenCount} 款）`, `Show all ${valid.length} (${hiddenCount} more)`)}`}</button></div>`
      : ''}`;
  }
  function updateWorkbenchWatchButtons() {
    const p = state.activeKey ? coord.byKey.get(state.activeKey) : null;
    if (!p) return;
    const watched = isWatched(p.key);
    const btn = $('btn-wb-watch');
    if (btn) {
      btn.classList.toggle('is-watched', watched);
      btn.innerHTML = `${icon(watched ? 'bookmarkFill' : 'bookmark')} ${watched ? tr('已订阅', 'Watching') : tr('订阅追踪', 'Watch')}`;
    }
    const statusPill = $('wb-status-pill');
    if (statusPill) {
      statusPill.className = `status-pill ${watched ? 'is-green' : 'is-blue'}`;
      statusPill.innerHTML = `<span class="dot-mark"></span>${watched ? tr('已订阅追踪', 'Watched') : tr('示例预览', 'Sample preview')}`;
    }
  }

  function renderDistributionSvg(p, containerWidth = 680) {
    const isMirror = p.dlMirror >= 0;
    const values = isMirror ? (coord.catMirror[p.catIdx] || []) : (coord.catStars[p.catIdx] || []);
    const pVal = isMirror ? p.dlMirror : p.stars;
    if (!values.length) {
      return `<div class="wb-trend-empty">${tr('暂无该类目分布样本。', 'No distribution data for this category.')}</div>`;
    }
    const defs = isMirror
      ? [
          { label: '<100', sub: tr('底数区', 'Baseline'), test: (v) => v < 100 },
          { label: '100–499', sub: tr('爬坡区', 'Climbing'), test: (v) => v >= 100 && v < 500 },
          { label: '500–1.9k', sub: tr('有效区', 'Active'), test: (v) => v >= 500 && v < 2000 },
          { label: '2k–9.9k', sub: tr('成长区', 'Growth'), test: (v) => v >= 2000 && v < 10000 },
          { label: '10k+', sub: tr('头部区', 'Leaders'), test: (v) => v >= 10000 },
        ]
      : [
          { label: '0 ★', sub: tr('零星标', 'Zero'), test: (v) => v === 0 },
          { label: '1–9 ★', sub: tr('起步', 'Early'), test: (v) => v >= 1 && v < 10 },
          { label: '10–49 ★', sub: tr('可见', 'Visible'), test: (v) => v >= 10 && v < 50 },
          { label: '50–199 ★', sub: tr('流行', 'Popular'), test: (v) => v >= 50 && v < 200 },
          { label: '200+ ★', sub: tr('头部', 'Leaders'), test: (v) => v >= 200 },
        ];
    const buckets = defs.map((d) => ({ ...d, count: 0 }));
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      const bi = buckets.findIndex((b) => b.test(v));
      if (bi >= 0) buckets[bi].count += 1;
    }
    const activeIdx = Math.max(0, buckets.findIndex((b) => b.test(pVal)));
    const maxCount = Math.max(1, ...buckets.map((b) => b.count));
    const total = values.length;

    const W = Math.max(320, Math.min(720, Math.round(containerWidth || 680)));
    const H = 176;
    const padL = 16, padR = 16, top = 40, bottom = 134;
    const plotW = W - padL - padR;
    const slotW = plotW / buckets.length;
    const barW = Math.min(78, slotW * 0.62);
    const barMaxH = bottom - top;

    let body = `<line x1="${padL}" y1="${bottom}" x2="${W - padR}" y2="${bottom}" stroke="var(--line)" stroke-width="1"/>`;
    // Threshold dashed marker between bucket 1 and 2
    const threshX = padL + slotW * 2;
    const threshLabel = isMirror ? tr('≥500 活跃线', '≥500 Active') : tr('≥10 起步线', '≥10 Starter');
    body += `<line x1="${threshX}" y1="${top - 10}" x2="${threshX}" y2="${bottom}" stroke="var(--signal-teal)" stroke-width="1.2" stroke-dasharray="3 3"/>`;
    body += `<text x="${threshX + 5}" y="${top - 2}" fill="var(--signal-teal)" font-family="var(--mono)" font-size="10.5" font-weight="600">${esc(threshLabel)}</text>`;

    buckets.forEach((b, i) => {
      const cx = padL + slotW * (i + 0.5);
      const bx = cx - barW / 2;
      const h = b.count > 0 ? Math.max(6, (b.count / maxCount) * barMaxH) : 2;
      const by = bottom - h;
      const isAct = i === activeIdx;
      const barFill = isAct ? blue : 'var(--subtle-2)';
      const pctText = pct(share(b.count, total), 0);
      const info = `${p.cat} · ${b.label} (${b.sub})\n${fmt(b.count)} / ${fmt(total)} (${pct(share(b.count, total), 1)})`;
      body += `<g ${tip(info)}>`;
      body += `<rect x="${bx}" y="${by}" width="${barW}" height="${h}" rx="6" fill="${barFill}" stroke="${isAct ? blue : 'var(--line)'}" stroke-width="1"/>`;
      if (!isAct) {
        body += `<text x="${cx}" y="${by - 6}" text-anchor="middle" font-family="var(--mono)" font-size="10.5" fill="var(--muted)">${esc(pctText)}</text>`;
      }
      body += `</g>`;
      body += `<text x="${cx}" y="${bottom + 17}" text-anchor="middle" font-family="var(--mono)" font-size="11" font-weight="${isAct ? '600' : '400'}" fill="${isAct ? ink : muted}">${esc(b.label)}</text>`;
      body += `<text x="${cx}" y="${bottom + 33}" text-anchor="middle" font-size="10.5" fill="${isAct ? blue : muted}">${esc(b.sub)}</text>`;
    });

    // Floating callout pill above active bar (clamped inside viewBox)
    const actB = buckets[activeIdx];
    const actCx = padL + slotW * (activeIdx + 0.5);
    const actH = actB.count > 0 ? Math.max(6, (actB.count / maxCount) * barMaxH) : 2;
    const actTopY = bottom - actH;
    const pillText = isMirror
      ? `${tr('当前', 'You')} · ${fmt(pVal)}`
      : `${tr('当前', 'You')} · ${fmt(pVal)} ★`;
    const pillW = Math.max(76, pillText.length * 7.2 + 20);
    const pillCx = Math.max(padL + pillW / 2, Math.min(W - padR - pillW / 2, actCx));
    const pillY = Math.max(4, actTopY - 30);
    body += `<line x1="${actCx}" y1="${pillY + 21}" x2="${actCx}" y2="${actTopY - 2}" stroke="${ink}" stroke-width="1.2"/>`;
    body += `<rect x="${pillCx - pillW / 2}" y="${pillY}" width="${pillW}" height="21" rx="10.5" fill="${ink}"/>`;
    body += `<text x="${pillCx}" y="${pillY + 14}" text-anchor="middle" font-family="var(--mono)" font-size="10.5" font-weight="600" fill="${sheet}">${esc(pillText)}</text>`;

    const cap = isMirror
      ? tr(`类目「${p.cat}」${fmt(total)} 个有镜像记录的 npm 包分布 · 当前位于 ${actB.label}（${pct(share(actB.count, total), 1)} 同档）`, `${fmt(total)} tracked npm packages in "${p.cat}" · You sit in ${actB.label} (${pct(share(actB.count, total), 1)} share)`)
      : tr(`类目「${p.cat}」${fmt(total)} 个条目的 GitHub 星标分布（纯 GitHub 项目暂按星标分档）`, `${fmt(total)} entries in "${p.cat}" by GitHub Stars (GH-only benchmark)`);
    return `<div class="chart">${svg(W, H, body, tr('类目水位分布', 'Category distribution'))}</div><small>${esc(cap)}</small>`;
  }

  function renderTrendSvg(p, metric, containerWidth = 680) {
    const pts = pluginSeries(p)
      .map((pt) => ({ date: pt.date, val: pt[metric] }))
      .filter((pt) => Number.isFinite(pt.val) && pt.val >= 0);
    if (!pts.length) {
      return `<div class="wb-trend-empty">${tr('该插件未发布 npm 包或暂无此维度下载记录。', 'No npm download record available for this metric.')}</div>`;
    }
    if (pts.length === 1) {
      const only = pts[0];
      return `<div class="wb-trend-empty"><code>${esc(only.date)}</code> · <strong>${fmt(only.val)}</strong> — ${tr('当前为首日基线快照；后续每日刷新自动绘制真实跨日折线（零插值）。', 'Day-1 baseline snapshot. Real multi-day lines plot automatically after subsequent daily runs (zero interpolation).')}</div>`;
    }
    const vals = pts.map((pt) => pt.val);
    let lo = Math.min(...vals),
      hi = Math.max(...vals);
    if (lo === hi) {
      lo = Math.max(0, lo - Math.max(1, Math.round(lo * 0.2)));
      hi = hi + Math.max(2, Math.round(hi * 0.2));
    } else {
      const pad = Math.max(1, (hi - lo) * 0.16);
      lo = Math.max(0, Math.floor(lo - pad));
      hi = Math.ceil(hi + pad);
    }
    const maxTickLen = Math.max(
      ...[0, 1 / 3, 2 / 3, 1].map((t) => fmt(Math.round(lo + t * (hi - lo))).length),
    );
    const W = Math.max(320, Math.min(720, Math.round(containerWidth || 680))),
      H = 176,
      left = Math.max(62, Math.ceil(maxTickLen * 7.8 + 18)),
      right = W - 26,
      top = 24,
      bottom = 140;
    const spanX = right - left,
      spanY = bottom - top;
    const startD = day(pts[0].date),
      endD = day(pts[pts.length - 1].date);
    const x = (d) => left + (spanX * (day(d) - startD)) / Math.max(1, endD - startD);
    const y = (v) => bottom - (spanY * (v - lo)) / Math.max(1, hi - lo);
    const col = metric === 'mirror' ? teal : blue;
    let body = `<defs><pattern id="wbGapHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="${muted}" stroke-opacity=".18" stroke-width="2"/></pattern></defs>`;
    body += ticks(3, (t) => {
      const gy = bottom - t * spanY;
      return line(left, gy, right, gy, 'var(--line-soft)') + text(left - 8, gy + 4, fmt(Math.round(lo + t * (hi - lo))), 'end');
    });
    let segs = '';
    let hasGap = false;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i];
      const x1 = x(a.date),
        x2 = x(b.date),
        y1 = y(a.val),
        y2 = y(b.val);
      const diff = day(b.date) - day(a.date);
      if (diff === 1) {
        body += `<path d="M${x1},${y1} L${x2},${y2} L${x2},${bottom} L${x1},${bottom} Z" fill="${col}" fill-opacity="0.06"/>`;
        segs += line(x1, y1, x2, y2, col, 2.2);
      } else {
        hasGap = true;
        body += `<rect x="${x1}" y="${top}" width="${Math.max(0, x2 - x1)}" height="${spanY}" fill="url(#wbGapHatch)"/>`;
        segs += line(x1, y1, x2, y2, muted, 1.4, '5 5');
      }
    }
    body += segs;
    pts.forEach((pt, idx) => {
      const cx = x(pt.date),
        cy = y(pt.val);
      const isEnd = idx === 0 || idx === pts.length - 1;
      body += `<circle cx="${cx}" cy="${cy}" r="${isEnd ? 4.5 : 3}" fill="${col}" stroke="${sheet}" stroke-width="1.6" ${tip(`${pt.date} · ${fmt(pt.val)}`)}/>`;
      if (isEnd) {
        body += text(cx, Math.max(15, cy - 10), fmt(pt.val), idx === 0 ? 'start' : 'end', 'direct');
        body += text(cx, bottom + 20, pt.date.slice(5), idx === 0 ? 'start' : 'end');
      }
    });
    const caption = hasGap
      ? tr('实线仅连接连续日测，斜纹虚线为未测空窗（零插值）。', 'Solid lines join consecutive days only; hatched/dashed marks unmeasured gaps (zero interpolation).')
      : tr('连续每日快照真实观测（零插值）。', 'Consecutive daily snapshot observations (zero interpolation).');
    return `<div class="chart">${svg(W, H, body, tr('历史趋势', 'Historical trend'))}</div><small>${esc(caption)}</small>`;
  }

  function renderWorkbenchViz() {
    const box = $('wb-viz-box');
    const p = state.activeKey ? coord.byKey.get(state.activeKey) : null;
    if (!box || !p) return;
    const cw = Math.max(320, Math.min(720, box.clientWidth || 680));
    const tabs = {
      dist: tr('类目水位分布', 'Distribution'),
      mirror: tr('走势 · npmmirror', 'Trend · Mirror'),
      stars: tr('走势 · 星标', 'Trend · Stars'),
      raw: tr('走势 · 总下载', 'Trend · Raw'),
    };
    const chartHtml = state.wbviz === 'dist'
      ? renderDistributionSvg(p, cw)
      : renderTrendSvg(p, state.wbviz, cw);
    box.innerHTML = `<div class="viz-head">
      <strong>${state.wbviz === 'dist' ? tr(`${p.cat} 赛道水位分布`, `${p.cat} Track Distribution`) : tr('真实跨日快照走势', 'Snapshot Trend')}</strong>
      ${seg('wbviz', tabs, 'wb-viz-seg')}
    </div>
    <div id="wb-chart-canvas">${chartHtml}</div>`;
  }

  function renderMilestoneRail(ladder, cat, metricLabel, isMirror, secondarySummary) {
    if (!ladder) {
      return `<div class="milestone-wrap"><div class="milestone-callout">${tr('发布 npm 包后自动开启 5 级镜像晋级里程碑', 'Publish an npm package to unlock the 5-rung mirror milestone')}</div></div>`;
    }
    const reachedCount = ladder.rungs.filter((r) => r.reached).length;
    const progressPct = reachedCount <= 1 ? 0 : ((reachedCount - 1) / 4) * 100;
    const nodesHtml = ladder.rungs
      .map((r) => {
        const isNext = r.id === ladder.nextTier;
        const cls = r.reached ? 'is-done' : isNext ? 'is-next' : '';
        return `<div class="ms-node ${cls}">
          ${isNext ? `<span class="ms-gap">+${fmt(ladder.gap)}</span>` : ''}
          <div class="ms-circle">${r.reached ? icon('check') : ''}</div>
          <div class="ms-label">${esc(rungLabel(r.id, isMirror))}</div>
          <div class="ms-thresh">${fmt(r.threshold)}</div>
        </div>`;
      })
      .join('');
    return `<div class="milestone-wrap">
      <div class="milestone-head">
        <strong>${tr(`晋级里程碑 · ${cat}`, `Milestone Track · ${cat}`)}</strong>
        <span class="milestone-callout${ladder.nextTier === 'leader' ? ' is-leader' : ''}">${esc(ladderText(ladder, cat, metricLabel, isMirror))}</span>
      </div>
      <div class="milestone-rail">
        <div class="rail-track" aria-hidden="true"><div class="rail-progress" style="--rail-p:${progressPct}%"></div></div>
        ${nodesHtml}
      </div>
      <div class="milestone-sec">${esc(secondarySummary)}</div>
    </div>`;
  }

  function renderPluginWorkbench(animate = false) {
    const wb = $('plugin-workbench');
    if (!wb) return;
    if (coord.status === 'loading') {
      wb.innerHTML = `<div class="wb-head"><div class="wb-id"><span class="status-pill"><span class="dot-mark"></span>${tr('正在加载索引…', 'Decoding index…')}</span></div></div>`;
      return;
    }
    if (coord.status === 'error') {
      wb.innerHTML = `<div class="wb-head"><div class="wb-id"><span class="status-pill is-amber"><span class="dot-mark"></span>${tr('离线索引加载失败', 'Index unavailable')}</span></div></div>`;
      return;
    }
    const p = state.activeKey ? coord.byKey.get(state.activeKey) : null;
    if (!p) return;

    if (animate) {
      wb.classList.remove('is-refreshing');
      void wb.offsetWidth;
      wb.classList.add('is-refreshing');
    }

    const watched = isWatched(p.key);
    const [cLabel, cCls] = compatMeta(p.compat);
    const catObj = catLookup.get(p.cat) || {};
    const [ocLabel, ocCls] = oceanMeta(catObj.ocean_tier);
    const visThreshold = DATA.visibility?.threshold ?? 500;
    const gm = rankStats(p.dlMirror, coord.gMirror);
    const cm = rankStats(p.dlMirror, coord.catMirror[p.catIdx] || []);
    const gs = rankStats(p.stars, coord.gStars);
    const cs = rankStats(p.stars, coord.catStars[p.catIdx] || []);
    const ladMirror = stepUpLadder5(p.dlMirror, coord.catMirror[p.catIdx] || [], visThreshold);
    const ladStars = stepUpLadder5(p.stars, coord.catStars[p.catIdx] || [], 10);
    const useMirrorLadder = Boolean(ladMirror);
    const primaryLadder = useMirrorLadder ? ladMirror : ladStars;
    const secondarySummary = useMirrorLadder
      ? `${tr('星标阶梯参考：', 'Stars ladder: ')}${ladderText(ladStars, p.cat, 'Stars', false)}`
      : tr('纯 GitHub 项目暂按星标分档；发布 npm 包后可追踪 30d npmmirror。', 'GH-only repo ranked by Stars; publish to npm to unlock 30d npmmirror.');
    const mirrorShare = p.dlMirror >= 0 && p.dlRaw > 0 ? pct(share(p.dlMirror, p.dlRaw)) : '—';
    const dMirror = pluginMetricDelta(p, 'mirror');
    const dStars = pluginMetricDelta(p, 'stars');
    const baseRatio = p.dlMirror >= 0 ? (p.dlMirror / 80).toFixed(1) : null;
    const mirrorNote = p.dlMirror < 0
      ? tr('未发 npm，暂无镜像数据', 'No npm package yet')
      : p.dlMirror >= 160
        ? tr(`约为 ~80 同步底数的 ${baseRatio}×`, `${baseRatio}× vs ~80 sync baseline`)
        : tr('位于 60–94 镜像同步底数区', 'Within 60–94 sync baseline');
    const posRank = cm || cs;
    const posBar = posRank ? Math.max(2, Math.min(99, 100 - posRank.topPct)) : 0;
    const starBar = cs ? Math.max(2, Math.min(99, 100 - cs.topPct)) : 0;
    const deliv = deliveryAdvice(p);
    const compat = compatAdvice(p);
    const blueCats = (DATA.blue_ocean_guide?.blue_categories || []).slice(0, 3);
    const blueSc = (DATA.blue_ocean_guide?.underserved_scenarios || []).slice(0, 3);
    const peers = (catObj.top_exemplars || []).slice(0, 4);
    const promptStr = buildDshPrompt(p);
    const copied = state.copiedKey === p.key;
    const shared = state.sharedKey === p.key;
    const allByOwner = (coord.ownerIndex.get(p.ownerLower) || [])
      .map((idx) => coord.items[idx])
      .sort((a, b) => b.dlMirror - a.dlMirror || b.stars - a.stars);
    const siblings = allByOwner.filter((it) => it.key !== p.key);
    const anyOwnerUnwatched = allByOwner.slice(0, MAX_WATCH).some((it) => !isWatched(it.key));

    wb.innerHTML = `<div class="wb-head">
      <div class="wb-id">
        <div class="wb-eyebrow">
          <button type="button" class="owner-link" data-search-owner="${esc(p.owner)}">@${esc(p.owner)}</button>
          <span>·</span>
          <span>${esc(p.cat)} ${tr('赛道', 'track')}</span>
          ${p.version ? `<span>·</span><code>v${esc(p.version)}</code>` : ''}
          <span id="wb-status-pill" class="status-pill ${watched ? 'is-green' : 'is-blue'}"><span class="dot-mark"></span>${watched ? tr('已订阅追踪', 'Watched') : tr('示例预览', 'Sample preview')}</span>
        </div>
        <div class="wb-title-row">
          <h2>${link(p.url, p.display)}</h2>
          <span class="ocean-pill ${ocCls}"><span class="dot-mark"></span>${esc(ocLabel)}</span>
          <span class="pill-compat ${cCls}">${esc(cLabel)}</span>
          ${p.isMono ? `<span class="tag amber">${tr('Monorepo 共享星标', 'Monorepo stars')}</span>` : ''}
          ${p.npm ? '' : `<span class="tag">${ghOnly()}</span>`}
        </div>
      </div>
      <div class="wb-actions">
        ${state.returnScrollY !== null ? `<button type="button" id="btn-return-scroll" class="btn-secondary">${icon('arrowDown')} ${tr('返回刚才浏览的位置', 'Return to scroll')}</button>` : ''}
        <button type="button" id="btn-wb-share" class="btn-secondary" data-share-plugin="${esc(p.key)}">${icon(shared ? 'check' : 'share')} ${shared ? tr('已复制链接', 'Copied') : tr('分享链接', 'Share')}</button>
        <button type="button" id="btn-wb-watch" class="btn-primary${watched ? ' is-watched' : ''}" data-watch-key="${esc(p.key)}">${icon(watched ? 'bookmarkFill' : 'bookmark')} ${watched ? tr('已订阅', 'Watching') : tr('订阅追踪', 'Watch')}</button>
      </div>
      ${siblings.length
        ? `<div class="wb-siblings">
            <span>${tr(`同作者其他 ${siblings.length} 款：`, `${siblings.length} more by @${p.owner}:`)}</span>
            ${siblings.slice(0, 4).map((s) => `<button type="button" class="sib-chip" data-select-plugin="${esc(s.key)}" title="${esc(s.display)}">${esc(s.display)} · ★${fmt(s.stars)}</button>`).join('')}
            ${anyOwnerUnwatched ? `<button type="button" class="btn-ghost" data-watch-owner="${esc(p.owner)}">${icon('bookmarkFill')} ${tr(`订阅全部 ${allByOwner.length} 款`, `Watch all ${allByOwner.length}`)}</button>` : ''}
          </div>`
        : ''}
    </div>

    <div class="telemetry-strip">
      <div class="telemetry-cell">
        <div class="tele-label"><span>${tr('30d npmmirror 净下载', '30d npmmirror')}</span></div>
        <div class="tele-val-row">
          <span class="tele-val">${p.dlMirror >= 0 ? fmt(p.dlMirror) : ghOnly()}</span>
          ${dMirror ? `<span class="delta-pill ${dMirror.diff > 0 ? 'is-up' : 'is-flat'}">${signedDelta(dMirror.diff)}</span>` : ''}
        </div>
        <div class="tele-sub">${esc(mirrorNote)}</div>
      </div>
      <div class="telemetry-cell">
        <div class="tele-label"><span>${tr(`赛道内排位 · ${p.cat}`, `Track Rank · ${p.cat}`)}</span><small>#${fmt(posRank?.rank)} / ${fmt(posRank?.total)}</small></div>
        <div class="tele-val-row">
          <span class="tele-val">${posRank ? `Top ${posRank.topPct}%` : '—'}</span>
        </div>
        <div class="tele-bar"><span class="fill" style="width:${posBar}%;background:${cm ? teal : blue}"></span><span class="pin" style="left:${posBar}%"></span></div>
        <div class="tele-sub">${gm ? tr(`全网镜像 Top ${gm.topPct}% (#${fmt(gm.rank)})`, `Global mirror Top ${gm.topPct}% (#${fmt(gm.rank)})`) : gs ? tr(`全网星标 Top ${gs.topPct}% (#${fmt(gs.rank)})`, `Global stars Top ${gs.topPct}% (#${fmt(gs.rank)})`) : '—'}</div>
      </div>
      <div class="telemetry-cell">
        <div class="tele-label"><span>${tr('GitHub 星标', 'GitHub Stars')}</span><small>#${fmt(cs?.rank)} / ${fmt(cs?.total)}</small></div>
        <div class="tele-val-row">
          <span class="tele-val">${fmt(p.stars)}</span>
          ${dStars ? `<span class="delta-pill ${dStars.diff > 0 ? 'is-up' : 'is-flat'}">${signedDelta(dStars.diff)}</span>` : ''}
        </div>
        <div class="tele-bar"><span class="fill" style="width:${starBar}%;background:${blue}"></span><span class="pin" style="left:${starBar}%"></span></div>
        <div class="tele-sub">${tr(`类目 Top ${cs?.topPct ?? '—'}% · 全网 Top ${gs?.topPct ?? '—'}%`, `Cat Top ${cs?.topPct ?? '—'}% · Global Top ${gs?.topPct ?? '—'}%`)}</div>
      </div>
      <div class="telemetry-cell">
        <div class="tele-label"><span>${tr('全渠道下载 & 发版状态', 'Raw Total & Release')}</span></div>
        <div class="tele-val-row">
          <span class="tele-val">${p.dlRaw >= 0 ? fmt(p.dlRaw) : ghOnly()}</span>
        </div>
        <div class="tele-sub">${p.dlRaw >= 0 ? tr(`镜像占比 ${mirrorShare} · `, `Mirror ${mirrorShare} · `) : ''}${tr('发版', 'Pub')} <code>${esc(p.pubDate || p.added || '—')}</code></div>
        <div class="tele-sub"><code>${esc(p.engine ? p.engine : tr('未声明 engines.dsh', 'No engines.dsh'))}</code></div>
      </div>
    </div>

    <div class="wb-split">
      <div class="wb-viz-col">
        <div id="wb-viz-box" style="display:grid;gap:12px"></div>
        ${renderMilestoneRail(primaryLadder, p.cat, useMirrorLadder ? tr('镜像', 'mirror') : 'Stars', useMirrorLadder, secondarySummary)}
      </div>
      <div class="wb-peer-col">
        <div class="between">
          <strong style="font-size:13px">${tr(`同赛道头部对标 · ${p.cat}`, `Top Track Peers · ${p.cat}`)}</strong>
          <span class="ocean-pill ${ocCls}"><span class="dot-mark"></span>${esc(ocLabel)}</span>
        </div>
        <div class="bench-inline">
          <div class="bench-stat"><span>${tr('赛道供给', 'Supply')}</span><b>${fmt(catObj.count)}</b></div>
          <div class="bench-stat"><span>${tr('≥500 活跃率', '≥500 Active')}</span><b>${catObj.active_500_pct != null ? pct(catObj.active_500_pct) : '—'}</b></div>
          <div class="bench-stat"><span>${tr('中位 / P10', 'Med / P10')}</span><b>${fmt(catObj.median_mirror)} / ${catObj.mirror_thresholds?.p10 != null ? fmt(catObj.mirror_thresholds.p10) : '—'}</b></div>
        </div>
        <div class="peer-list">
          ${peers.length
            ? peers
                .map((peer, idx) => {
                  const pKey = resolvePeerKey(peer);
                  const isCurr = pKey === p.key;
                  const resolved = pKey ? coord.byKey.get(pKey) : null;
                  const peerCompat = peer.compat || resolved?.compat || '';
                  const [pcLabel, pcCls] = peerCompat ? compatMeta(peerCompat) : ['', ''];
                  return `<div class="peer-row${isCurr ? ' is-current' : ''}"${pKey && !isCurr ? ` role="button" tabindex="0" data-select-plugin="${esc(pKey)}"` : ''}>
                    <div class="peer-rank">${idx + 1}</div>
                    <div class="peer-main">
                      <div class="peer-top">
                        <span class="peer-name">${esc(peer.name)}</span>
                        ${peerCompat === 'explicit_03x' ? `<span class="pill-compat ${pcCls}">${esc(pcLabel)}</span>` : ''}
                      </div>
                      <div class="peer-nums"><span class="nowrap">@${esc(peer.owner)}</span> · <span class="nowrap">M ${fmt(peer.downloads_mirror)}</span> · <span class="nowrap">★ ${fmt(peer.stars)}</span></div>
                      <div class="peer-desc">${esc(tr(peer.desc_zh, peer.desc_en) || '—')}</div>
                    </div>
                    ${isCurr
                      ? `<span class="tag teal">${tr('当前', 'Here')}</span>`
                      : pKey
                        ? `<span class="peer-action">${tr('对比', 'Open')}</span>`
                        : ''}
                  </div>`;
                })
                .join('')
            : `<div class="wb-trend-empty">${tr('暂无同赛道头部代表样本。', 'No category exemplars available.')}</div>`}
        </div>
      </div>
    </div>

    <div class="wb-diag">
      <div class="diag-cols">
        <div class="diag-col">
          <div class="diag-title"><span>${tr('赛道供需判断与蓝海切口', 'Track Positioning & Blue Gaps')}</span><span class="num" style="font-size:11.5px;color:var(--muted)">${tr('去 Top3', 'ex-Top3')} ${ratio(catObj.ratio_mirror_ex_top3)}</span></div>
          <p>${esc(
            catObj.ocean_tier === 'red_crowded'
              ? tr(`「${p.cat}」供给密集（${fmt(catObj.count)} 款，总体 ${ratio(catObj.ratio_mirror)}，Top1 占 ${pct(catObj.top1_mirror_share_pct, 1)}），建议切入相邻高缺口蓝海类目或低饱和场景。`, `"${p.cat}" is crowded (${fmt(catObj.count)} entries, ${ratio(catObj.ratio_mirror)} overall). Explore adjacent blue-ocean gaps below.`)
              : catObj.ocean_tier === 'head_monopoly'
                ? tr(`「${p.cat}」总体 ${ratio(catObj.ratio_mirror)} 但头部垄断明显（去 Top3 降至 ${ratio(catObj.ratio_mirror_ex_top3)}），切忌同质复制。`, `"${p.cat}" is head-monopolized (${ratio(catObj.ratio_mirror_ex_top3)} ex-Top3). Differentiate rather than cloning top titles.`)
                : tr(`「${p.cat}」供需比相对健康（总体 ${ratio(catObj.ratio_mirror)}，去 Top3 ${ratio(catObj.ratio_mirror_ex_top3)}），保持清晰场景定位更有突围机会。`, `"${p.cat}" shows resilient demand (${ratio(catObj.ratio_mirror_ex_top3)} ex-Top3). Keep crisp positioning.`),
          )}</p>
          <div class="diag-chips">
            ${blueCats.map((b) => `<button type="button" class="ocean-chip" data-jump-cat="${esc(b.category)}">${esc(b.category)} ${ratio(b.ratio_mirror_ex_top3)}</button>`).join('')}
            ${blueSc.map((s) => `<span class="sc-chip">${esc(tr(s.label_zh, s.label_en))} ${pct(s.supply_pct)}</span>`).join('')}
          </div>
        </div>
        <div class="diag-col">
          <div class="diag-title"><span>${tr('分发与活跃门槛', 'Distribution & Active Tier')}</span><span class="tag ${deliv.tone === 'green' ? 'green' : deliv.tone === 'amber' ? 'amber' : ''}">${esc(deliv.label)}</span></div>
          <p>${esc(deliv.detail)}</p>
        </div>
        <div class="diag-col">
          <div class="diag-title"><span>${tr('0.3.x 宿主兼容建议', '0.3.x Compatibility')}</span><span class="tag ${compat.tone === 'green' ? 'green' : compat.tone === 'amber' ? 'amber' : ''}">${esc(compat.label)}</span></div>
          <p>${esc(compat.detail)}</p>
        </div>
      </div>
      <div class="dsh-bar">
        <div class="dsh-bar-row">
          <span class="dsh-bar-title">${icon('terminal')} ${tr('带本插件与同赛道竞品数据回 DSH 深挖细分切口（免填 API Key）', 'Analyze sub-niches in local DSH with peer metrics (no web API key)')}</span>
          <button type="button" id="btn-wb-copy-dsh" class="btn-accent" data-copy-dsh="${esc(p.key)}">${icon(copied ? 'check' : 'copy')} ${copied ? tr('已复制 Prompt', 'Prompt copied') : tr('复制分析 Prompt', 'Copy Prompt')}</button>
        </div>
        <details class="prompt-preview">
          <summary>${tr('查看将复制的结构化 Prompt', 'Preview structured prompt')}</summary>
          <textarea readonly rows="8">${esc(promptStr)}</textarea>
        </details>
      </div>
    </div>`;
    renderWorkbenchViz();
  }

  function scrollToWorkbench() {
    $('plugin-workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function selectPlugin(key, { scroll = false, saveReturn = false } = {}) {
    if (coord.status === 'loading') {
      state.pendingKey = key;
      if (saveReturn) state.returnScrollY = Math.round(window.scrollY);
      return;
    }
    if (coord.status !== 'ready' || !coord.byKey.has(key)) return;
    if (saveReturn) state.returnScrollY = Math.round(window.scrollY);
    state.activeKey = key;
    const watchPos = coord.watchlist.indexOf(key);
    if (watchPos >= 8) state.watchExpanded = true;
    state.dropOpen = false;
    renderSearchDrop();
    renderWatchlist();
    renderPluginWorkbench(true);
    if (scroll) scrollToWorkbench();
  }

  async function initCoordIndex() {
    try {
      const el = $('obs-coord-gz');
      const b64 = el?.textContent?.trim();
      if (!b64 || typeof DecompressionStream !== 'function') {
        coord.status = 'error';
        creatorDock();
        renderPluginWorkbench();
        return;
      }
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const raw = JSON.parse(await new Response(stream).text());
      coord.dates = raw.dates || [];
      coord.latestDateIdx = raw.latest_date_idx ?? Math.max(0, coord.dates.length - 1);
      coord.cats = raw.cats || [];
      coord.compats = raw.compats || [];
      const nCats = coord.cats.length;
      coord.catMirror = Array.from({ length: nCats }, () => []);
      coord.catRaw = Array.from({ length: nCats }, () => []);
      coord.catStars = Array.from({ length: nCats }, () => []);
      const rows = raw.rows || [];
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const name = r[0],
          owner = r[1];
        const npm = r[2] === '=' ? name : r[2];
        const catIdx = r[3] ?? 0;
        const cat = coord.cats[catIdx] || 'other';
        const stars = r[4] ?? 0;
        const dlMirror = r[5] ?? -1;
        const dlRaw = r[6] ?? -1;
        const key = `${owner.toLowerCase()}/${name.toLowerCase()}`;
        const item = {
          name,
          nameLower: name.toLowerCase(),
          owner,
          ownerLower: owner.toLowerCase(),
          npm,
          npmLower: npm.toLowerCase(),
          display: npm || name,
          key,
          catIdx,
          cat,
          catLower: cat.toLowerCase(),
          stars,
          dlMirror,
          dlRaw,
          compat: coord.compats[r[7]] || 'undeclared',
          version: r[8] || '',
          added: fmtYYMMDD(r[9]),
          engine: r[10] || '',
          pubDate: fmtYYMMDD(r[11]),
          isMono: Boolean(r[12]),
          url: r[13] || `https://github.com/${owner}/${name}`,
          hist: r[14] || 0,
        };
        const idx = coord.items.length;
        coord.items.push(item);
        coord.byKey.set(key, item);
        let list = coord.ownerIndex.get(item.ownerLower);
        if (!list) coord.ownerIndex.set(item.ownerLower, (list = []));
        list.push(idx);
        coord.gStars.push(stars);
        coord.catStars[catIdx].push(stars);
        if (dlMirror >= 0) {
          coord.gMirror.push(dlMirror);
          coord.catMirror[catIdx].push(dlMirror);
        }
        if (dlRaw >= 0) {
          coord.gRaw.push(dlRaw);
          coord.catRaw[catIdx].push(dlRaw);
        }
      }
      const descNum = (a, b) => b - a;
      coord.gStars.sort(descNum);
      coord.gMirror.sort(descNum);
      coord.gRaw.sort(descNum);
      for (let c = 0; c < nCats; c++) {
        coord.catStars[c].sort(descNum);
        coord.catMirror[c].sort(descNum);
        coord.catRaw[c].sort(descNum);
      }
      coord.status = 'ready';
      let deepKey = '';
      try {
        deepKey = (new URLSearchParams(window.location.search).get('plugin') || '').trim().toLowerCase();
      } catch {}
      const pending = state.pendingKey;
      state.pendingKey = null;
      const validWatch = coord.watchlist.filter((k) => coord.byKey.has(k));
      const presets = getArchetypePresets();
      const chosen =
        (pending && coord.byKey.has(pending) && pending) ||
        (deepKey && coord.byKey.has(deepKey) && deepKey) ||
        validWatch[0] ||
        presets[0]?.key ||
        getSamplePool()[0] ||
        coord.items[0]?.key ||
        null;
      state.activeKey = chosen;
      creatorDock();
      renderPluginWorkbench();
    } catch {
      state.pendingKey = null;
      coord.status = 'error';
      creatorDock();
      renderPluginWorkbench();
    }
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
    <div class="hist">${s.buckets.map((b) => `<div ${tip(`${b.bucket} ${starLabel()} · ${fmt(b.count)} (${pct(b.pct, 2)})`)}><i style="height:${Math.max(2, (32 * b.count) / max)}px"></i>${esc(b.bucket)}</div>`).join('')}</div>`;
  }

  const width = (id, max) => Math.max(320, Math.min(max, $(id)?.clientWidth || max));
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
      cumulative: tr('社区累计收录', 'Cumulative Added'),
      market: tr('npm 实测快照', 'npm Snapshots'),
      topic: 'GitHub Topic',
      monthly: tr('月度收录', 'Monthly Wave'),
      added: tr('每日新增 · 60 天', 'Daily Added (60d)'),
    };
    $('timeline').innerHTML =
      head(tr('生态规模与新增', 'Growth and additions'), '', seg('tl', modes)) +
      chartBox('timeline-chart') +
      '<div id="timeline-legend"></div><div id="event-drawer" class="drawer" hidden></div>';
    const W = width('timeline-chart', 1230),
      left = 50,
      right = W - 24,
      span = right - left,
      top = state.tl === 'cumulative' ? (W < 560 ? 54 : 40) : 32,
      bottom = W < 560 ? 206 : 224;
    const monthly = state.tl === 'monthly',
      market = state.tl === 'market',
      cumulative = state.tl === 'cumulative';
    let body = '',
      deck = '',
      keys = [],
      height = bottom + 35;
    function grid(lo, hi) {
      return ticks(4, (t) => {
        const y = bottom - t * (bottom - top);
        return line(left, y, right, y, 'var(--line-soft)') + text(left - 8, y + 4, fmt(Math.round(lo + t * (hi - lo))), 'end');
      });
    }
    if (cumulative) {
      const rows = timeline.cumulative_added || [];
      if (!rows.length) {
        $('timeline-chart').textContent = tr('暂无观测', 'No observations');
        return;
      }
      const first = rows[0],
        last = rows.at(-1),
        start = day(first.date),
        end = day(last.date);
      const hi = Math.ceil(last.total / 2000) * 2000;
      const x = (d) => left + (span * (d - start)) / Math.max(1, end - start);
      const y = (v) => bottom - ((bottom - top) * v) / Math.max(1, hi);
      deck = tr(
        `按当前目录 added 收录日连续还原 ${first.date.slice(5)} → ${last.date.slice(5)} 累计轨迹（总 ${fmt(last.total)}，其中 npm ${fmt(last.has_npm)}；不含已下架约 3%，实测快照请切「npm 实测快照」）。`,
        `Reconstructed ${first.date.slice(5)} → ${last.date.slice(5)} cumulative curve from catalog added dates (${fmt(last.total)} total, ${fmt(last.has_npm)} npm; excludes ~3% delisted entries).`,
      );
      body = grid(0, hi);
      const totalPath = rows.map((r, i) => (i ? 'L' : 'M') + x(day(r.date)).toFixed(1) + ',' + y(r.total).toFixed(1)).join(' ');
      const npmPath = rows.map((r, i) => (i ? 'L' : 'M') + x(day(r.date)).toFixed(1) + ',' + y(r.has_npm).toFixed(1)).join(' ');
      for (const [path, color] of [[totalPath, blue], [npmPath, teal]]) {
        body += `<path d="${path} L${x(end)},${bottom} L${x(start)},${bottom} Z" fill="${color}" fill-opacity="0.05"/>`;
      }
      const milestones = [
        ['2026-10-22', tr('快照基线', 'Baseline')],
        ['2026-12-12', '0.3.0-rc.1'],
      ];
      for (const [date, label] of milestones) {
        const d = day(date);
        if (d < start || d > end) continue;
        const cx = x(d);
        const stagger = W < 560 && date === '2026-12-12';
        const anchor = cx > right - 115 ? 'end' : cx < left + 115 ? 'start' : 'middle';
        body += text(cx, stagger ? 31 : 15, `${date.slice(5)} · ${label}`, anchor);
        body += line(cx, top - 6, cx, bottom, muted, 1, '3 4');
      }
      body += `<path d="${totalPath}" stroke="${blue}" stroke-width="2.2" fill="none"/>`;
      body += `<path d="${npmPath}" stroke="${teal}" stroke-width="2" fill="none"/>`;
      const stepIdx = Math.max(1, Math.floor(rows.length / 28));
      rows.forEach((r, i) => {
        if (i !== 0 && i !== rows.length - 1 && i % stepIdx !== 0) return;
        const cx = x(day(r.date));
        const info = `${r.date}\n${tr('社区累计收录', 'Cumulative total')} ${fmt(r.total)}\nnpm ${fmt(r.has_npm)} (${pct(share(r.has_npm, r.total))})`;
        body += `<circle class="tl-pt" ${tip(info)} cx="${cx}" cy="${y(r.total)}" r="${i === rows.length - 1 ? 4.5 : 2.5}" fill="${blue}" stroke="${sheet}" stroke-width="1.2"/>`;
        body += `<circle class="tl-pt" ${tip(info)} cx="${cx}" cy="${y(r.has_npm)}" r="${i === rows.length - 1 ? 4.5 : 2.5}" fill="${teal}" stroke="${sheet}" stroke-width="1.2"/>`;
      });
      body += text(x(end), y(last.total) - 10, fmt(last.total), 'end', 'direct');
      body += text(x(end), y(last.has_npm) - 10, fmt(last.has_npm), 'end', 'direct');
      body += text(x(start), Math.min(bottom - 14, y(first.total) - 10), fmt(first.total), 'start', 'direct');
      const dStep = 14 * Math.max(1, Math.ceil(((end - start) * 58) / span / 14));
      for (let d = start; d < end; d += dStep)
        if (x(end) - x(d) > 48) body += text(x(d), bottom + 18, dateLabel(d));
      body += text(right, bottom + 18, dateLabel(end));
      keys = [
        key(tr('社区累计收录（含纯 GitHub）', 'Cumulative catalog total'), blue),
        key(tr('其中 npm 包累计', 'Cumulative npm packages'), teal),
        tr('基于现存条目 added 字段，不含已下架约 3%', 'Reconstructed from surviving added dates (~3% delisted excluded)'),
      ];
    } else if (monthly || state.tl === 'added') {
      const rows = monthly ? timeline.monthly_added : timeline.daily_added_60d;
      const amount = (r) => (monthly ? r.total : r.count);
      const peak = rows.reduce((a, b) => (amount(a) > amount(b) ? a : b));
      const ceiling = Math.ceil(Math.max(1, amount(peak)) / (monthly ? 400 : 40)) * (monthly ? 400 : 40);
      const step = span / rows.length,
        bw = monthly ? Math.min(100, step * 0.58) : step * 0.74;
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
        const bar = (y, h, col) => `<rect x="${x - bw / 2}" width="${bw}" y="${y}" height="${h}" rx="2" fill="${col}"/>`;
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
        `<defs><pattern id="gapHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="${muted}" stroke-opacity=".18" stroke-width="2"/></pattern></defs>` +
        grid(lo, hi);
      let segments = '';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          x1 = x(day(a.date)),
          x2 = x(day(b.date)),
          diffDays = day(b.date) - day(a.date);
        if (diffDays === 1) {
          body += `<path d="M${x1},${y(a)} L${x2},${y(b)} L${x2},${bottom} L${x1},${bottom} Z" fill="${col}" fill-opacity="0.05"/>`;
          segments += line(x1, y(a), x2, y(b), col, 2.4);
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
          segments += line(x1, y(a), x2, y(b), muted, 1.5, '5 5');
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
    if (cumulative || market || state.tl === 'topic') {
      body += `<line class="tl-crosshair" y1="${top}" y2="${bottom}" stroke="${ink}" stroke-opacity=".45" pointer-events="none" visibility="hidden"/>`;
    }
    const deckEl = $('timeline').querySelector('.deck');
    if (deckEl) deckEl.textContent = deck;
    $('timeline-chart').innerHTML = svg(W, height, body, modes[state.tl]);
    $('timeline-legend').innerHTML = legend(...keys);
    const ev = timeline.events_by_date[state.date],
      drawer = $('event-drawer');
    if (ev) {
      drawer.hidden = false;
      drawer.innerHTML = `<div class="between"><b>${esc(state.date)} · ${tr('当日记录', 'Daily record')}</b><button id="btn-close-ev" class="btn-secondary btn-xs">${tr('收起', 'Close')}</button></div>
        ${ev.releases.map((r) => link(r.url, r.tag)).join(' ')}
        ${ev.feed_items.map((i) => `<div class="entry">${link(i.url, i.title)}<p>${esc(i.why)}</p><small>${esc(i.tags.join(' · '))}</small></div>`).join('')}`;
    }
  }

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
    value == null ? '—' : `<span class="measure${value > 0 ? ' positive' : ''}">${label}${track(share(value, max), col)}</span>`;
  const supplyName = () => tr('供给占比', 'Supply %');
  const mirrorLabel = () => tr('镜像下载', 'Mirror DL');
  const entriesLabel = () => tr('条目', 'Entries');
  const topLabel = () => tr('代表插件', 'Top plugin');
  function supply() {
    const mirror = state.bub === 'mirror',
      plot = state.view === 'plot';
    $('supply')?.parentElement?.classList.toggle('is-ledger', !plot);
    const mkt = categories.find((c) => c.category === 'market');
    const remote = categories.find((c) => c.category === 'remote');
    const deck = tr(
      `单品垄断会放大类目供需比：market 总体 ${ratio(mkt?.ratio_mirror)}（去 Top3 仅 ${ratio(mkt?.ratio_mirror_ex_top3)}），remote 总体 ${ratio(remote?.ratio_mirror)}（去 Top3 为 ${ratio(remote?.ratio_mirror_ex_top3)}）。切明细表可对比全量、去 Top3 与 ≥500 达标率。`,
      `Single breakout packages skew category ratios: market is ${ratio(mkt?.ratio_mirror)} overall (${ratio(mkt?.ratio_mirror_ex_top3)} ex-Top3) and remote is ${ratio(remote?.ratio_mirror)} (${ratio(remote?.ratio_mirror_ex_top3)} ex-Top3).`,
    );
    $('supply').innerHTML =
      head(tr('类目供需与头部剥离', 'Supply, demand & ex-Top3'), deck) +
      `<div class="between">
      ${seg('view', { plot: tr('象限图', 'Quadrant Plot'), ledger: tr(`${categories.length} 类明细`, `${categories.length}-Category Ledger`) })}
      ${seg('bub', { mirror: tr('npmmirror 净量', 'npmmirror Net'), raw: tr('原始总量', 'Raw Total') })}</div>`;
    if (!plot) {
      const max = Math.max(...categories.flatMap((c) => [c.ratio_mirror, c.ratio_raw]));
      const ratioCol = (k, label, col) => [
        k,
        label,
        (r) => (r[k] == null ? '—' : measure(r[k], max, col, `<span class="tag">${ratio(r[k])}</span>`)),
      ];
      const exTop3 = ['ratio_mirror_ex_top3', tr('去 Top3', 'Ex-Top3'), (r) => {
        const value = r.ratio_mirror_ex_top3;
        if (value == null) return '—';
        const collapse = r.ratio_mirror >= 1.5 && value < 0.7;
        return `<span class="tag${collapse ? ' collapse' : ''}">${ratio(value)}</span>`;
      }];
      const pairs = [
        ratioCol('ratio_mirror', tr('镜像比', 'Mirror ratio'), teal),
        exTop3,
        ['top1_mirror_share_pct', tr('Top1 占类', 'Top1 share'), (r) => pct(r.top1_mirror_share_pct, 1)],
        ratioCol('ratio_raw', tr('原始比', 'Raw ratio'), blue),
      ];
      const cols = [
        ['category', tr('类目', 'Category'), (r) => `<code>${esc(r.category)}</code>`, true],
        ['ocean_tier', tr('赛道属性', 'Track'), (r) => { const [l, c] = oceanMeta(r.ocean_tier); return `<span class="ocean-pill ${c}"><span class="dot-mark"></span>${esc(l)}</span>`; }, true],
        ['count', tr('数量', 'Count')],
        ['active_500_pct', tr('≥500 达标', '≥500 %'), (r) => (r.active_500_pct != null ? pct(r.active_500_pct, 1) : '—')],
        ['supply_pct', supplyName(), (r) => pct(r.supply_pct, 2)],
        ...(mirror
          ? [['mirror_sum', mirrorLabel()], ...pairs]
          : [['downloads_sum', tr('总下载', 'Raw DL')], ratioCol('ratio_raw', tr('原始比', 'Raw ratio'), blue), ratioCol('ratio_mirror', tr('镜像比', 'Mirror ratio'), teal), exTop3, ['mirror_sum', mirrorLabel()]]),
        ['median_mirror', tr('镜像中位', 'Median mirror')],
        ['top_plugin', topLabel(), (r) => `<code>${link(r.top_plugin_url, r.top_plugin)}</code>`, true],
        ['npm_count', 'npm'],
      ];
      $('supply').insertAdjacentHTML(
        'beforeend',
        `<div class="scroll-hint">${tr('← 左右滑动查看去 Top3 与原始对比列 →', '← Swipe horizontally for ex-Top3 & raw columns →')}</div><div class="table-wrap compact">${table('supply', categories, cols)}</div>`,
      );
      return;
    }
    $('supply').insertAdjacentHTML('beforeend', chartBox('bubble-chart'));
    const W = width('bubble-chart', 720),
      H = W < 480 ? 360 : 395,
      L = 42,
      R = W - 18,
      T = 24,
      B = H - 36;
    const yKey = mirror ? 'mirror_share_pct' : 'downloads_share_pct';
    const maxY = 4 * Math.ceil((Math.max(...categories.map((c) => c[yKey])) * 1.08) / 4);
    const maxX = 4 * Math.ceil((Math.max(...categories.map((c) => c.supply_pct)) * 1.06) / 4);
    const x = (v) => L + ((R - L) * v) / maxX,
      y = (v) => B - ((B - T) * v) / maxY;
    const parity = Math.min(maxX, maxY);
    const xEnd07 = Math.min(maxX, maxY / 0.7);

    // Subtle flat zone washes (0.035 opacity, zero gradients)
    let body = `<polygon points="${x(0)},${y(0)} ${x(0)},${y(maxY)} ${x(Math.min(maxX, maxY))},${y(maxY)}" fill="${teal}" fill-opacity="0.035"/>`;
    body += `<polygon points="${x(0)},${y(0)} ${x(maxX)},${y(0)} ${x(maxX)},${y(Math.min(maxY, maxX * 0.7))} ${x(xEnd07)},${y(Math.min(maxY, xEnd07 * 0.7))}" fill="${amber}" fill-opacity="0.035"/>`;

    body += ticks(
      4,
      (t) =>
        line(L, y(maxY * t), R, y(maxY * t), 'var(--line-soft)') +
        text(L - 6, y(maxY * t) + 4, maxY * t + '%', 'end') +
        line(x(maxX * t), T, x(maxX * t), B, 'var(--line-soft)') +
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
        r: 2.5 + Math.sqrt(c.npm_count / maxN) * Math.min(16, W / 42),
      }))
      .sort((a, b) => b.r - a.r);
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
    for (const { cx, cy, p } of labels) body += line(p.x, p.y, cx, cy, muted, 0.8);
    for (const { c, x, y, r } of dots) {
      const v = mirror ? c.ratio_mirror : c.ratio_raw;
      const info = [
        c.category,
        `${entriesLabel()} ${fmt(c.count)} · ${supplyName()} ${pct(c.supply_pct, 2)} · npm ${fmt(c.npm_count)}`,
        `${mirrorLabel()} ${fmt(c.mirror_sum)} · ${pct(c.mirror_share_pct, 2)} · ${ratio(c.ratio_mirror)}`,
        `${tr('去 Top3 供需比', 'Ex-Top3 ratio')} ${ratio(c.ratio_mirror_ex_top3)} · Top1 ${pct(c.top1_mirror_share_pct, 1)}`,
        c.active_500_pct != null ? `${tr('≥500 达标率', '≥500 active %')} ${pct(c.active_500_pct, 1)}` : '',
        `${tr('总下载', 'Raw DL')} ${fmt(c.downloads_sum)} · ${pct(c.downloads_share_pct, 2)} · ${ratio(c.ratio_raw)}`,
        `${tr('镜像中位数', 'Median mirror')} ${fmt(c.median_mirror)}`,
      ].filter(Boolean).join('\n');
      body += `<circle class="bub-pt" data-jump-cat="${esc(c.category)}" data-cat="${esc(c.category)}" ${tip(info)} cx="${x}" cy="${y}" r="${r}" fill="${v > 1.3 ? teal : v < 0.7 ? amber : blue}" fill-opacity=".82" stroke="${sheet}" stroke-width="1.2"/>`;
    }
    for (const l of labels) body += text(l.cx, l.cy + 4, l.name, 'middle', 'direct');
    $('bubble-chart').innerHTML =
      svg(W, H, body, tr('类目供需', 'Supply and demand')) +
      legend(
        key('> 1.3×', teal, 'dot'),
        key('0.7–1.3×', blue, 'dot'),
        key('< 0.7×', amber, 'dot'),
        key(tr('供需平衡 1×', 'Parity 1×'), muted, 'dashed'),
        tr('气泡大小表示 npm 包数 · 点击气泡筛该类目榜单', 'Size = npm packages · click bubble to filter radar'),
      );
  }
  function scenarios() {
    const rows = [...DATA.scenarios].sort((a, b) => b.count - a.count);
    const infra = rows.find((r) => r.id === 'dev_infra'),
      uncl = rows.find((r) => r.id === 'unclassified');
    $('scenarios').innerHTML =
      head(
        tr(`${rows.length} 大使用场景`, `${rows.length} user scenarios`),
        tr(
          `显式开发与宿主工具占 ${pct(infra?.supply_pct)}，未命中垂直词的「未归类」单列占 ${pct(uncl?.supply_pct)}。右侧为镜像供需比。`,
          `Explicit dev/host tooling is ${pct(infra?.supply_pct)}; unmatched entries are separated into Unclassified (${pct(uncl?.supply_pct)}). Right shows mirror ratio.`,
        ),
      ) +
      rows
        .map(
          (
            r,
          ) => `<details><summary class="sc-btn" data-sc="${esc(r.id)}"><b>${esc(tr(r.label_zh, r.label_en))}<small>${fmt(r.count)} · ${pct(r.supply_pct, 2)}</small></b>
        ${track(r.supply_pct, r === uncl ? muted : r === infra ? blue : teal)}<span class="tag num ${r.ratio_mirror > 1 ? 'teal' : ''}">${ratio(r.ratio_mirror)}</span></summary>
        <div class="samples">${r.top_plugins.map((p) => `<div class="entry between">${link(p.url, p.npm || p.name)}<small>${starLabel()} ${fmt(p.stars)} · ${mirrorLabel()} ${fmt(p.downloads_mirror)}</small></div>`).join('')}</div></details>`,
        )
        .join('');
  }
  function concentration() {
    const mode = state.lor;
    const [now, base, col] = {
      mirror: [downloads.npmmirror, null, teal],
      stars: [DATA.stars.unique_repos, DATA.stars.oct22_unique_repos, blue],
      raw: [downloads.raw_total, downloads.oct22_raw, blue],
    }[mode];
    const top = pct(now.pareto.top_1pct.pct);
    const unit = mode === 'stars' ? tr('仓库', 'repos') : tr('包', 'packages');
    const title = tr('集中度与洛伦兹曲线', 'Concentration and Lorenz curve');
    const top5Share = DATA.stars.top5_external_repos?.share_pct;
    const deck =
      mode === 'stars' && top5Share
        ? tr(
            `头部 1% 的仓库集中了 ${top} 星标；注意前 5 个自带名气的大项目（archify、mole 等）即占全网星标 ${pct(top5Share)}。`,
            `Top 1% of repos hold ${top} of stars; note the top 5 pre-existing mega-repos (archify, mole, etc.) alone hold ${pct(top5Share)}.`,
          )
        : tr(
            `${mode === 'mirror' ? 'npmmirror' : '原始总量'} 中，前 1% 的${unit}占下载量的 ${top}（Gini 越接近 1 越集中）。`,
            `The top 1% of ${unit} account for ${top} of ${mode === 'mirror' ? 'npmmirror' : 'raw'} downloads. Higher Gini means greater concentration.`,
          );
    $('lorenz').innerHTML =
      head(
        title,
        deck,
        seg('lor', {
          mirror: 'npmmirror',
          stars: tr('仓库去重星标', 'Unique repo stars'),
          raw: tr('原始总量', 'Raw total'),
        }),
      ) + chartBox('lorenz-chart');
    const W = width('lorenz-chart', 600),
      x = (v) => 43 + ((W - 64) * v) / 100,
      y = (v) => 231 - 2.12 * v;
    const path = (series) => series.lorenz.map(([a, b], i) => (i ? 'L' : 'M') + x(a) + ',' + y(b)).join(' ');
    let body = ticks(
      4,
      (t) =>
        line(x(0), y(t * 100), x(100), y(t * 100), 'var(--line-soft)') +
        text(37, y(t * 100) + 4, t * 100 + '%', 'end') +
        text(x(t * 100), 249, t * 100 + '%'),
    );
    body +=
      `<path d="${path(now)}Z" fill="${col}" fill-opacity="0.07"/>` +
      line(x(0), y(0), x(100), y(100), muted, 1, '2 4');
    if (base)
      body += `<path d="${path(base)}" stroke="${muted}" stroke-width="1.8" stroke-dasharray="5 4" fill="none"/>`;
    body += `<path d="${path(now)}" stroke="${col}" stroke-width="2.4" fill="none"/>
      <text x="54" y="49" style="font-size:22px;font-weight:600;fill:${ink}">Gini ${now.gini.toFixed(3)}</text>`;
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
      ? tr('同仓多条目以柔和底色标出，星标按仓库去重。', 'Tinting marks shared repos. Stars count each repo once.')
      : `${dates} · ${tr(`${n} 位可追踪原作者中 ${active} 位新增或升级了插件`, `Of ${n} trackable original owners, ${active} added or updated plugins`)} (${pct(c.active_retained_pct)})`;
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
        [
          'owner',
          tr('作者', 'Owner'),
          (r) =>
            `<button type="button" class="owner-btn" data-search-owner="${esc(r.owner)}">@${esc(r.owner)}</button>`,
          true,
        ],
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
    const ten = creators.tenure_cohorts;
    const vis = DATA.visibility;
    const tenureNote = ten
      ? `<div class="drawer" style="margin-top:10px">${tr(
          `按入驻时长纠偏：${pct(ten.new_30d_pct)} 作者近 30 天新入驻；只看满 60 天老作者（${fmt(ten.mature_60d_owners)} 人），单插件占比为 <b>${pct(ten.mature_60d_single_pct)}</b>。8 月首批作者一周后再发新插件回流率 <b>${pct(ten.aug_return_after_7d_pct)}</b>。`,
          `Controlling for tenure: ${pct(ten.new_30d_pct)} joined ≤30d ago; among 60d+ owners (${fmt(ten.mature_60d_owners)}), single-plugin share is <b>${pct(ten.mature_60d_single_pct)}</b>. Aug cohort 7d+ repeat-ship rate: <b>${pct(ten.aug_return_after_7d_pct)}</b>.`,
        )}</div>`
      : '';
    const visBlock = vis
      ? `<h3>${tr(`新插件被看见率（npmmirror ≥ ${fmt(vis.threshold)}）与底数对照`, `New-plugin visibility (npmmirror ≥ ${fmt(vis.threshold)})`)}</h3>
         <div class="vis-grid">${vis.cohorts
           .map(
             (b) => `<div><span>${esc(tr(b.label_zh, b.label_en))}</span><b>${pct(b.over_threshold_pct)}</b><small>${fmt(b.over_threshold)}/${fmt(b.total)} · ${tr('中位', 'Med')} ${fmt(b.median_mirror)}</small></div>`,
           )
           .join('')}</div>`
      : '';
    const ownerBaseNote = creators.oct22_unique_owners !== c.oct22_owners_total
      ? `${c.baseline_date} · ${n} (${tr(`去重 ${fmt(creators.oct22_unique_owners)}`, `dedup ${fmt(creators.oct22_unique_owners)}`)})`
      : `${c.baseline_date} · ${fmt(creators.oct22_unique_owners)}`;
    $('creators').insertAdjacentHTML(
      'beforeend',
      `<div class="tier-compare">${tiers}</div>` +
        legend(
          key(`${c.current_date} · ${fmt(creators.unique_owners)}`, blue),
          key(ownerBaseNote, muted),
        ) +
        tenureNote +
        visBlock +
        metrics(
          [
            [tr('留存基数', 'Retention base'), n, c.baseline_date],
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
    const isGems = state.tab === 'gems';
    const gemsBanner =
      isGems && radar.underwater_gems_cluster_count
        ? `<div class="banner between"><span>${tr(
            `数据复核提示：原始前 40 行中有 ${radar.underwater_gems_cluster_count} 行集中在 4,500–6,000 区间且星标 <5（含 ${radar.underwater_gems_zero_star_count} 个 0 星、镜像占比 60–94%），原因未明，已默认过滤 ★<5。`,
            `Data hygiene note: ${radar.underwater_gems_cluster_count} of 40 raw rows cluster around 4,500–6,000 with <5 stars (${radar.underwater_gems_zero_star_count} zero-star, 60–94% mirror share). Filtering ★≥5 by default.`,
          )}</span><button type="button" id="btn-gems-filter" class="btn-secondary btn-xs">${
            state.gemsMinStars
              ? tr('显示全部 40 行（含 ★<5）', 'Show all 40 (incl. ★<5)')
              : tr('切回仅看 ★≥5', 'Filter to ★≥5')
          }</button></div>`
        : '';
    $('radar').innerHTML =
      head(tr('生态雷达', 'Ecosystem radar'), notes[state.tab], `<span class="tag">${esc(badge)}</span>`) +
      seg('tab', tabs, 'rad-tab-seg') +
      gemsBanner +
      `<div class="filters row">
      <label class="search">${icon('search')}<input type="search" id="rad-search" placeholder="${placeholder}" aria-label="${placeholder}"></label>
      <select id="rad-cat" aria-label="${all}" ${coll ? 'hidden' : ''}><option value="all">${all}</option>
      ${categories
        .map((c) => c.category)
        .sort()
        .map((c) => `<option value="${esc(c)}">${esc(c)}</option>`)
        .join('')}</select>
      <small id="result-count" aria-live="polite"></small></div><div class="scroll-hint">${tr('← 左右滑动查看星标与下载列 →', '← Swipe horizontally for Stars & downloads →')}</div><div class="table-wrap" id="radar-table-wrap"></div>`;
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
        if (state.tab === 'gems' && state.gemsMinStars && (r.stars ?? 0) < 5) return false;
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
            (r) => {
              const cKey = `${String(r.owner || '').toLowerCase()}/${String(r.name || '').toLowerCase()}`;
              return `<div class="pkg"><code>${link(r.url, r.plugin)}</code>
        ${r.npm == null ? `<span class="tag">${ghOnly()}</span>` : ''} · ${esc(r.owner)}
        <button type="button" class="btn-inline-diag" data-open-coord="${esc(cKey)}">${tr('诊断 ↑', 'Inspect ↑')}</button>
        <small>${esc(tr(r.desc_zh, r.desc_en))}</small></div>`;
            },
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
    const winDays = all?.actual_window_days ?? 7;
    const winStr = winDays >= 7 ? '7d' : `${winDays}d`;
    const exAllPct = all?.existing_published_since_anchor_pct ?? all?.published_within_7d_pct;
    const exTopPct = top?.existing_published_since_anchor_pct ?? top?.published_within_7d_pct;
    const exAll48 = all?.existing_published_within_48h_pct ?? all?.published_within_48h_pct;
    const exTop48 = top?.existing_published_within_48h_pct ?? top?.published_within_48h_pct;
    const deck = liveness
      ? tr(
          `RC.1 发布后 ${winStr} 实际窗口内（仅统计 12-12 前已存在的老包，已剔除 ${fmt(all.new_added_since_anchor)} 个新上架包），镜像前 ${n} 存量跟进发版率为 ${pct(exTopPct)}，全量存量老包为 ${pct(exAllPct)}。`,
          `In the ${winStr} since RC.1 (pre-RC.1 existing packages only, excluding ${fmt(all.new_added_since_anchor)} newly added), ${pct(exTopPct)} of top-${n} mirror packages updated vs ${pct(exAllPct)} overall.`,
        )
      : tr('按 engines.dsh 声明统计', 'Based on engines.dsh declarations');
    $('compat').innerHTML =
      head(tr('0.3.x 兼容性压力测试', '0.3.x compatibility stress test'), deck) +
      bar(`${allLabel} ${total}`, c.all_installable) +
      bar(tr(`镜像核心前 ${n}`, `Top ${n} Mirror Core`), c.top_200_mirror) +
      legend(...buckets.map(([, col, label]) => key(label, col))) +
      (liveness
        ? metrics(
            [
              [
                `${topLabel} · RC.1 + 48h (${tr('存量', 'Existing')})`,
                pct(exTop48),
                `${allLabel} ${pct(exAll48)}`,
              ],
              [
                `${topLabel} · RC.1 + ${winStr} (${tr('存量', 'Existing')})`,
                pct(exTopPct),
                `${allLabel} ${pct(exAllPct)}`,
              ],
            ],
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
          '静态规则命中结果仅作待复核信号，不构成风险或恶意判定。默认折叠，点击展开查看样本。',
          'Static rule matches are review signals only, not verdicts. Collapsed by default; expand to inspect samples.',
        );
    const heading = head(
      tr('能力声明与待复核静态信号', 'Capabilities and static review signals'),
      deck,
      seg('security', {
        flags: tr('待复核静态信号', 'Static Review Signals'),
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
        `原始命中 ${raw} 条，过滤 ${hits} 次 XML Schema 误报后余 ${net} 条；其中「凭据读取与联网」占 ${fmt(s.groups.cred_plus_network)} 条（常规调用 API Key 的插件多会命中），默认折叠防误伤。`,
        `${net} entries remain after filtering ${hits} XML Schema false positives (${raw} raw). ${fmt(s.groups.cred_plus_network)} match routine API-key + network usage; collapsed by default.`,
      )}</div>` +
      Object.entries(groups)
        .map(
          ([k, label]) => `<details class="sec-box"><summary><b>${label}</b><span class="tag">${fmt(s.groups[k])}</span></summary>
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
      <div class="glossary">${tr(
        '<b>术语速查</b> · <b>npmmirror</b>：国内镜像源近 30 天拉取量（各上架时长中位数 60–94 属同步底数，≥500 更接近真实使用） · <b>Gini</b>：集中度系数，0 为完全均分、1 为单包垄断 · <b>P90</b>：超过 90% 样本的门槛值 · <b>去 Top3</b>：剥离该类目下载前 3 名后的剩余供需比。',
        '<b>Glossary</b> · <b>npmmirror</b>: 30d China mirror pulls (60–94 median across ages reflects sync baseline; ≥500 indicates active usage) · <b>Gini</b>: concentration index (0 = equal, 1 = monopoly) · <b>P90</b>: 90th-percentile threshold · <b>Ex-Top3</b>: category ratio excluding its top 3 titles.',
      )}</div>
      <div class="row">${esc(win.start)} – ${esc(win.end)} · ${tr('MIT 许可', 'MIT License')} · ${link('https://github.com/oxmumu3/dsh-ecosystem-observatory', 'GitHub')} · ${tr('数据来源', 'Sources')}
      ${meta.data_sources.map((s) => link(s.url, s.label)).join('')}</div>`;
  }

  function renderAll() {
    header();
    creatorDock();
    renderPluginWorkbench();
    stars();
    supply();
    scenarios();
    historyChart();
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
    wbviz: renderWorkbenchViz,
  };
  document.addEventListener('click', (e) => {
    if (state.dropOpen && !e.target.closest('#global-search-box')) {
      state.dropOpen = false;
      renderSearchDrop();
    }
    if (e.target.closest('#btn-jump-top-wb')) {
      scrollToWorkbench();
      return;
    }
    if (e.target.closest('#btn-return-scroll')) {
      const y = state.returnScrollY;
      state.returnScrollY = null;
      if (y !== null) window.scrollTo({ top: y, behavior: 'smooth' });
      e.target.closest('#btn-return-scroll')?.remove();
      return;
    }
    const watchOwnerBtn = e.target.closest('[data-watch-owner]');
    if (watchOwnerBtn) {
      e.stopPropagation();
      watchOwner(watchOwnerBtn.dataset.watchOwner);
      return;
    }
    const watchBtn = e.target.closest('[data-watch-key]');
    if (watchBtn) {
      e.stopPropagation();
      toggleWatch(watchBtn.dataset.watchKey);
      return;
    }
    const shareBtn = e.target.closest('[data-share-plugin]');
    if (shareBtn) {
      e.stopPropagation();
      const key = shareBtn.dataset.sharePlugin;
      const shareUrl = `https://oxmumu3.github.io/dsh-ecosystem-observatory/?plugin=${encodeURIComponent(key)}`;
      try {
        window.history.replaceState(null, '', `?plugin=${encodeURIComponent(key)}`);
      } catch {}
      copyTextSafe(shareUrl).then(() => {
        state.sharedKey = key;
        shareBtn.innerHTML = `${icon('check')} ${tr('已复制链接', 'Copied')}`;
        setTimeout(() => {
          if (state.sharedKey === key) {
            state.sharedKey = null;
            const liveBtn = $('btn-wb-share');
            if (liveBtn && liveBtn.dataset.sharePlugin === key) {
              liveBtn.innerHTML = `${icon('share')} ${tr('分享链接', 'Share')}`;
            }
          }
        }, 2600);
      });
      return;
    }
    const copyBtn = e.target.closest('[data-copy-dsh]');
    if (copyBtn) {
      e.stopPropagation();
      const key = copyBtn.dataset.copyDsh;
      const item = coord.byKey.get(key);
      if (!item) return;
      copyTextSafe(buildDshPrompt(item)).then(() => {
        state.copiedKey = key;
        copyBtn.innerHTML = `${icon('check')} ${tr('已复制 Prompt', 'Prompt copied')}`;
        setTimeout(() => {
          if (state.copiedKey === key) {
            state.copiedKey = null;
            const liveBtn = $('btn-wb-copy-dsh');
            if (liveBtn && liveBtn.dataset.copyDsh === key) {
              liveBtn.innerHTML = `${icon('copy')} ${tr('复制分析 Prompt', 'Copy Prompt')}`;
            }
          }
        }, 2600);
      });
      return;
    }
    const jumpCatBtn = e.target.closest('[data-jump-cat]');
    if (jumpCatBtn) {
      e.stopPropagation();
      const targetCat = jumpCatBtn.dataset.jumpCat;
      state.tab = 'mirror';
      state.category = targetCat;
      sort.radar = ['downloads_mirror', -1];
      radarPanel();
      $('radar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const randOpenBtn = e.target.closest('[data-open-random]');
    if (randOpenBtn) {
      e.stopPropagation();
      const nextKey = shuffleSampleKey(state.activeKey);
      if (nextKey) selectPlugin(nextKey, { scroll: false });
      return;
    }
    if (e.target.closest('#btn-shuffle-sample')) {
      e.stopPropagation();
      const nextKey = shuffleSampleKey(state.activeKey);
      if (nextKey) selectPlugin(nextKey, { scroll: false });
      return;
    }
    if (e.target.closest('#btn-focus-my-plugin')) {
      e.stopPropagation();
      const box = $('global-search-box');
      const input = $('global-search-input');
      if (input) {
        state.dropOpen = true;
        renderSearchDrop();
        input.focus();
        input.select();
        box?.classList.remove('pulse');
        void box?.offsetWidth;
        box?.classList.add('pulse');
        setTimeout(() => box?.classList.remove('pulse'), 1400);
      }
      return;
    }
    const ownerBtn = e.target.closest('[data-search-owner]');
    if (ownerBtn) {
      e.stopPropagation();
      const owner = ownerBtn.dataset.searchOwner;
      state.globalQuery = `@${owner}`;
      state.dropIdx = 0;
      state.dropOpen = true;
      const input = $('global-search-input');
      if (input) {
        input.value = state.globalQuery;
        input.focus();
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      renderSearchDrop();
      return;
    }
    const selectTarget = e.target.closest('[data-select-plugin]');
    if (selectTarget && !e.target.closest('a')) {
      e.stopPropagation();
      selectPlugin(selectTarget.dataset.selectPlugin, { scroll: false });
      return;
    }
    const openTarget = e.target.closest('[data-open-coord]');
    if (openTarget && !e.target.closest('a')) {
      const fromBelow = Boolean(openTarget.closest('#radar'));
      selectPlugin(openTarget.dataset.openCoord, { scroll: true, saveReturn: fromBelow });
      return;
    }
    const button = e.target.closest('button,.ev-pin');
    if (!button) return;
    const d = button.dataset;
    if (button.id === 'btn-toggle-watch-expand') {
      state.watchExpanded = !state.watchExpanded;
      renderWatchlist();
      return;
    }
    if (button.id === 'btn-clear-watch') {
      coord.watchlist = [];
      state.watchExpanded = false;
      saveWatchlist();
      renderWatchlist();
      updateWorkbenchWatchButtons();
      if (state.dropOpen) renderSearchDrop();
      return;
    }
    if (button.id === 'btn-gems-filter') {
      state.gemsMinStars = !state.gemsMinStars;
      radarPanel();
      return;
    }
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
      if (!e.detail) document.querySelector(`[data-${k}="${state[k]}"]`)?.focus({ preventScroll: true });
      break;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      hideTip();
      if (state.dropOpen) {
        state.dropOpen = false;
        renderSearchDrop();
        return;
      }
    }
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        const input = $('global-search-input');
        input?.focus();
        input?.select();
        return;
      }
    }
    if (e.target === $('global-search-input') && state.dropOpen && coord.lastResults.length) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.dropIdx = (state.dropIdx + 1) % coord.lastResults.length;
        renderSearchDrop();
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.dropIdx = (state.dropIdx - 1 + coord.lastResults.length) % coord.lastResults.length;
        renderSearchDrop();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = coord.lastResults[state.dropIdx] || coord.lastResults[0];
        if (chosen) selectPlugin(chosen.key, { scroll: true });
        return;
      }
    }
    if (e.target.matches('.watch-tile,.peer-row[data-select-plugin]') && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      selectPlugin(e.target.dataset.selectPlugin, { scroll: false });
      return;
    }
    if (e.target.matches('.ev-pin') && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  renderAll();
  initCoordIndex();
  let lastWidth = innerWidth;
  window.addEventListener('resize', () => {
    if (innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    updateNav();
    hideTip();
    renderWorkbenchViz();
    historyChart();
    concentration();
    if (state.view === 'plot') supply();
  });
}

async function main() {
  const data = await readJson(join(PROJECT_ROOT, 'data/observatory-latest.json'));
  const coordGz = await readFile(join(PROJECT_ROOT, 'data/coord-index.json.gz'));
  const coordBase64 = coordGz.toString('base64');
  const html = buildHtml(data, coordBase64);

  const docsIndex = join(PROJECT_ROOT, 'docs/index.html');
  const standalone = join(PROJECT_ROOT, 'dashboard-standalone.html');

  await atomicWriteText(docsIndex, html, { checkPublic: true });
  await atomicWriteText(standalone, html, { checkPublic: true });

  console.log(JSON.stringify({
    ok: true,
    bytes: Buffer.byteLength(html, 'utf8'),
    coord_gz_bytes: coordGz.length,
    outputs: ['docs/index.html', 'dashboard-standalone.html'],
  }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
