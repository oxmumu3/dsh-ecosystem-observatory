import { withheld } from './lib/review-state.mjs';
import { validateRanges } from './lib/quality.mjs';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { readdir, readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { PROJECT_ROOT, assertCleanBranding, assertPublicText, daysBetween, getArchiveRoot, isIsoDate, readJson } from './lib/utils.mjs';
import { observations, makeUniverse } from './lib/universe.mjs';
import { featurePolicy, projectFeatures, required } from './lib/features.mjs';
import { adjudicate, auditPolicy } from './lib/focus.mjs';
import { models, policy, priority } from './lib/llm-tracks.mjs';
import { publicDescription } from './lib/public-description.mjs';

const count = (value) => Number.isSafeInteger(value) && value >= 0;
const check = (condition, message) => { if (!condition) throw new Error(message); };

function validateVerified(name, v, window) {
  const expect = (condition, field) => check(condition, 'Inconsistent verified ' + field + ' for ' + name);
  expect(v.start === window.start && v.end === window.end, 'window');
  expect(Number.isFinite(Date.parse(v.checkedAt)) && Date.parse(v.checkedAt) >= Date.parse(v.end) + 86400000, 'check date');
  expect(v.first === null || isIsoDate(v.first), 'first publication');
  for (const field of ['npm', 'mirror', 'total', 'day', 'life', 'versions', 'releaseDays']) {
    expect(v[field] === null || count(v[field]), field);
  }
  const complete = v.npm !== null && v.mirror !== null;
  expect(v.total === (complete ? v.npm + v.mirror : null), 'two-source total');
  expect(v.life === null || (v.npm !== null && v.first && v.life >= v.npm), 'cumulative downloads');
  const status = v.npm === null && v.mirror === null ? 'unavailable'
    : complete && v.life !== null && v.versions !== null ? 'ok' : 'partial';
  expect(v.status === status && (status === 'ok' || Object.keys(v.issues).length), 'coverage status');
  expect(!v.cached || Object.keys(v.retryIssues).length, 'cache provenance');
  expect(Array.isArray(v.series) && v.series.length === (v.npm === null ? 0 : window.days), 'series length');
  expect(v.day === (v.series.at(-1)?.n ?? null), 'last day');
  if (v.series.length) expect(v.series.reduce((n, day) => n + day.n, 0) === v.npm, 'daily sum');
  const byDate = new Map();
  expect(v.releases === null || Array.isArray(v.releases), 'release list');
  for (const { version, at } of v.releases || []) {
    const date = at.slice(0, 10);
    expect(version && Number.isFinite(Date.parse(at)) && at.endsWith('Z') &&
      date >= window.start && date <= window.end && v.first && date >= v.first, 'release date');
    byDate.set(date, (byDate.get(date) || 0) + 1);
  }
  expect(v.versions === (v.releases?.length ?? null) && v.releaseDays === (v.releases ? byDate.size : null), 'release counts');
  for (const [i, day] of v.series.entries()) {
    expect(isIsoDate(day.date) && daysBetween(window.start, day.date) === i && count(day.n), 'daily observation');
    expect(day.versions === (v.releases ? byDate.get(day.date) || 0 : null), 'daily releases');
  }
  for (const flag of ['on', 'off']) {
    const days = v.series.filter(d => v.first && d.date >= v.first && Boolean(d.versions) === (flag === 'on'));
    const avg = days.length ? Number((days.reduce((n, d) => n + d.n, 0) / days.length).toFixed(2)) : null;
    expect(v[flag] === avg, 'release-day mean');
  }
}

const sha = (s) => createHash('sha256').update(s).digest('hex');
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const text = value => typeof value === 'string' && value.trim().length > 0;
const publicFields = new Set([
  'id', 'method', 'tasks', 'flash', 'source', 'url', 'docHash',
  'confidence', 'reason', 'scores', 'evidence', 'evidenceLines', 'firstPro', 'proof', 'phoneProof',
]);

// A README must come from this particular subproject. GitHub is insensitive to
// case in owner/repo names, but file and directory names are case-sensitive.
function directory(path = '') {
  if (!path) return '';
  try {
    const parts = path.split('/').map(decodeURIComponent);
    if (parts.some(s => !s || s === '.' || s === '..' || /[\/\\?#\x00-\x1f]/.test(s))) return null;
    return parts.join('/');
  } catch {
    return null;
  }
}

function validReadme(ai, row) {
  if (!digest(ai.docHash) || typeof ai.url !== 'string') return false;
  if (ai.source === 'npm' || ai.source === 'npm-version') {
    const match = /^https:\/\/www\.npmjs\.com\/package\/((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)(?:\/v\/(\d+\.\d+\.\d+(?:-[\w.-]+)?))?$/i.exec(ai.url);
    if (!match || !!match[2] !== (ai.source === 'npm-version')) return false;
    return !row || (match[1] === (row[2] === '=' ? row[0] : row[2]) && (!match[2] || match[2] === row[8]));
  }
  const match = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/blob\/([\w.-]+)\/(?:(.+)\/)?(README(?:\.zh-CN\.md|\.zh\.md|_CN\.md|\.rst|\.txt|\.md)?)$/i.exec(ai.url);
  if (!match || directory(match[1]) === null || directory(match[2]) === null) return false;
  const [, repo, ref, path] = match;
  const dir = directory(path);
  if (dir === null) return false;
  const versioned = ai.source === 'version';
  if (versioned && !/^v?\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(ref)) return false;
  if (!row) return true;
  const base = row[13] || 'https://github.com/' + row[1] + '/' + row[0];
  const source = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:\/tree\/([\w.-]+)\/(.+?))?\/?$/.exec(base);
  if (!source || source[1].toLowerCase() !== repo.toLowerCase()) return false;
  if (ai.source === 'root') return dir === '' && !!directory(source[3]) && ref === source[2];
  if (directory(source[3]) !== dir) return false;
  return versioned ? ref.replace(/^v/, '') === row[8].replace(/^v/, '') : ref === (source[2] || 'HEAD');
}

function validTasks(ids, definitions) {
  if (!Array.isArray(ids) || ids.length > 3 || new Set(ids).size !== ids.length) return false;
  let hasChannel = false;
  for (const id of ids) {
    if (typeof id !== 'string' || !Object.hasOwn(definitions, id)) return false;
    if (definitions[id].axis === 'channel') hasChannel = true;
    else if (hasChannel) return false;
  }
  return true;
}

// Validate the published representation alone. Raw README bodies and model
// credentials stay outside the checkout. Preliminary labels are never publishable.
function validCoverage(research) {
  const r=research.review;
  if (!r) return !research.counts.pending;
  if (r.previous) {
    const previous=Object.values(r.previous);
    if(previous.length>research.counts.pending || previous.some(x=>
      !x || Object.keys(x).length!==2 || !isIsoDate(x.as_of) || x.as_of>research.date ||
      !Array.isArray(x.tasks) || !x.tasks.length || x.tasks.length>3 || x.tasks.some(id=>!Object.hasOwn(research.tasks,id)))) return false;
  }
  const fields=['document','flash','pro','audit','facts'];
  const entries=Object.entries(r.missing || {});
  return entries.every(([k,v])=>fields.includes(k) && Number.isSafeInteger(v) && v>0)
    && entries.reduce((n,[,v])=>n+v,0)===research.counts.pending
    && (research.counts.pending ? r.mode==='partial' : r.mode==='complete')
    && isIsoDate(r.last_complete) && r.last_complete<=research.date
    && (research.counts.pending ? /^[a-f0-9]{40}$/.test(r.last_complete_revision)
      : r.last_complete===research.date && !r.last_complete_revision);
}
export function validateTrackIndex(research, { labels, rows, archive, allowPending = false }) {
  check(research.taxonomy === sha(JSON.stringify(labels)), 'Track taxonomy mismatch');
  check(research.model === 'deepseek-flash', 'Track model mismatch');
  const known = new Set(labels.map(t => t.id));
  const definitions = Object.fromEntries(labels.map(({ id, zh, en, axis }) => [id, { zh, en, axis }]));
  check(known.size > 0 && known.size === labels.length &&
    labels.every(t => text(t.id) && text(t.zh) && text(t.en) && ['job', 'channel'].includes(t.axis)) &&
    isDeepStrictEqual(research.tasks, definitions), 'Unknown track definitions');
  check(Array.isArray(research.extra) && research.extra.length > 0 &&
    (!rows || research.extra.length === rows.length) && (!archive || research.extra.length === archive.length),
    'Mismatched track index size');
  const stats = { total: research.extra.length, classified: 0, flash: 0, pro: 0, readmes: 0, versioned: 0, pending: 0 };
  const threshold=research.extra.map(row=>row?.[0]??-1).sort((a,b)=>b-a)[Math.min(299,research.extra.length-1)];
  const fallbackHashes = new Set(), fallbackUrls = new Set();
  for (const [i, row] of research.extra.entries()) {
    const expect = (pass, field) => check(pass, 'Invalid track ' + field + ' in row ' + i);
    expect(Array.isArray(row) && row.length === 5, 'row');
    const [, , , profile, ai] = row;
    expect(profile && typeof profile.desc === 'string' &&
      Object.entries(profile).every(([k, v]) => ['title', 'desc', 'descEn'].includes(k) && typeof v === 'string'), 'profile');
    expect(Array.from(profile.desc).length <= 140 && Array.from(profile.descEn || '').length <= 140, 'description length');
    if (archive) {
      const raw = archive[i].description;
      const desc = typeof raw === 'string' ? raw : raw?.zh || raw?.en || '';
      expect(publicDescription(desc) === profile.desc, 'catalog text');
      const english = raw?.en && raw.en !== profile.desc ? publicDescription(raw.en) : undefined;
      expect(english === profile.descEn, 'catalog translation');
    }
    expect(ai && Object.keys(ai).every(key => publicFields.has(key)), 'fields');
    expect(digest(ai.id), 'input ID');
    expect(['flash', 'pro', 'pending'].includes(ai.method), 'method');
    expect(['version', 'branch', 'catalog', 'root', 'npm', 'npm-version'].includes(ai.source), 'source');
    expect(['high', 'medium', 'low'].includes(ai.confidence), 'confidence');
    expect(text(ai.reason), 'reason');
    expect(validTasks(ai.tasks, definitions), 'tasks');
    expect(ai.method === 'pro' ? validTasks(ai.flash, definitions) : !Object.hasOwn(ai, 'flash'), 'Flash labels');
    if (ai.method === 'pro') {
      expect(validTasks(ai.firstPro, definitions), 'first Pro labels');
      expect(Array.isArray(ai.proof) && ai.proof.length === (ai.tasks.includes('personal') ? 2 : 0) &&
        ai.proof.every(text), 'personal proof');
      if (Object.hasOwn(ai, 'phoneProof') || ai.tasks.includes('mobile')) {
        expect(Array.isArray(ai.phoneProof) && ai.phoneProof.length === (ai.tasks.includes('mobile') ? 2 : 0) &&
          ai.phoneProof.every(text), 'phone proof');
      }
    } else {
      expect(!Object.hasOwn(ai, 'firstPro') && !Object.hasOwn(ai, 'proof') && !Object.hasOwn(ai, 'phoneProof'), 'first Pro fields');
    }
    if (ai.method === 'pending') {
      expect(ai.tasks.length === 0, 'pending assignment');
      if (!allowPending && research.review) expect(isDeepStrictEqual(ai,withheld(ai.id)), 'withheld');
      stats.pending++;
    } else {
      stats.flash++;
      if (ai.method === 'pro') stats.pro++;
      if (ai.tasks.length) stats.classified++;
    }
    if (ai.source === 'catalog') {
      expect(!Object.hasOwn(ai, 'url') && !Object.hasOwn(ai, 'docHash'), 'catalog provenance');
    } else {
      expect(validReadme(ai, rows?.[i]), 'README provenance');
      if (['root', 'npm', 'npm-version'].includes(ai.source)) {
        expect(!fallbackHashes.has(ai.docHash) && !fallbackUrls.has(ai.url), 'reused fallback README');
        fallbackHashes.add(ai.docHash);
        fallbackUrls.add(ai.url);
      }
      stats.readmes++;
      if (ai.source === 'version' || ai.source === 'npm-version') stats.versioned++;
    }
    const aligned = list => Array.isArray(list) && list.length === ai.tasks.length;
    expect(aligned(ai.scores) && ai.scores.every(s => s === null), 'scores');
    expect(aligned(ai.evidence) && ai.evidence.every(text), 'evidence text');
    if (!allowPending && research.review && ai.method==='flash') {
      expect(!priority({downloadsNpm:row[0]}, {a:ai.tasks.map(t=>[t]),c:ai.confidence}, threshold)
        && ai.source!=='catalog' && ai.tasks.length>0 && ai.evidence.every(t=>t.length>=6), 'missing priority review');
    }
    expect(aligned(ai.evidenceLines) &&
      ai.evidenceLines.every(n => n === 0 || (n === 1 && ai.source !== 'catalog')), 'evidence source');
  }
  if (rows && research.review?.previous) {
    const pending = new Set(rows.flatMap(([name, owner], i) =>
      research.extra[i][4].method==='pending' ? [(owner+'/'+name).toLowerCase()] : []));
    check(Object.keys(research.review.previous).every(key=>pending.has(key)), 'History must be limited to pending records');
  }
  check(isDeepStrictEqual(research.counts, stats), 'Incorrect model coverage');
  check(allowPending || validCoverage(research), 'Cannot publish with ' + stats.pending + ' pending analyses');
  return stats;
}


// The incremental cache is public. Bind every displayed decision to the
// original model output, without shipping raw prompts, usage or response IDs.
export function validateDecisionCache(cache, research) {
  const exact = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));
  check(exact(cache, ['policy', 'declined', 'decisions']) && cache.policy === policy,
    'Mismatched decision policy');
  const { declined, decisions } = cache;
  check(Array.isArray(declined) && declined.every(digest) && new Set(declined).size === declined.length,
    'Invalid declined input list');
  check(decisions && typeof decisions === 'object' && !Array.isArray(decisions), 'Invalid decision map');
  const referenced = new Set();
  for (const [i, row] of research.extra.entries()) {
    const ai = row[4], output = decisions[ai.id];
    const expect = (ok, field) => check(ok, 'Invalid decision ' + field + ' in row ' + i);
    if (ai.method === 'pending') {
      expect(research.review?.mode==='partial' && !output && isDeepStrictEqual(ai,withheld(ai.id)), 'withheld');
      continue;
    }
    referenced.add(ai.id);
    const pro = ai.method === 'pro';
    const stages = pro ? ['flash', 'pro', 'audit'] : ['flash'];
    if (pro && output && Object.hasOwn(output, 'facts')) stages.push('facts');
    expect(exact(output, stages), 'stages');
    const validLine = n => count(n) && (ai.source !== 'catalog' || n === 0);
    for (const [phase, result] of Object.entries(output)) {
      if (phase === 'facts') continue;
      const fields = ['id', 'phase', 'model', 'a', 'c', 'r'];
      if (phase === 'audit') fields.push('ab', 'policy');
      expect(exact(result, fields) && result.id === ai.id && result.phase === phase &&
        result.model === models[phase === 'audit' ? 'pro' : phase], 'provenance');
      expect(Array.isArray(result.a) && result.a.every(pair =>
        Array.isArray(pair) && pair.length === 2 && validLine(pair[1])), 'citations');
      const tags = result.a.map(pair => pair[0]);
      expect(validTasks(tags, research.tasks), 'citations');
      if (phase === 'flash') expect(isDeepStrictEqual(tags, pro ? ai.flash : ai.tasks), 'Flash citations');
      if (phase === 'pro') expect(isDeepStrictEqual(tags, ai.firstPro), 'first Pro labels');
      if (phase === 'audit') {
        expect(result.policy === auditPolicy, 'audit policy');
        expect(Array.isArray(result.ab) && result.ab.length === (tags.includes('personal') ? 2 : 0) &&
          result.ab.every(validLine), 'proof citations');
      }
      expect(['high', 'medium', 'low'].includes(result.c) && typeof result.r === 'string' &&
        result.r.length <= 100 && !/(?:sk-|gh[pousr]_|github_pat_)[\w-]{15,}/.test(result.r), 'text');
    }
    const { flash, audit, facts } = output;
    const needsFacts = required(flash, output.pro, audit);
    expect(needsFacts === Object.hasOwn(output, 'facts'), 'feature stage');
    expect(needsFacts === Object.hasOwn(ai, 'phoneProof'), 'phone proof');
    if (needsFacts) {
      expect(exact(facts, ['id', 'phase', 'model', 'policy', 'work', 'ab', 'phone']) &&
        facts.id === ai.id && facts.phase === 'facts' && facts.model === models.pro &&
        facts.policy === featurePolicy, 'feature provenance');
      expect(['main', 'extra', 'no'].includes(facts.work) && Array.isArray(facts.ab) &&
        facts.ab.length === (facts.work === 'no' ? 0 : 2) && facts.ab.every(validLine), 'work proof');
      expect(Array.isArray(facts.phone) && [0, 2].includes(facts.phone.length) &&
        facts.phone.every(validLine) && ai.phoneProof.length === facts.phone.length, 'phone proof');
    }
    const chosen = pro ? projectFeatures(adjudicate(output.pro, audit), facts, [audit, output.pro, flash]) : flash;
    expect(isDeepStrictEqual(chosen.a.map(([id]) => id), ai.tasks) &&
      isDeepStrictEqual(chosen.a.map(([, n]) => Number(n > 0)), ai.evidenceLines), 'selected citations');
    expect(chosen.c === ai.confidence && (chosen.r || '未提供可展示的说明') === ai.reason, 'summary');
    if (pro) expect(ai.proof.length === (chosen.ab?.length ?? 0), 'proof count');
    if (needsFacts) {
      // A line cited more than once must display the same excerpt in every field.
      const quotes = new Map();
      const record = (n, quote) => {
        expect(!quotes.has(n) || quotes.get(n) === quote, 'proof text');
        quotes.set(n, quote);
      };
      chosen.a.forEach(([, n], j) => record(n, ai.evidence[j]));
      chosen.ab.forEach((n, j) => record(n, ai.proof[j]));
      facts.phone.forEach((n, j) => record(n, ai.phoneProof[j]));
    }
  }
  check(referenced.size === Object.keys(decisions).length, 'Unreferenced decisions');
  return { decision_inputs: referenced.size, declined_inputs: declined.length };
}

async function validateResearch(meta, coord, research, verified, allowPending) {
  const window = meta.downloads_window;
  check(isIsoDate(meta.snapshot_date) && coord.latest_date === meta.snapshot_date && research.date === meta.snapshot_date,
    'Mismatched snapshot dates');
  check(isIsoDate(window.start) && isIsoDate(window.end) && window.days === 30 && daysBetween(window.start, window.end) === 29
    && isDeepStrictEqual(research.window, window), 'Invalid research window');
  check(research.extra?.length === coord.rows.length && Object.keys(research.tasks).length, 'Incomplete research index');

  // A clean checkout only has published assets. Also reconcile with the raw
  // catalog when validating in the collection workflow or against a local archive.
  const archive = join(getArchiveRoot(), meta.snapshot_date, 'plugins.json.gz');
  const raw = existsSync(archive) ? JSON.parse(gunzipSync(await readFile(archive))).plugins : null;
  const original = raw && observations(raw, window);
  if (raw) check(raw.length === coord.rows.length, 'Mismatched archive size');
  const labels = await readJson(join(PROJECT_ROOT, 'scripts/track-taxonomy.json'));
  const trackStats = validateTrackIndex(research, { labels, rows: coord.rows, archive: raw, allowPending });
  const keys = new Set();
  const packages = new Set();
  const items = coord.rows.map(([name, owner, encoded, cat, , dlMirror, dlRaw], i) => {
    const npm = encoded === '=' ? name : encoded;
    if (npm) packages.add(npm);
    const key = (owner + '/' + name).toLowerCase();
    const row = research.extra[i];
    const [dlNpm, status, staleEnd] = row;
    check(!keys.has(key) && coord.cats[cat], 'Invalid research profile ' + key);
    keys.add(key);
    check(['none', 'ok', 'stale', 'invalid', 'missing'].includes(status) && (status === 'none') === !npm,
      'Invalid download status ' + key);
    if (status === 'ok') {
      check(count(dlNpm) && count(dlMirror) && dlNpm + dlMirror === dlRaw && staleEnd === null, 'Inconsistent catalog total ' + key);
    }
    if (original) {
      const p = raw[i];
      check((p.owner?.trim() || 'unknown') === owner && p.name.trim() === name && (p.npm?.trim() || '') === npm &&
        (p.category?.trim() || 'other') === coord.cats[cat] && (p.downloadsNpmmirror ?? -1) === dlMirror &&
        (p.downloads ?? -1) === dlRaw && isDeepStrictEqual(row.slice(0, 3), original.get(key)), 'Archive mismatch ' + key);
    }
    return { key, npmLower: npm.toLowerCase(), cat, status, dlNpm, dlMirror, ai: row[4] };
  });
  const universe = makeUniverse(items);
  check(universe.length && new Set(universe.map(p => p.npmLower)).size === universe.length, 'Invalid comparison universe');
  check(verified && !Array.isArray(verified) && Object.keys(verified).length > 0, 'Missing package checks');
  for (const [name, v] of Object.entries(verified)) {
    check(packages.has(name), 'Unknown verified npm package ' + name);
    validateVerified(name, v, window);
  }
  return {
    ...trackStats, same_window_packages: universe.length,
    same_window_classified: universe.filter(p => p.ai.tasks.length).length,
    same_window_pro: universe.filter(p => p.ai.method === 'pro').length,
    same_window_readmes: universe.filter(p => p.ai.source !== 'catalog').length,
    verified_records: Object.keys(verified).length, archive_checked: Boolean(raw),
  };
}

async function main() {
  const dataPath = join(PROJECT_ROOT, 'data/observatory-latest.json');
  const data = await readJson(dataPath);

  // Structural integrity checks
  if (!data?.funnel?.community_total || !data?.funnel?.market_index_count || !data?.funnel?.github_topic_raw) {
    throw new Error('Three-tier funnel counts must be positive');
  }
  if (data.funnel.unique_github_repos > data.funnel.community_total) {
    throw new Error('unique_github_repos cannot exceed community_total');
  }
  if (!Array.isArray(data.categories) || data.categories.length !== 23) {
    throw new Error(`Expected 23 categories, got ${data.categories?.length}`);
  }
  const scenSum = (data.scenarios || []).reduce((acc, s) => acc + s.count, 0);
  if (scenSum !== data.funnel.community_total) {
    throw new Error(`Scenario counts sum (${scenSum}) !== community_total (${data.funnel.community_total})`);
  }
  const { unparsed, unparsedPct } = validateRanges(data.compatibility, data.funnel.market_index_count);
  if (!Array.isArray(data.capabilities_spectrum?.items) || data.capabilities_spectrum.items.length < 8) {
    throw new Error(`Expected >= 8 capability spectrum entries, got ${data.capabilities_spectrum?.items?.length}`);
  }
  if (!Array.isArray(data.timeline?.monthly_added) || data.timeline.monthly_added.length < 5) {
    throw new Error(`Expected >= 5 monthly_added entries, got ${data.timeline?.monthly_added?.length}`);
  }
  if (!Array.isArray(data.radar?.top_standalone_by_stars) || data.radar.top_standalone_by_stars.length < 20) {
    throw new Error(`Expected >= 20 top_standalone_by_stars entries, got ${data.radar?.top_standalone_by_stars?.length}`);
  }
  if (typeof data.creators?.top_prolific?.[0]?.unique_repos !== 'number') {
    throw new Error('Expected enriched creators.top_prolific[].unique_repos');
  }

  // Verify full-corpus coordinate index gzip asset
  const coordPath = join(PROJECT_ROOT, 'data/coord-index.json.gz');
  if (!existsSync(coordPath)) throw new Error('Missing data/coord-index.json.gz');
  const coordGz = await readFile(coordPath);
  const coordRaw = gunzipSync(coordGz).toString('utf8');
  assertPublicText(coordRaw, 'data/coord-index.json.gz');
  const coord = JSON.parse(coordRaw);
  if (!Array.isArray(coord?.rows) || coord.rows.length !== data.funnel.community_total) {
    throw new Error(`coord-index rows (${coord?.rows?.length}) !== community_total (${data.funnel.community_total})`);
  }

  const researchGz = await readFile(join(PROJECT_ROOT, 'data/research-index.json.gz'));
  const researchRaw = gunzipSync(researchGz).toString('utf8');
  assertPublicText(researchRaw, 'data/research-index.json.gz');
  const verified = await readJson(join(PROJECT_ROOT, 'data/verified.json'));
  const research = JSON.parse(researchRaw);
  const preview = process.argv.includes('--allow-pending');
  const metrics = await validateResearch(data.meta, coord, research, verified, preview);
  if (!preview) {
    const file = 'data/track-cache.json.gz';
    const cache = gunzipSync(await readFile(join(PROJECT_ROOT, file))).toString('utf8');
    assertPublicText(cache, file);
    Object.assign(metrics, validateDecisionCache(JSON.parse(cache), research));
  }

  // Verify timeline contains zero interpolated synthetic points
  const pts = data.timeline?.points || [];
  if (pts.length < 18) throw new Error(`Expected >= 18 real timeline points, got ${pts.length}`);
  for (let i = 0; i < pts.length - 1; i += 1) {
    if (pts[i].date >= pts[i + 1].date) throw new Error('Timeline points must be strictly ascending');
  }
  // Confirm known gap (2026-12-01 -> next observation) is actually represented as a gap
  const hasDecGap = (data.timeline?.gaps || []).some((g) => g.from <= '2026-12-01' && g.to >= '2026-12-10' && daysBetween(g.from, g.to) > 2);
  if (!hasDecGap) throw new Error('Expected honest December data gap in timeline.gaps');

  // Public leakage scans across all generated artifacts and source files
  const textTargets = [
    'README.md',
    'DESIGN.md',
    'package.json',
    '.github/workflows/daily-observatory.yml',
    'THIRD_PARTY_NOTICES.md',
    'data/verified.json',
    'data/history-seed.json',
    'data/oct22-cohort-index.json',
    'data/observatory-latest.json',
    'reports/LATEST.md',
  ];
  const scripts = await readdir(join(PROJECT_ROOT, 'scripts'), { recursive: true });
  for (const f of scripts) if (/\.(mjs|js|json|css|py|txt)$/.test(f)) textTargets.push('scripts/' + f);
  const dailyFiles = (await readdir(join(PROJECT_ROOT, 'data/daily'))).filter((f) => f.endsWith('.json'));
  for (const f of dailyFiles) textTargets.push(`data/daily/${f}`);

  for (const page of ['docs/index.html', 'dashboard-standalone.html']) {
    check(existsSync(join(PROJECT_ROOT, page)), 'Missing dashboard ' + page);
    textTargets.push(page);
  }

  const brandTargets = ['README.md', 'DESIGN.md', 'reports/LATEST.md'];
  let checked = preview ? 2 : 3; // Decompressed public indexes already checked.
  let previousChrome;
  for (const rel of textTargets) {
    const abs = join(PROJECT_ROOT, rel);
    if (!existsSync(abs)) continue;
    const raw = await readFile(abs, 'utf8');
    if (rel === 'docs/index.html' || rel === 'dashboard-standalone.html') {
      // Check whole HTML for private leaks, and UI chrome (outside embedded JSON payload) for branding purity
      assertPublicText(raw, rel);
      const embedded = {};
      const chromeOnly = raw.replace(
        /<script id="(obs-data|obs-boot|obs-assets|obs-verified|obs-coord-gz|obs-research)" type="[^"]+">([\s\S]*?)<\/script>\n?/gi,
        (_, key, value) => {
          embedded[key] = value;
          return '';
        },
      );
      if (previousChrome) check(previousChrome === chromeOnly, 'Published and standalone dashboard UI chrome differ');
      previousChrome = chromeOnly;
      check(
        Boolean(embedded['obs-boot']) &&
          isDeepStrictEqual(JSON.parse(embedded['obs-verified']), verified) &&
          isDeepStrictEqual(JSON.parse(embedded['obs-data']), data),
        'Outdated embedded data in ' + rel,
      );
      const bootParsed = JSON.parse(embedded['obs-boot']);
      check(bootParsed.date === data.meta.snapshot_date && Object.keys(bootParsed.items || {}).length >= 5, 'Invalid obs-boot seed in ' + rel);
      check(isDeepStrictEqual(bootParsed.counts,research.counts) && isDeepStrictEqual(bootParsed.review,research.review),
        'Outdated review coverage in '+rel);
      if (rel === 'dashboard-standalone.html') {
        check(
          embedded['obs-coord-gz'] === coordGz.toString('base64') &&
            embedded['obs-research'] === researchGz.toString('base64'),
          'Outdated embedded standalone index in ' + rel,
        );
      } else {
        const assets = JSON.parse(embedded['obs-assets'] || '{}');
        check(
          typeof assets.core === 'string' &&
            assets.core.startsWith('./assets/core-') &&
            typeof assets.evidence === 'string' &&
            assets.evidence.startsWith('./assets/evidence-'),
          'Missing streamed asset manifest in docs/index.html',
        );
        const coreAbs = join(PROJECT_ROOT, 'docs', assets.core.slice(2));
        const evAbs = join(PROJECT_ROOT, 'docs', assets.evidence.slice(2));
        check(existsSync(coreAbs) && existsSync(evAbs), 'Missing streamed .gz asset files in docs/assets');
        const coreStr = gunzipSync(await readFile(coreAbs)).toString('utf8');
        const evStr = gunzipSync(await readFile(evAbs)).toString('utf8');
        assertPublicText(coreStr, assets.core);
        assertPublicText(evStr, assets.evidence);
        const coreObj = JSON.parse(coreStr);
        const evObj = JSON.parse(evStr);
        check(
          coreObj.date === data.meta.snapshot_date &&
            coreObj.coreExtra?.length === data.funnel.community_total &&
            evObj.date === data.meta.snapshot_date &&
            evObj.rows?.length === data.funnel.community_total,
          'Streamed docs/assets payload count mismatch',
        );
        check(isDeepStrictEqual(coreObj.counts,research.counts), 'Wrong streamed coverage');
        for (const [i,row] of research.extra.entries()) {
          if (row[4].method!=='pending') continue;
          const c=coreObj.coreExtra[i], e=evObj.rows[i];
          check(c[2]===0 && c[3].length===0 && !c[4]?.p && !c[4]?.f && e.length===6 && e[2]===row[4].reason
            && e[3].length===0 && e[4].length===0 && !e[5], 'Premature streamed decision at '+i);
        }
        checked += 2;
      }
      assertCleanBranding(chromeOnly, `${rel} (UI chrome)`);
    } else if (brandTargets.includes(rel)) {
      assertCleanBranding(raw, rel);
    } else {
      assertPublicText(raw, rel);
    }
    checked += 1;
  }

  console.log(JSON.stringify({
    ok: true,
    checked_files: checked,
    ...metrics,
    categories: data.categories.length,
    scenarios_sum: scenSum,
    unparsed_engines: unparsed,
    unparsed_pct: Math.round(unparsedPct * 100) / 100,
    timeline_points: pts.length,
    timeline_gaps: data.timeline.gaps.length,
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
