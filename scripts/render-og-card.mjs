import { existsSync, statSync } from 'node:fs';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import { PROJECT_ROOT, readJson } from './lib/utils.mjs';

import { gunzipSync } from 'node:zlib';
import { makeUniverse } from './lib/universe.mjs';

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

async function loadUniverse({ snapshot_date, downloads_window }) {
  const load = async key => JSON.parse(gunzipSync(await readFile(join(PROJECT_ROOT, 'data', key + '-index.json.gz'))));
  const [coord, research] = await Promise.all([load('coord'), load('research')]);
  if (coord.latest_date !== snapshot_date || research.date !== snapshot_date ||
      research.window.start !== downloads_window.start || research.window.end !== downloads_window.end ||
      coord.rows.length !== research.extra.length) throw new Error('Mismatched OG snapshot data');
  const items = coord.rows.map(([name, , npm, category, , dlMirror], i) => {
    const [dlNpm, status] = research.extra[i];
    return { npmLower: (npm === '=' ? name : npm || '').toLowerCase(), cat: coord.cats[category], status, dlNpm, dlMirror };
  });
  return makeUniverse(items);
}

function buildOgHtml(data, items) {
  const { funnel: f, meta, timeline } = data;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
  const fmt = (n) => Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
  const pct = (n, base) => (base > 0 ? (100 * n / base).toFixed(1) + '%' : '0.0%');
  const day = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;

  const pts = (timeline?.points || []).filter((p) => !p.is_npm_proxy && Number.isFinite(p.market_index_count));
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

  const total = items.reduce((n, p) => n + p.dlNpm, 0);
  const over = items.filter(p => p.dlNpm >= 500).length;
  const strata = [
    { label: 'Catalog entries', value: fmt(f.community_total), sub: 'Includes listings without npm packages', pill: 'Community' },
    { label: 'Matched packages', value: fmt(items.length), sub: 'Unique names with both feeds aligned', pill: 'Same dates' },
    { label: '30-day downloads', value: fmt(total), sub: 'Registry counts in the catalog snapshot', pill: 'npm' },
    { label: 'Packages with ≥500', value: fmt(over), sub: 'Share of matched packages · npm only', pill: pct(over, items.length) },
  ];

  const growthPct = first.market_index_count > 0
    ? ((100 * (last.market_index_count - first.market_index_count)) / first.market_index_count).toFixed(1)
    : '0.0';
  const growthSign = last.market_index_count >= first.market_index_count ? '+' : '';

  const categories = new Map();
  for (const p of items) {
    if (p.ambiguous) continue;
    const row = categories.get(p.cat) || { category: p.cat, downloads: 0, count: 0 };
    row.count++;
    row.downloads += p.dlNpm;
    categories.set(p.cat, row);
  }
  const leaders = [...categories.values()].sort((a, b) => b.downloads - a.downloads).slice(0, 4);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>DSH Plugin Observatory</title>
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
  .category-list {
    display: flex;
    flex-direction: column;
    justify-content: center;
    flex: 1;
    margin-top: 8px;
  }
  .category-row {
    display: grid;
    grid-template-columns: 145px 1fr 70px;
    align-items: center;
    gap: 12px;
    padding: 6px 0;
    border-bottom: 1px solid #F0F0F2;
  }
  .category-row:last-child {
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
          <h1>DSH Plugin Observatory</h1>
          <span class="pill" style="background:rgba(0,104,214,0.08);color:#0068D6"><i class="dot" style="background:#0068D6"></i>V11 · Flash + Pro</span>
        </div>
        <p class="subtitle">Independent DeepSeek Harness catalog · Review the evidence behind peer groups and compare downloads over the same 30 days.</p>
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
          <span class="pill" style="background:#EFF6FF;color:#0056B3;padding:2px 8px;font-size:11.5px">${esc(s.pill)}</span>
        </div>
        <div class="kpi-val">${esc(s.value)}</div>
        <div>
          <div class="kpi-sub">${esc(s.sub)}</div>
        </div>
      </article>`).join('')}
    </section>

    <section class="split">
      <div class="pane-left">
        <div>
          <div class="pane-head">
            <span class="pane-title">npm market index entries</span>
            <span class="pill mono" style="background:rgba(0,104,214,0.08);color:#0068D6">${growthSign}${growthPct}% since ${esc(first.date)}</span>
          </div>
          <p class="pane-note">Index size over time · Striped areas mark days without snapshots.</p>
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
            <span class="pane-title">Top categories by downloads</span>
            <span class="pill" style="background:rgba(13,122,107,0.08);color:#0D7A6B"><i class="dot" style="background:#0D7A6B"></i>npm · 30 days</span>
          </div>
          <p class="pane-note">Share of all matched downloads · Cross-listings excluded from ranks</p>
        </div>
        <div class="category-list">
          ${leaders.map((c) => {
            const barW = 100 * c.downloads / Math.max(1, leaders[0].downloads);
            return `
            <div class="category-row">
              <div>
                <div class="cat-name mono">${esc(c.category)}</div>
                <div class="cat-meta">${fmt(c.downloads)} downloads</div>
              </div>
              <div class="ratio-bar"><i style="width:${barW.toFixed(1)}%"></i></div>
              <span class="pill mono" style="background:rgba(13,122,107,0.08);color:#0D7A6B;padding:2px 9px;font-size:11.5px">${pct(c.downloads, total)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    </section>

    <footer>
      <span>npm registry · ${esc(meta.downloads_window.start)} – ${esc(meta.downloads_window.end)} UTC · Counts may include automated downloads.</span>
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
  const data = await readJson(join(PROJECT_ROOT, 'data/observatory-latest.json'));
  const html = buildOgHtml(data, await loadUniverse(data.meta));
  if (process.argv.includes('--html-only')) {
    const dir = join(PROJECT_ROOT, '.local');
    await mkdir(dir, { recursive: true });
    const preview = join(dir, 'og-preview.html');
    await writeFile(preview, html, 'utf8');
    console.log(JSON.stringify({ ok: true, preview }));
    return;
  }

  if (process.env.CODEX_SANDBOX) {
    console.error('Refusing headless shell launch inside CODEX_SANDBOX.');
    process.exit(78);
  }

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
