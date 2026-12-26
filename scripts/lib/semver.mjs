const FULL_VERSION_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const PARTIAL_VERSION_RE = /^v?(\d+|x|X|\*)(?:\.(\d+|x|X|\*)(?:\.(\d+|x|X|\*)(?:-([0-9A-Za-z.-]+))?)?)?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseSemver(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  const m = s.match(FULL_VERSION_RE);
  if (!m || m.slice(1, 4).some(n => n && /^\d+$/.test(n) && (/^0\d/.test(n) || !Number.isSafeInteger(Number(n)))) ||
      m[4]?.split('.').some(id => !id || /^0\d+$/.test(id)) || s.split('+')[1]?.split('.').includes('')) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : [],
  };
}

function parsePartial(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  if (!s) return null;
  const m = s.match(PARTIAL_VERSION_RE);
  if (!m || m.slice(1, 4).some(n => n && /^\d+$/.test(n) && (/^0\d/.test(n) || !Number.isSafeInteger(Number(n)))) ||
      m[4]?.split('.').some(id => !id || /^0\d+$/.test(id)) || s.split('+')[1]?.split('.').includes('')) return null;
  const isWild = (tok) => tok === undefined || tok === '*' || tok === 'x' || tok === 'X';
  const major = isWild(m[1]) ? null : Number(m[1]);
  const minor = isWild(m[2]) ? null : Number(m[2]);
  const patch = isWild(m[3]) ? null : Number(m[3]);
  const prerelease = m[4] ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : [];
  return { major, minor, patch, prerelease };
}

function compareIdentifiers(a, b) {
  const aNum = typeof a === 'number';
  const bNum = typeof b === 'number';
  if (aNum && bNum) return a === b ? 0 : a < b ? -1 : 1;
  if (aNum && !bNum) return -1;
  if (!aNum && bNum) return 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

export function compareSemver(a, b) {
  const va = typeof a === 'string' ? parseSemver(a) : a;
  const vb = typeof b === 'string' ? parseSemver(b) : b;
  if (!va || !vb) throw new Error('Invalid semver comparison input');
  if (va.major !== vb.major) return va.major < vb.major ? -1 : 1;
  if (va.minor !== vb.minor) return va.minor < vb.minor ? -1 : 1;
  if (va.patch !== vb.patch) return va.patch < vb.patch ? -1 : 1;
  const pa = va.prerelease;
  const pb = vb.prerelease;
  if (!pa.length && !pb.length) return 0;
  if (!pa.length) return 1;
  if (!pb.length) return -1;
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    if (i >= pa.length) return -1;
    if (i >= pb.length) return 1;
    const c = compareIdentifiers(pa[i], pb[i]);
    if (c !== 0) return c;
  }
  return 0;
}

function makeCmp(op, major, minor, patch, prerelease = []) {
  return { op, v: { major, minor, patch, prerelease } };
}

function expandToken(token) {
  const t = token.trim();
  if (!t || t === '*' || t === 'x' || t === 'X') return [];

  if (t.startsWith('^')) {
    const p = parsePartial(t.slice(1));
    if (!p || p.major === null) return null;
    const maj = p.major;
    const min = p.minor ?? 0;
    const pat = p.patch ?? 0;
    const lower = makeCmp('>=', maj, min, pat, p.patch === null ? [0] : p.prerelease);
    if (maj > 0) return [lower, makeCmp('<', maj + 1, 0, 0, [0])];
    if (min > 0) return [lower, makeCmp('<', 0, min + 1, 0, [0])];
    if (p.minor === null) return [lower, makeCmp('<', 1, 0, 0, [0])];
    if (p.patch === null) return [lower, makeCmp('<', 0, 1, 0, [0])];
    return [lower, makeCmp('<', 0, 0, pat + 1, [0])];
  }

  if (t.startsWith('~')) {
    const raw = t.slice(1).replace(/^>/, '');
    const p = parsePartial(raw);
    if (!p || p.major === null) return null;
    const maj = p.major;
    const min = p.minor ?? 0;
    const pat = p.patch ?? 0;
    const lower = makeCmp('>=', maj, min, pat, p.patch === null ? [0] : p.prerelease);
    if (p.minor === null) return [lower, makeCmp('<', maj + 1, 0, 0, [0])];
    return [lower, makeCmp('<', maj, min + 1, 0, [0])];
  }

  const opMatch = t.match(/^(>=|<=|>|<|=)(.+)$/);
  if (opMatch) {
    const op = opMatch[1];
    const p = parsePartial(opMatch[2]);
    if (!p) return null;
    if (p.major === null) return op === '<' || op === '>' ? [makeCmp('<', 0, 0, 0, [0])] : [];
    const maj = p.major;
    const min = p.minor ?? 0;
    const pat = p.patch ?? 0;
    if (p.minor === null) {
      if (op === '>' || op === '<=') return [makeCmp(op === '>' ? '>=' : '<', maj + 1, 0, 0, [0])];
      if (op === '=') return [makeCmp('>=', maj, 0, 0, [0]), makeCmp('<', maj + 1, 0, 0, [0])];
    } else if (p.patch === null) {
      if (op === '>' || op === '<=') return [makeCmp(op === '>' ? '>=' : '<', maj, min + 1, 0, [0])];
      if (op === '=') return [makeCmp('>=', maj, min, 0, [0]), makeCmp('<', maj, min + 1, 0, [0])];
    }
    return [makeCmp(op, maj, min, pat, p.patch === null ? [0] : p.prerelease)];
  }

  const p = parsePartial(t);
  if (!p) return null;
  if (p.major === null) return [];
  if (p.minor === null) {
    return [makeCmp('>=', p.major, 0, 0, [0]), makeCmp('<', p.major + 1, 0, 0, [0])];
  }
  if (p.patch === null) {
    return [makeCmp('>=', p.major, p.minor, 0, [0]), makeCmp('<', p.major, p.minor + 1, 0, [0])];
  }
  return [makeCmp('=', p.major, p.minor, p.patch, p.prerelease)];
}

function parseComparatorSet(setStr) {
  let s = setStr.trim();
  if (!s) return [];
  // Normalize spaces after operators like ">= 0.2.0"
  s = s.replace(/(>=|<=|>|<|=|\^|~)\s+/g, '$1');

  // Hyphen range: "a - b"
  const hyphen = s.match(/^([^\s]+)\s+-\s+([^\s]+)$/);
  if (hyphen) {
    const low = parsePartial(hyphen[1]);
    const high = parsePartial(hyphen[2]);
    if (!low || !high || low.major === null || high.major === null) return null;
    const cmps = [makeCmp('>=', low.major, low.minor ?? 0, low.patch ?? 0, low.prerelease.length ? low.prerelease : [0])];
    if (high.minor === null) cmps.push(makeCmp('<', high.major + 1, 0, 0, [0]));
    else if (high.patch === null) cmps.push(makeCmp('<', high.major, high.minor + 1, 0, [0]));
    else if (high.prerelease.length) cmps.push(makeCmp('<=', high.major, high.minor, high.patch, high.prerelease));
    else cmps.push(makeCmp('<', high.major, high.minor, high.patch + 1, [0]));
    return cmps;
  }

  const tokens = s.split(/\s+/).filter(Boolean);
  const cmps = [];
  for (const tok of tokens) {
    const expanded = expandToken(tok);
    if (expanded === null) return null;
    cmps.push(...expanded);
  }
  return cmps;
}

export function parseRange(rangeStr) {
  if (typeof rangeStr !== 'string') return null;
  const trimmed = rangeStr.trim();
  if (!trimmed) return null;
  const orParts = trimmed.split('||').map((p) => p.trim());
  const groups = [];
  for (const part of orParts) {
    const parsed = parseComparatorSet(part);
    if (parsed === null) return null;
    groups.push(parsed);
  }
  return groups.length ? groups : null;
}

function cmpMatches(cmp, ver) {
  const c = compareSemver(ver, cmp.v);
  switch (cmp.op) {
    case '=': return c === 0;
    case '>': return c > 0;
    case '>=': return c >= 0;
    case '<': return c < 0;
    case '<=': return c <= 0;
    default: return false;
  }
}

export function satisfiesRange(version, rangeStr, { includePrerelease = true } = {}) {
  const ver = typeof version === 'string' ? parseSemver(version) : version;
  if (!ver) return false;
  const groups = typeof rangeStr === 'string' ? parseRange(rangeStr) : rangeStr;
  if (!groups) return false;

  for (const group of groups) {
    if (!group.length) return true;
    const allMatch = group.every((cmp) => cmpMatches(cmp, ver));
    if (!allMatch) continue;
    if (!includePrerelease && ver.prerelease.length > 0) {
      const sharesTuple = group.some(
        (cmp) =>
          cmp.v.prerelease.length > 0 &&
          cmp.v.major === ver.major &&
          cmp.v.minor === ver.minor &&
          cmp.v.patch === ver.patch
      );
      if (!sharesTuple) continue;
    }
    return true;
  }
  return false;
}

/**
 * Classifies a plugin's engines.dsh range into honest compatibility buckets:
 *   - 'undeclared'       : missing / empty engines.dsh
 *   - 'explicit_03x'     : matches 0.3.x AND explicitly accounts for >=0.3 or <0.4
 *   - 'open_legacy'      : open lower bound (<0.3) without <0.3 cap (still matches 0.3.x)
 *   - 'capped_below_03'  : rejects 0.3.0 (e.g. <0.3.0, <0.3.0-0, ^0.2.x, <=0.2.x)
 *   - 'other_or_unparsed': unparseable or unusual range
 */
export function classifyDshEngine(rangeStr, targetRc = null, targetStable = '0.3.0') {
  if (typeof rangeStr !== 'string' || !rangeStr.trim()) return 'undeclared';
  const s = rangeStr.trim();
  const parsed = parseRange(s);
  if (!parsed) return 'other_or_unparsed';

  const matchesStable = satisfiesRange(targetStable, parsed, { includePrerelease: true });

  // Keep the historical 0.3 family buckets distinct from the per-host
  // declaration matrix. Explicit RC-only ranges count only for that RC.
  if (targetRc && /^0\.3\./.test(targetRc) && /0\.3\.\d+-rc/.test(s) &&
      satisfiesRange(targetRc, parsed, { includePrerelease: true })) return 'explicit_03x';
  if (!matchesStable) {
    // Check if it targets 0.4+ (future) vs capped below 0.3
    const matches02 = satisfiesRange('0.2.2', parsed, { includePrerelease: true }) ||
      satisfiesRange('0.2.1', parsed, { includePrerelease: true }) ||
      satisfiesRange('0.2.0', parsed, { includePrerelease: true }) ||
      satisfiesRange('0.1.7', parsed, { includePrerelease: true }) ||
      satisfiesRange('0.0.1', parsed, { includePrerelease: true });
    if (matches02 || /<\s*0\.3\b|\^\s*0\.[012]\.|~\s*0\.[012]\.|<=\s*0\.[012]\./.test(s)) {
      return 'capped_below_03';
    }
    return 'other_or_unparsed';
  }

  // Matches 0.3.0 or targetRc: check whether the author explicitly referenced 0.3 or <0.4 or wildcard
  const explicitlyMentions03OrCap =
    /(?:^|[\s|>^~=])0\.3\b/.test(s) ||
    /<\s*0\.4\b/.test(s) ||
    /(?:>=|>|\^|~)\s*0\.3\b/.test(s);

  if (explicitlyMentions03OrCap) return 'explicit_03x';
  return 'open_legacy';
}
