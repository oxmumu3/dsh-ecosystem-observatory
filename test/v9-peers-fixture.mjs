import { rules } from './v9-criteria-fixture.mjs';
// V9 regression fixtures only. The V10 build does not import this module.
import { normalizeRepoBase } from '../scripts/lib/utils.mjs';

// Product names can collide with someone else's package (notably "dsh-dot").
// The two exceptions below are human-checked *identities and tasks*, never peer lists.
// Recheck both the owner/repository and published package before applying them.
// Sources: each project's public README + npm package description.
const identities = new Map([
  ['oxmumu3/dsh-project-companion', {
    npm: '@oxmumu3/dsh-project-companion', title: 'DSH Dot · 随身参谋',
    // README: hand off work via WeChat or phone, retain project context and follow up.
    tasks: ['personal', 'mobile'],
    // Reviewed product facts are separate from the verbatim catalog excerpt.
    signals: { personal: '微信交办，项目记忆，按节奏跟进，定期提醒', mobile: '手机交办，查看进度，继续对话' },
  }],
  ['oxmumu3/dsh-plugin-finder', {
    npm: '@oxmumu3/dsh-plugin-finder', title: '发现好插件',
    tasks: ['discovery'],
  }],
]);

function clean(value) {
  if (typeof value !== 'string') return '';
  // Omit an excerpt containing local paths instead of publishing a partial path.
  if (/\/(?:users|home)\/|\/private\/tmp\/|file:\/\//i.test(value)) return '';
  return value.replace(/\s+/g, ' ').trim();
}

function excerpt(text) {
  const chars = Array.from(text);
  if (chars.length <= 88) return text;
  const prefix = chars.slice(0, 87).join('');
  const cut = Math.max(prefix.lastIndexOf('。'), prefix.lastIndexOf('. '));
  if (cut >= 59) return prefix.slice(0, cut + 1);
  return prefix.replace(/\s+[a-z]+$/i, '').trimEnd() + '…';
}

function classify(text, verified) {
  const found = [];
  for (const rule of rules) {
    const offset = text.search(rule.gate);
    if (verified ? !verified.tasks.includes(rule.id) :
        offset < 0 || rule.exclude?.test(text) || (rule.require && !rule.require.test(text))) continue;
    const evidenceText = verified?.signals?.[rule.id] || text;
    const evidence = rule.features.filter(([re]) => re.test(evidenceText));
    if (!verified && evidence.length < (rule.min || 0)) continue;
    found.push({ rule, evidence, offset: verified ? verified.tasks.indexOf(rule.id) : offset });
  }
  return found.sort((a, b) => a.offset - b.offset).slice(0, 3);
}

function explain(rule, evidence) {
  // These are features of the suggested product, not a claim that both implement all of them.
  const top = evidence.slice(0, 3);
  return {
    reason: top.length ? top.map(f => f[1]).join(' · ') : rule.zh,
    en: top.length ? top.map(f => f[2]).join(' · ') : rule.en,
  };
}

function compareFor(source, pool) {
  const ranked = [];
  for (const other of pool) {
    if (source.repo === other.repo || (source.npm && source.npm === other.npm)) continue;
    const shared = other.evidence.filter(f => source.evidence.includes(f)).length;
    if (source.rule.share && !shared) continue;
    // Prefer shared features, then a focused description and concrete specific actions.
    const score = shared * 4 + Math.min(4, other.evidence.length) + (other.offset < 32 ? 2 : 0);
    ranked.push({ other, score });
  }
  ranked.sort((a, b) => b.score - a.score || a.other.key.localeCompare(b.other.key, 'en'));
  const seen = new Set();
  const peers = [];
  for (const { other } of ranked) {
    if (seen.has(other.repo) || (other.npm && seen.has(other.npm))) continue;
    seen.add(other.repo);
    if (other.npm) seen.add(other.npm);
    peers.push({ key: other.key, ...other.explanation });
    if (peers.length === 5) break;
  }
  return peers;
}

export function buildPeers(plugins) {
  const tasks = Object.fromEntries(rules.map(({ id, zh, en }) => [id, { zh, en }]));
  const pools = new Map(rules.map(rule => [rule.id, []]));
  const profiles = {};
  const matches = {};
  for (const p of plugins) {
    const owner = String(p.owner || '').trim().toLowerCase() || 'unknown';
    const name = String(p.name || '').trim().toLowerCase();
    const key = owner + '/' + name;
    if (!name || Object.hasOwn(profiles, key)) continue;
    const npm = String(p.npm || '').trim().toLowerCase();
    const identity = identities.get(key);
    const verified = identity && npm === identity.npm ? identity : null;
    const zh = clean(typeof p.description === 'string' ? p.description : p.description?.zh);
    const en = clean(p.description?.en);
    const desc = excerpt(zh || en);
    const profile = { desc, tasks: [] };
    if (zh && en && zh !== en) profile.descEn = excerpt(en);
    if (verified) {
      profile.title = verified.title;
      profile.verifiedTags = true;
    }
    profiles[key] = profile;
    const repo = normalizeRepoBase(p.url, owner, name);
    // Keep late lists of unrelated integrations and caveats out of the evidence.
    const summary = [zh.slice(0, 120), en.slice(0, 165)].filter(Boolean).join('\n');
    for (const item of classify(summary, verified)) {
      const { rule, evidence } = item;
      profile.tasks.push(rule.id);
      pools.get(rule.id).push({ key, repo, npm, ...item, explanation: explain(rule, evidence) });
    }
  }
  for (const [id, pool] of pools) {
    for (const source of pool) {
      matches[source.key] ??= {};
      matches[source.key][id] = compareFor(source, pool);
    }
  }
  return { profiles, tasks, matches };
}
