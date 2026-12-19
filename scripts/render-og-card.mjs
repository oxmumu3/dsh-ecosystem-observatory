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
  const { funnel: f, meta, timeline } = data;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
  const fmt = n => Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
  const percent = (n, base) => (100 * n / base).toFixed(1) + '%';
  const day = date => Date.parse(date + 'T00:00:00Z') / 86400000;
  const pts = timeline.points.filter(p => Number.isFinite(p.market_index_count));
  const first = pts[0], last = pts.at(-1);
  const vals = pts.map(p => p.market_index_count);
  const low = Math.min(...vals), high = Math.max(...vals);
  const x = p => 16 + 734 * (day(p.date) - day(first.date)) / Math.max(1, day(last.date) - day(first.date));
  const y = p => 129 - 94 * (p.market_index_count - low) / Math.max(high - low, 1);
  let gaps = '', segments = '';
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const adjacent = day(b.date) - day(a.date) === 1;
    if (!adjacent) {
      gaps += `<rect x="${x(a)}" width="${x(b) - x(a)}" y="27" height="115" fill="url(#gap)"/>`;
    }
    segments += `<line x1="${x(a)}" y1="${y(a)}" x2="${x(b)}" y2="${y(b)}" ${
      adjacent ? 'stroke="#0062FF" stroke-width="3"' : 'stroke="#667080" stroke-width="2" stroke-dasharray="6 5"'
    }/>`;
  }
  const dots = pts.map(p => `<circle cx="${x(p)}" cy="${y(p)}" r="${p === last ? 5 : 3.5}" stroke="#0062FF" stroke-width="2" fill="${p.is_npm_proxy ? '#FFF' : '#0062FF'}"/>`).join('');
  const strata = [
    ['GitHub Topic', f.github_topic_raw, 'topic:dsh-plugin', '#111318'],
    ['Community index', f.community_total, percent(f.community_total, f.github_topic_raw) + ' indexed', '#0062FF'],
    ['Installable npm', f.market_index_count, percent(f.market_index_count, f.community_total) + ' installable', '#0A8577'],
  ];
  const growth = percent(last.market_index_count - first.market_index_count, first.market_index_count);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>DSH Ecosystem Observatory</title><style>
  * { box-sizing:border-box; margin:0 }
  body { width:1200px; height:630px; padding:36px 44px; background:#FAFAFA; color:#111318;
    font:17px/1.4 Inter,-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; font-variant-numeric:tabular-nums }
  main { background:white; border:1px solid #E4E7EC; display:grid; grid-template-rows:110px 178px 214px 54px }
  header,footer,.label { display:flex; align-items:center; justify-content:space-between }
  header,footer { padding:0 28px }
  header { border-bottom:1px solid #171717 }
  h1 { display:flex; align-items:center; gap:12px; font-size:41px; line-height:1.15; letter-spacing:-.035em; font-weight:600 }
  p { color:#667080; margin-top:6px; font-size:16px }
  .meta { text-align:right; color:#3F4652 }
  code { font:15px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace }
  section { display:grid; grid-template-columns:repeat(3,1fr); border-bottom:1px solid #E4E7EC }
  article { padding:22px 28px }
  article+article { border-left:1px solid #E4E7EC }
  .label { color:#3F4652; font-weight:600 }
  .value { font-size:56px; line-height:1; font-weight:600; letter-spacing:-.04em; margin:10px 0 12px }
  .bar { background:#F4F5F7; height:8px }
  .bar i { display:block; height:100% }
  .trend { grid-template-columns:304px 1fr; align-items:center }
  h2 { font-size:20px; font-weight:600; letter-spacing:-.02em }
  .gain { font-size:38px; font-weight:600; color:#0062FF; letter-spacing:-.04em; margin:5px 0 }
  .chart { width:766px; height:180px; display:block }
  text { font:15px ui-monospace,SFMono-Regular,Menlo,monospace; fill:#667080 }
  text.value-label { font-size:17px; font-weight:600; fill:#111318 }
  footer { color:#3F4652; white-space:nowrap; font-size:15px }
  </style></head><body><main>
    <header><div><h1><svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M1 14C4 8 10 7 15 11Q21 16 23 10Q19 10 18 5Q22 5 24 8Q24 4 28 3Q28 9 25 11C24 21 16 25 8 21Q3 20 1 14ZM6 13a1 1 0 1 0 2 0 1 1 0 1 0-2 0ZM10 17Q15 21 20 16Q16 22 10 17Z"/></svg>DSH Ecosystem Observatory</h1>
      <p>DeepSeek Harness plugin ecosystem · Independent community snapshot</p></div>
      <div class="meta">${esc(meta.snapshot_date)}<p><code>${esc(f.host.latest_release)}</code> · ${fmt(f.host.stars)} stars</p></div>
    </header>
    <section>${strata.map(([label,n,detail,color]) => `<article><div class="label">${label}</div>
      <div class="value">${fmt(n)}</div><div class="bar"><i style="width:${100*n/f.github_topic_raw}%;background:${color}"></i></div>
      <p style="color:${color}">${esc(detail)}</p></article>`).join('')}</section>
    <section class="trend"><article><h2>Installable index</h2>
      <div class="gain">${last.market_index_count >= first.market_index_count ? '+' : ''}${growth}</div>
      <p>${first.is_npm_proxy ? 'From the npm proxy baseline' : 'From the first snapshot'}</p><p>Dashed spans mark data gaps</p></article>
      <svg class="chart" viewBox="0 0 766 180">
        <defs><pattern id="gap" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V8" stroke="#E4E7EC" stroke-width="2"/></pattern></defs>
        <path d="M16 27H750M16 84H750M16 142H750" stroke="#E4E7EC"/>${gaps}${segments}${dots}
        <text x="16" y="${y(first)-14}" class="value-label">${fmt(first.market_index_count)}</text>
        <text x="750" y="${y(last)-14}" text-anchor="end" class="value-label">${fmt(last.market_index_count)}</text>
        <text x="16" y="168">${esc(first.date)}</text><text x="750" y="168" text-anchor="end">${esc(last.date)}</text>
      </svg>
    </section>
    <footer><span>30d rolling downloads · ${esc(meta.downloads_window.start)} – ${esc(meta.downloads_window.end)}</span><b>awesome-dsh-plugin.com · npm · GitHub</b></footer>
  </main></body></html>`;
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
