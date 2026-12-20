import { existsSync, statSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import { PROJECT_ROOT, readJson } from './lib/utils.mjs';

const require = createRequire(import.meta.url);
const execFileAsync = promisify(execFile);
const RUNTIME_ROOT = process.env.HF_RUNTIME_ROOT || join(os.homedir(), '.local', 'share', 'hyperframes-runtime');
const SAFE_SHELL = join(RUNTIME_ROOT, 'safe-browser', 'chrome-headless-shell');
const PUPPETEER_CORE = join(RUNTIME_ROOT, 'node_modules', 'puppeteer-core');
const LINUX_CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
].filter(Boolean);

function buildOgHtml(data) {
  const { funnel: f, meta, timeline, visibility, creators, blue_ocean_guide: bog } = data;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
  const fmt = (n) => Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
  const pct = (n, base) => (base > 0 ? (100 * n / base).toFixed(1) + '%' : '0.0%');
  const day = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;

  const pts = (timeline?.points || []).filter((p) => Number.isFinite(p.market_index_count));
  const first = pts[0] || { date: meta.snapshot_date, market_index_count: f.market_index_count, is_npm_proxy: false };
  const last = pts.at(-1) || first;
  const vals = pts.map((p) => p.market_index_count);
  const low = vals.length ? Math.min(...vals) : 0;
  const high = vals.length ? Math.max(...vals) : 1;

  const xL = 14;
  const xR = 602;
  const yTop = 26;
  const yBot = 120;
  const spanDays = Math.max(1, day(last.date) - day(first.date));
  const x = (p) => xL + (xR - xL) * (day(p.date) - day(first.date)) / spanDays;
  const y = (p) => yBot - (yBot - yTop) * (p.market_index_count - low) / Math.max(high - low, 1);

  let gaps = '';
  let fills = '';
  let segments = '';
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const adjacent = day(b.date) - day(a.date) === 1;
    if (!adjacent) {
      gaps += `<rect x="${x(a).toFixed(1)}" width="${Math.max(1, x(b) - x(a)).toFixed(1)}" y="18" height="110" fill="url(#gap)"/>`;
    } else {
      fills += `<polygon points="${x(a).toFixed(1)},128 ${x(a).toFixed(1)},${y(a).toFixed(1)} ${x(b).toFixed(1)},${y(b).toFixed(1)} ${x(b).toFixed(1)},128" fill="rgba(0,104,214,0.06)"/>`;
    }
    segments += `<line x1="${x(a).toFixed(1)}" y1="${y(a).toFixed(1)}" x2="${x(b).toFixed(1)}" y2="${y(b).toFixed(1)}" ${
      adjacent
        ? 'stroke="#0068D6" stroke-width="2.6" stroke-linecap="round"'
        : 'stroke="#71717A" stroke-width="1.8" stroke-dasharray="5 4"'
    }/>`;
  }
  const dots = pts.map((p) => {
    const isLast = p === last;
    return `<circle cx="${x(p).toFixed(1)}" cy="${y(p).toFixed(1)}" r="${isLast ? 4.6 : 3}" stroke="#0068D6" stroke-width="2" fill="${p.is_npm_proxy ? '#FFFFFF' : '#0068D6'}"/>`;
  }).join('');

  const activeCount = visibility?.effective_plugins_count ?? 0;
  const activePct = Number.isFinite(visibility?.effective_plugins_pct)
    ? `${visibility.effective_plugins_pct.toFixed(1)}%`
    : pct(activeCount, f.market_index_count);
  const ownerCount = creators?.unique_owners ?? 0;

  const strata = [
    {
      label: 'GitHub Topic',
      value: fmt(f.github_topic_raw),
      barPct: 100,
      color: '#18181B',
      sub: 'topic:dsh-plugin raw',
      pill: 'Raw baseline',
      pillBg: '#F4F4F5',
      pillFg: '#3F3F46',
    },
    {
      label: 'Community Catalog',
      value: fmt(f.community_total),
      barPct: Math.min(100, (100 * f.community_total) / Math.max(1, f.github_topic_raw)),
      color: '#0068D6',
      sub: `${fmt(ownerCount)} creators indexed`,
      pill: `${pct(f.community_total, f.github_topic_raw)} of topic`,
      pillBg: 'rgba(0,104,214,0.08)',
      pillFg: '#0068D6',
    },
    {
      label: 'Installable npm',
      value: fmt(f.market_index_count),
      barPct: Math.min(100, (100 * f.market_index_count) / Math.max(1, f.community_total)),
      color: '#0D7A6B',
      sub: 'format:1 standard registry',
      pill: `${pct(f.market_index_count, f.community_total)} of catalog`,
      pillBg: 'rgba(13,122,107,0.08)',
      pillFg: '#0D7A6B',
    },
    {
      label: 'Active ≥500',
      value: fmt(activeCount),
      barPct: Math.min(100, Number.parseFloat(activePct) || 0),
      color: '#067647',
      sub: '30d npmmirror ≥500',
      pill: `${activePct} active`,
      pillBg: 'rgba(6,118,71,0.08)',
      pillFg: '#067647',
    },
  ];

  const growthPct = first.market_index_count > 0
    ? ((100 * (last.market_index_count - first.market_index_count)) / first.market_index_count).toFixed(1)
    : '0.0';
  const growthSign = last.market_index_count >= first.market_index_count ? '+' : '';

  const blueTracks = (bog?.blue_categories || []).slice(0, 4);
  const maxBlueRatio = Math.max(1.5, ...blueTracks.map((c) => c.ratio_mirror_ex_top3 || c.ratio_mirror || 1));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>DSH Ecosystem Observatory</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 630px;
    padding: 28px 34px;
    background: #FAFAFA;
    color: #09090B;
    font: 14px/1.4 Inter, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
    font-variant-numeric: tabular-nums;
    -webkit-font-smoothing: antialiased;
  }
  main {
    width: 100%;
    height: 100%;
    background: #FFFFFF;
    border: 1px solid #E4E4E7;
    border-radius: 12px;
    overflow: hidden;
    display: grid;
    grid-template-rows: 96px 158px 270px 48px;
  }
  .mono {
    font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
    font-variant-numeric: tabular-nums;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.3;
    white-space: nowrap;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    display: inline-block;
  }
  header {
    padding: 0 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid #E4E4E7;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  h1 {
    font-size: 31px;
    font-weight: 600;
    line-height: 1.12;
    letter-spacing: -0.035em;
    color: #09090B;
  }
  .subtitle {
    margin-top: 6px;
    font-size: 14px;
    color: #71717A;
    letter-spacing: -0.005em;
  }
  .meta-right {
    text-align: right;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 7px;
  }
  .host-line {
    font-size: 13px;
    color: #3F3F46;
  }
  .telemetry {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border-bottom: 1px solid #F0F0F2;
  }
  .kpi {
    padding: 18px 24px 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .kpi + .kpi {
    border-left: 1px solid #F0F0F2;
  }
  .kpi-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .kpi-label {
    font-size: 13px;
    font-weight: 500;
    color: #3F3F46;
    white-space: nowrap;
  }
  .kpi-val {
    font-size: 42px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.04em;
    color: #09090B;
    margin: 8px 0 10px;
  }
  .track {
    height: 5px;
    background: #F4F4F5;
    border-radius: 999px;
    overflow: hidden;
    margin-bottom: 7px;
  }
  .track > i {
    display: block;
    height: 100%;
    border-radius: 999px;
  }
  .kpi-sub {
    font-size: 12.5px;
    color: #71717A;
  }
  .split {
    display: grid;
    grid-template-columns: 658px 1fr;
    border-bottom: 1px solid #E4E4E7;
  }
  .pane-left {
    padding: 20px 26px 18px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .pane-right {
    padding: 20px 26px 18px;
    border-left: 1px solid #F0F0F2;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .pane-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .pane-title {
    font-size: 15.5px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: #09090B;
  }
  .pane-note {
    font-size: 12.5px;
    color: #71717A;
    margin-top: 3px;
  }
  .chart {
    width: 606px;
    height: 158px;
    display: block;
  }
  .chart text {
    font: 12.5px ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace;
    fill: #71717A;
  }
  .chart text.val-tag {
    font-size: 13.5px;
    font-weight: 600;
    fill: #09090B;
  }
  .blue-list {
    display: flex;
    flex-direction: column;
    justify-content: center;
    flex: 1;
    margin-top: 8px;
  }
  .blue-row {
    display: grid;
    grid-template-columns: 154px 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 11px 0;
    border-bottom: 1px solid #F0F0F2;
  }
  .blue-row:last-child {
    border-bottom: 0;
  }
  .cat-name {
    font-size: 13.5px;
    font-weight: 600;
    color: #09090B;
  }
  .cat-meta {
    font-size: 11.5px;
    color: #71717A;
    margin-top: 2px;
    white-space: nowrap;
  }
  .ratio-bar {
    height: 6px;
    background: #F4F4F5;
    border-radius: 999px;
    overflow: hidden;
  }
  .ratio-bar > i {
    display: block;
    height: 100%;
    background: #0D7A6B;
    border-radius: 999px;
  }
  footer {
    padding: 0 28px;
    background: #FAFAFA;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12.5px;
    color: #71717A;
  }
  footer strong {
    color: #3F3F46;
    font-weight: 500;
  }
</style>
</head>
<body>
  <main>
    <header>
      <div>
        <div class="brand-row">
          <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true"><path fill="#09090B" fill-rule="evenodd" d="M1 14C4 8 10 7 15 11Q21 16 23 10Q19 10 18 5Q22 5 24 8Q24 4 28 3Q28 9 25 11C24 21 16 25 8 21Q3 20 1 14ZM6 13a1 1 0 1 0 2 0 1 1 0 1 0-2 0ZM10 17Q15 21 20 16Q16 22 10 17Z"/></svg>
          <h1>DSH Ecosystem Observatory</h1>
          <span class="pill" style="background:rgba(0,104,214,0.08);color:#0068D6"><i class="dot" style="background:#0068D6"></i>Creator BI &amp; Supply-Demand</span>
        </div>
        <p class="subtitle">Independent DeepSeek Harness plugin catalog analytics · Category distribution, milestone ladder &amp; 0.3.x readiness</p>
      </div>
      <div class="meta-right">
        <span class="pill mono" style="background:#F4F4F5;color:#09090B">Snapshot ${esc(meta.snapshot_date)}</span>
        <div class="host-line mono">${esc(f.host.latest_release)} · ★ ${fmt(f.host.stars)}</div>
      </div>
    </header>

    <section class="telemetry">
      ${strata.map((s) => `
      <article class="kpi">
        <div class="kpi-top">
          <span class="kpi-label">${esc(s.label)}</span>
          <span class="pill" style="background:${s.pillBg};color:${s.pillFg};padding:2px 8px;font-size:11.5px">${esc(s.pill)}</span>
        </div>
        <div class="kpi-val">${esc(s.value)}</div>
        <div>
          <div class="track"><i style="width:${s.barPct.toFixed(1)}%;background:${s.color}"></i></div>
          <div class="kpi-sub">${esc(s.sub)}</div>
        </div>
      </article>`).join('')}
    </section>

    <section class="split">
      <div class="pane-left">
        <div>
          <div class="pane-head">
            <span class="pane-title">Installable npm Catalog Trajectory</span>
            <span class="pill mono" style="background:rgba(0,104,214,0.08);color:#0068D6">${growthSign}${growthPct}% since ${esc(first.date)}</span>
          </div>
          <p class="pane-note">${first.is_npm_proxy ? 'Anchored to npm proxy baseline' : 'Observed daily snapshots'} · Hatched spans &amp; dashed bridges mark uninterpolated data gaps</p>
        </div>
        <svg class="chart" viewBox="0 0 616 158">
          <defs>
            <pattern id="gap" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <path d="M0 0V8" stroke="#EBEBEF" stroke-width="2.2"/>
            </pattern>
          </defs>
          <path d="M14 18H602M14 73H602M14 128H602" stroke="#F0F0F2" stroke-width="1"/>
          ${gaps}${fills}${segments}${dots}
          <text x="${xL}" y="${Math.max(15, y(first) - 10).toFixed(1)}" class="val-tag">${fmt(first.market_index_count)}</text>
          <text x="${xR}" y="${Math.max(15, y(last) - 10).toFixed(1)}" text-anchor="end" class="val-tag">${fmt(last.market_index_count)}</text>
          <text x="${xL}" y="150">${esc(first.date)}</text>
          <text x="${xR}" y="150" text-anchor="end">${esc(last.date)}</text>
        </svg>
      </div>

      <div class="pane-right">
        <div>
          <div class="pane-head">
            <span class="pane-title">Blue-Ocean Track Signals</span>
            <span class="pill" style="background:rgba(13,122,107,0.08);color:#0D7A6B"><i class="dot" style="background:#0D7A6B"></i>Ex-Top3 ≥ 0.70×</span>
          </div>
          <p class="pane-note">Tracks with >1.1× demand/supply and healthy non-head depth</p>
        </div>
        <div class="blue-list">
          ${blueTracks.map((c) => {
            const exRatio = Number.isFinite(c.ratio_mirror_ex_top3) ? c.ratio_mirror_ex_top3 : c.ratio_mirror;
            const barW = Math.min(100, Math.max(14, (100 * exRatio) / maxBlueRatio));
            return `
            <div class="blue-row">
              <div>
                <div class="cat-name mono">${esc(c.category)}</div>
                <div class="cat-meta">${fmt(c.count)} plugins · ${Number(c.active_500_pct ?? 0).toFixed(1)}% ≥500</div>
              </div>
              <div class="ratio-bar"><i style="width:${barW.toFixed(1)}%"></i></div>
              <span class="pill mono" style="background:rgba(13,122,107,0.08);color:#0D7A6B;padding:2px 9px;font-size:11.5px">${Number(exRatio).toFixed(2)}×</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    </section>

    <footer>
      <span>30d rolling downloads (${esc(meta.downloads_window.start)} – ${esc(meta.downloads_window.end)}) · Inline Plugin BI · 5-Rung Ladder · Zero-Key DSH Handoff</span>
      <strong>awesome-dsh-plugin.com · npm · GitHub</strong>
    </footer>
  </main>
</body>
</html>`;
}

async function renderWithLinuxChrome(html, outPath) {
  const chromeBin = LINUX_CHROME_CANDIDATES.find((bin) => existsSync(bin));
  if (!chromeBin) {
    throw new Error('No headless Chromium/Chrome binary found on Linux runner');
  }
  const tmpHtmlPath = join(os.tmpdir(), `dsh-obs-og-${randomUUID()}.html`);
  await writeFile(tmpHtmlPath, html, 'utf8');
  try {
    await execFileAsync(chromeBin, [
      '--headless=new',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--hide-scrollbars',
      '--window-size=1200,630',
      `--screenshot=${outPath}`,
      pathToFileURL(tmpHtmlPath).href,
    ], { timeout: 45000 });
  } finally {
    await unlink(tmpHtmlPath).catch(() => {});
  }
  if (!existsSync(outPath) || statSync(outPath).size <= 5000) {
    throw new Error(`Rendered OG card missing or too small: ${outPath}`);
  }
}

async function main() {
  if (process.env.CODEX_SANDBOX) {
    console.error('Refusing headless shell launch inside CODEX_SANDBOX.');
    process.exit(78);
  }

  const data = await readJson(join(PROJECT_ROOT, 'data/observatory-latest.json'));
  const html = buildOgHtml(data);
  const outPath = join(PROJECT_ROOT, 'docs/og-card.png');

  if (existsSync(SAFE_SHELL) && existsSync(PUPPETEER_CORE)) {
    const puppeteer = require(PUPPETEER_CORE);
    const browser = await puppeteer.launch({
      executablePath: SAFE_SHELL,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
      await page.setContent(html, { waitUntil: 'load' });
      await page.screenshot({ path: outPath, type: 'png' });
    } finally {
      await browser.close();
    }
    console.log(JSON.stringify({ ok: true, engine: 'safe-headless-shell', og_card: outPath }));
    return;
  }

  if (process.platform === 'darwin') {
    console.error(`Missing safe headless-shell or puppeteer-core under ${RUNTIME_ROOT}`);
    process.exit(78);
  }

  await renderWithLinuxChrome(html, outPath);
  console.log(JSON.stringify({ ok: true, engine: 'linux-chrome', og_card: outPath }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
