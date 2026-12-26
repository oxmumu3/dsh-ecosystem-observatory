import { existsSync, statSync } from 'node:fs';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import { gunzipSync } from 'node:zlib';
import { PROJECT_ROOT, readJson } from './lib/utils.mjs';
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

async function loadSnapshot({ snapshot_date, downloads_window }) {
  const load = async (key) => JSON.parse(gunzipSync(await readFile(join(PROJECT_ROOT, 'data', `${key}-index.json.gz`))));
  const [coord, research] = await Promise.all([load('coord'), load('research')]);
  if (
    coord.latest_date !== snapshot_date ||
    research.date !== snapshot_date ||
    research.window.start !== downloads_window.start ||
    research.window.end !== downloads_window.end ||
    coord.rows.length !== research.extra.length
  ) {
    throw new Error('Mismatched OG snapshot data');
  }
  const rawItems = coord.rows.map(([name, , npm, category, , dlMirror], i) => {
    const [dlNpm, status, , , ai] = research.extra[i];
    return {
      npmLower: (npm === '=' ? name : npm || '').toLowerCase(),
      cat: coord.cats[category],
      status,
      dlNpm,
      dlMirror,
      ai,
    };
  });
  return { items: makeUniverse(rawItems), research };
}

function buildOgHtml(data, { items, research }) {
  const { funnel: f, meta, timeline } = data;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
  const fmt = (n) => Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
  const pct = (n, base) => (base > 0 ? `${(100 * n / base).toFixed(1)}%` : '0.0%');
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
      fills += `<polygon points="${x(a).toFixed(1)},128 ${x(a).toFixed(1)},${y(a).toFixed(1)} ${x(b).toFixed(1)},${y(b).toFixed(1)} ${x(b).toFixed(1)},128" fill="rgba(17,95,207,0.07)"/>`;
    }
    segments += `<line x1="${x(a).toFixed(1)}" y1="${y(a).toFixed(1)}" x2="${x(b).toFixed(1)}" y2="${y(b).toFixed(1)}" ${
      adjacent
        ? 'stroke="#115FCF" stroke-width="2.6" stroke-linecap="round"'
        : 'stroke="#616572" stroke-width="1.8" stroke-dasharray="5 4"'
    }/>`;
  }
  const dots = pts.map((p) => {
    const isLast = p === last;
    return `<circle cx="${x(p).toFixed(1)}" cy="${y(p).toFixed(1)}" r="${isLast ? 4.6 : 3}" stroke="#115FCF" stroke-width="2" fill="${p.is_npm_proxy ? '#FFFFFF' : '#115FCF'}"/>`;
  }).join('');

  const totalNpm = items.reduce((n, p) => n + p.dlNpm, 0);
  const over500 = items.filter((p) => p.dlNpm >= 500).length;
  const over500Downloads = items.filter((p) => p.dlNpm >= 500).reduce((n, p) => n + p.dlNpm, 0);
  const readmeCount = research?.counts?.readmes ?? 0;
  const proCount = research?.counts?.pro ?? 0;
  const taskDefs = research?.tasks || {};
  const taskTotal = Object.keys(taskDefs).length;

  const strata = [
    {
      label: 'Catalog listings',
      value: fmt(f.community_total),
      barPct: Math.min(100, (100 * readmeCount) / Math.max(1, f.community_total)),
      color: '#101725',
      sub: `${fmt(readmeCount)} README docs · ${fmt(taskTotal)} tracks`,
      pill: `${pct(readmeCount, f.community_total)} docs`,
      pillBg: '#F4F4F5',
      pillFg: '#41495B',
    },
    {
      label: 'Aligned npm sample',
      value: fmt(items.length),
      barPct: Math.min(100, (100 * items.length) / Math.max(1, f.community_total)),
      color: '#115FCF',
      sub: 'Unique packages · both feeds aligned',
      pill: 'Same 30d',
      pillBg: 'rgba(17,95,207,0.09)',
      pillFg: '#115FCF',
    },
    {
      label: '30-day npm pulls',
      value: fmt(totalNpm),
      barPct: Math.min(100, (100 * over500Downloads) / Math.max(1, totalNpm)),
      color: '#0D7A6B',
      sub: 'Registry snapshot · incl. automation',
      pill: 'npm feed',
      pillBg: 'rgba(13,122,107,0.09)',
      pillFg: '#0D7A6B',
    },
    {
      label: 'Packages ≥500',
      value: fmt(over500),
      barPct: Math.min(100, (100 * over500) / Math.max(1, items.length)),
      color: '#067647',
      sub: `${fmt(proCount)} multi-pass Pro + audit checked`,
      pill: pct(over500, items.length),
      pillBg: 'rgba(6,118,71,0.09)',
      pillFg: '#067647',
    },
  ];

  const growthPct = first.market_index_count > 0
    ? ((100 * (last.market_index_count - first.market_index_count)) / first.market_index_count).toFixed(1)
    : '0.0';
  const growthSign = last.market_index_count >= first.market_index_count ? '+' : '';

  const taskMap = new Map();
  for (const p of items) {
    const primaryJob = (p.ai?.tasks || []).find((id) => taskDefs[id]?.axis === 'job');
    if (!primaryJob) continue;
    const row = taskMap.get(primaryJob) || {
      id: primaryJob,
      en: taskDefs[primaryJob].en,
      downloads: 0,
      count: 0,
    };
    row.count += 1;
    row.downloads += p.dlNpm;
    taskMap.set(primaryJob, row);
  }
  const topTasks = [...taskMap.values()].sort((a, b) => b.downloads - a.downloads).slice(0, 4);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>DSH Ecosystem Observatory · V12</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 630px;
    padding: 28px 34px;
    background: #F6F7F9;
    color: #101725;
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
    gap: 11px;
  }
  h1 {
    font-size: 30px;
    font-weight: 650;
    line-height: 1.12;
    letter-spacing: -0.035em;
    color: #101725;
  }
  .subtitle {
    margin-top: 6px;
    font-size: 13.8px;
    color: #616572;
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
    color: #41495B;
  }
  .telemetry {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border-bottom: 1px solid #F0F0F2;
  }
  .kpi {
    padding: 17px 23px 15px;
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
    color: #41495B;
    white-space: nowrap;
  }
  .kpi-val {
    font-size: 37px;
    font-weight: 650;
    line-height: 1.02;
    letter-spacing: -0.04em;
    color: #101725;
    margin: 7px 0 9px;
    white-space: nowrap;
  }
  .track {
    height: 4.5px;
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
    font-size: 12px;
    color: #616572;
    white-space: nowrap;
  }
  .split {
    display: grid;
    grid-template-columns: 644px 1fr;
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
    font-weight: 650;
    letter-spacing: -0.02em;
    color: #101725;
  }
  .pane-note {
    font-size: 12.2px;
    color: #616572;
    margin-top: 3px;
  }
  .chart {
    width: 592px;
    height: 158px;
    display: block;
  }
  .chart text {
    font: 12.5px ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace;
    fill: #616572;
  }
  .chart text.val-tag {
    font-size: 13.5px;
    font-weight: 600;
    fill: #101725;
  }
  .task-list {
    display: flex;
    flex-direction: column;
    justify-content: center;
    flex: 1;
    margin-top: 6px;
  }
  .task-row {
    display: grid;
    grid-template-columns: 184px 1fr 62px;
    align-items: center;
    gap: 12px;
    padding: 7px 0;
    border-bottom: 1px solid #F0F0F2;
  }
  .task-row:last-child {
    border-bottom: 0;
  }
  .task-name {
    font-size: 13px;
    font-weight: 600;
    color: #101725;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .task-meta {
    font-size: 11.5px;
    color: #616572;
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
    font-size: 12.3px;
    color: #616572;
  }
  footer strong {
    color: #41495B;
    font-weight: 500;
  }
</style>
</head>
<body>
  <main>
    <header>
      <div>
        <div class="brand-row">
          <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true"><path fill="#115FCF" fill-rule="evenodd" d="M1 14C4 8 10 7 15 11Q21 16 23 10Q19 10 18 5Q22 5 24 8Q24 4 28 3Q28 9 25 11C24 21 16 25 8 21Q3 20 1 14ZM6 13a1 1 0 1 0 2 0 1 1 0 1 0-2 0ZM10 17Q15 21 20 16Q16 22 10 17Z"/></svg>
          <h1>DSH Ecosystem Observatory</h1>
          <span class="pill" style="background:rgba(17,95,207,0.09);color:#115FCF"><i class="dot" style="background:#115FCF"></i>V20 · Creator &amp; Peer Benchmark</span>
        </div>
        <p class="subtitle">Search any DeepSeek Harness plugin · Compare aligned 30-day pulls, closest task peers &amp; multi-pass README evidence</p>
      </div>
      <div class="meta-right">
        <span class="pill mono" style="background:#F4F4F5;color:#101725">Snapshot ${esc(meta.snapshot_date)}</span>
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
            <span class="pane-title">npm market index entries</span>
            <span class="pill mono" style="background:rgba(17,95,207,0.09);color:#115FCF">${growthSign}${growthPct}% since ${esc(first.date)}</span>
          </div>
          <p class="pane-note">Observed catalog snapshots · Hatched intervals &amp; dashed bridges mark unmeasured days</p>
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
            <span class="pane-title">Top primary user tasks</span>
            <span class="pill" style="background:rgba(13,122,107,0.09);color:#0D7A6B"><i class="dot" style="background:#0D7A6B"></i>${research.counts.pending ? fmt(research.counts.pending)+' pending' : 'Review complete'}</span>
          </div>
          <p class="pane-note">30-day npm share across verified primary-task tracks</p>
        </div>
        <div class="task-list">
          ${topTasks.map((t) => {
            const barW = (100 * t.downloads) / Math.max(1, topTasks[0].downloads);
            return `
            <div class="task-row">
              <div>
                <div class="task-name">${esc(t.en)}</div>
                <div class="task-meta mono">${fmt(t.count)} pkgs · ${fmt(t.downloads)}</div>
              </div>
              <div class="ratio-bar"><i style="width:${barW.toFixed(1)}%"></i></div>
              <span class="pill mono" style="background:rgba(13,122,107,0.09);color:#0D7A6B;padding:2px 9px;font-size:11.5px;justify-content:center">${pct(t.downloads, totalNpm)}</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    </section>

    <footer>
      <span>${esc(meta.downloads_window.start)} – ${esc(meta.downloads_window.end)} UTC · Downloads include automated requests · Track labels may overlap</span>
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
  const html = buildOgHtml(data, await loadSnapshot(data.meta));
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
