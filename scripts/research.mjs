// Project privately cached decisions to a deterministic public, offline build.
import { execFileSync } from 'node:child_process';
import { previousIndex, retainHistory } from './lib/increment.mjs';
import { incompleteStage, withheld } from './lib/review-state.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { PROJECT_ROOT, assertPublicText, atomicWriteBuffer } from './lib/utils.mjs';
import { observations } from './lib/universe.mjs';
import { publicDescription } from './lib/public-description.mjs';
import { projectFeatures, required } from './lib/features.mjs';
import { adjudicate } from './lib/focus.mjs';
import { taxonomy, tasks, policy, snippet, models } from './lib/llm-tracks.mjs';
import { catalog, cached, sha } from './track-docs.mjs';
import { checkpointDecisions, readAnswer, selected, permittedInput } from './batch.mjs';

const data = join(PROJECT_ROOT, 'data');
const { plugins, meta } = await catalog();
const index = JSON.parse(gunzipSync(await readFile(join(data, 'coord-index.json.gz'))));
const obs = observations(plugins, meta.downloads_window);
if (index.rows.length !== plugins.length || index.latest_date !== meta.snapshot_date)
  throw Error('Mismatched directory');
const threshold =
  plugins.map((p) => p.downloadsNpm ?? -1).sort((a, b) => b - a)[Math.min(299, plugins.length - 1)] ?? Infinity;
const partial = process.argv.includes('--preview');
const publish = process.argv.includes('--publish-reviewed');
if (publish && partial) throw Error('Choose a single export mode.');
const missing = {};
const counts = { total: plugins.length, classified: 0, flash: 0, pro: 0, readmes: 0, versioned: 0, pending: 0 };
const titles = new Map([
  ['@oxmumu3/dsh-project-companion', 'DSH Dot · 随身参谋'],
  ['@oxmumu3/dsh-plugin-finder', '发现好插件'],
]);
const compact = ({ id, phase, model, a, c, r }) => ({ id, phase, model, a, c, r });
const decisions = {},
  declined = new Set();
const extra = new Array(plugins.length);
let cursor = 0,
  needPro = 0,
  suppressed = 0,
  docsMissing = 0;
async function worker() {
  while (cursor < plugins.length) {
    const i = cursor++,
      p = plugins[i],
      row = index.rows[i];
    const key = (row[1] + '/' + row[0]).toLowerCase();
    if (!obs.has(key) || key !== (p.owner + '/' + p.name).toLowerCase()) throw Error('Mismatched package at ' + i);
    const desc = typeof p.description === 'string' ? p.description : p.description?.zh || p.description?.en;
    const profile = { desc: publicDescription(desc) };
    if (p.description?.en && p.description.en !== profile.desc)
      profile.descEn = publicDescription(p.description.en);
    if (titles.has(p.npm)) profile.title = titles.get(p.npm);
    const mapped = permittedInput(p, await cached(p));
    const { doc, packet } = mapped;
    if (mapped.declined) declined.add(mapped.declined);
    if (!doc) docsMissing++;
    const f = doc && readAnswer('flash', packet);
    const pro = f && readAnswer('pro', packet);
    const audit = pro && readAnswer('audit', packet);
    if (f && ((selected(p, f, threshold, packet) && !pro) || (pro && !audit))) needPro++;
    const needsFacts = required(f, pro, audit);
    const facts = needsFacts && readAnswer('facts', packet);
    if (needsFacts && !facts) needPro++;
    if (publish) {
      const stage = incompleteStage({ doc, flash:f, selected:f && selected(p,f,threshold,packet), pro, audit, facts });
      if (stage) {
        missing[stage] = (missing[stage] || 0) + 1;
        counts.pending++;
        extra[i] = [...obs.get(key), profile, withheld(sha('withheld:'+key+':'+packet.id))];
        continue;
      }
    }
    if (f)
      decisions[packet.id] = {
        flash: compact(f),
        ...(pro ? { pro: compact(pro) } : {}),
        ...(audit ? { audit: { ...compact(audit), policy: audit.policy, ab: audit.ab } } : {}),
        ...(facts
          ? {
              facts: {
                id: facts.id,
                phase: facts.phase,
                model: facts.model,
                policy: facts.policy,
                work: facts.work,
                ab: facts.ab,
                phone: facts.phone,
              },
            }
          : {}),
      };
    const answer = projectFeatures(adjudicate(pro, audit), facts, [audit, pro, f]) || f,
      assigned = answer?.a || [];
    const ai = {
      id: packet.id,
      tasks: assigned.map(([id]) => id),
      method: pro ? 'pro' : f ? 'flash' : 'pending',
      source: doc?.source || 'catalog',
      confidence: answer?.c || 'low',
      reason: answer?.r || (answer ? '未提供可展示的说明' : '分析未完成'),
      scores: assigned.map(() => null),
      evidenceLines: assigned.map(([, n]) => (n === 0 ? 0 : 1)),
      evidence: assigned.map(([, n]) => {
        const text = snippet(packet.lines[n]);
        if (text) return text;
        suppressed++;
        return '该行无法展示，请查看来源。';
      }),
    };
    if (pro) {
      ai.flash = f.a.map(([id]) => id);
      ai.firstPro = pro.a.map(([id]) => id);
      ai.proof = (answer.ab || []).map((n) => snippet(packet.lines[n]));
      if (facts) ai.phoneProof = facts.phone.map((n) => snippet(packet.lines[n]));
      counts.pro++;
    }
    if (f) counts.flash++;
    else counts.pending++;
    if (assigned.length) counts.classified++;
    if (doc?.body) {
      ai.url = doc.url;
      ai.docHash = doc.sha;
      counts.readmes++;
      if (['version', 'npm-version'].includes(doc.source)) counts.versioned++;
    }
    extra[i] = [...obs.get(key), profile, ai];
  }
}
await Promise.all(Array.from({ length: 16 }, worker));
console.log({ counts, needPro, suppressed, docsMissing });
if (!partial && !publish && (needPro || docsMissing || counts.pending))
  throw Error('Analysis incomplete. Resume before export.');
const review = {mode:counts.pending ? 'partial' : 'complete', missing, last_complete:index.latest_date};
if (publish && counts.pending) {
  const prior = JSON.parse(gunzipSync(await readFile(join(data,'research-index.json.gz'))));
  let baseline;
  if (prior.counts.pending && !prior.review?.previous && prior.review?.last_complete_revision) {
    try { baseline = previousIndex(prior.review.last_complete_revision); }
    catch { console.warn('Legacy history unavailable in this checkout'); }
  }
  review.previous = retainHistory(index.rows,extra,previousIndex(),baseline);
  if (prior.counts.pending === 0) {
    review.last_complete = prior.date;
    review.last_complete_revision = execFileSync('git', ['rev-parse','HEAD'],{cwd:PROJECT_ROOT,encoding:'utf8'}).trim();
  } else {
    review.last_complete = prior.review?.last_complete || null;
    review.last_complete_revision = prior.review?.last_complete_revision || null;
  }
  console.warn('::warning::Unpublished track decisions '+JSON.stringify(missing));
}
const output = {
  ...(!partial && {review}),
  date: index.latest_date,
  window: meta.downloads_window,
  taxonomy,
  tasks,
  model: models.flash,
  counts,
  extra,
};
async function write(name, obj) {
  const json = JSON.stringify(obj);
  assertPublicText(json, name);
  await atomicWriteBuffer(join(data, name), gzipSync(json, { level: name === 'research-index.json.gz' ? 6 : 9 }));
}
if (publish) await checkpointDecisions(counts.pending);
if (!partial)
  await write('track-cache.json.gz', {
    policy,
    declined: [...declined].sort(),
    decisions: Object.fromEntries(
      Object.keys(decisions)
        .sort()
        .map((k) => [k, decisions[k]]),
    ),
  });
await write('research-index.json.gz', output);
