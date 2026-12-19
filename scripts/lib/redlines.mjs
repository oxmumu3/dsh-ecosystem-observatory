/**
 * Denoised static capability red-line parser for awesome-dsh-plugin.com `capabilityRedLines`.
 * Filters well-known XML namespace / documentation plaintext URI false positives and reports them separately.
 */
const KNOWN_SCHEMA_FALSE_POSITIVE_RE =
  /uses plaintext http:\/\/ to (?:schemas\.openxmlformats\.org|schemas\.microsoft\.com|www\.eclipse\.org|www\.ibm\.com|docs\.excalidraw\.com|www\.w3\.org|purl\.org|ns\.adobe\.com|xmlns\.com|relaxng\.org|www\.opengis\.net|java\.sun\.com|xml\.org|www\.springframework\.org|maven\.apache\.org)\b/i;

export function isKnownSchemaFalsePositive(flag) {
  return KNOWN_SCHEMA_FALSE_POSITIVE_RE.test(String(flag || ''));
}

export function classifyRedLine(flag) {
  const s = String(flag || '').trim();
  if (!s) return 'ignored';
  if (isKnownSchemaFalsePositive(s)) return 'schema_false_positive';
  if (/postinstall|runs code at install time/i.test(s)) return 'postinstall';
  if (/169\.254\.169\.254/.test(s)) return 'cloud_metadata_ssrf';
  if (/reads credentials\/secrets AND has network access/i.test(s)) return 'cred_plus_network';
  return 'literal_ip_or_plaintext';
}

export function analyzePluginRedLines(plugin) {
  const rawFlags = Array.isArray(plugin?.capabilityRedLines)
    ? plugin.capabilityRedLines.map((f) => String(f || '').trim()).filter(Boolean)
    : [];

  const groups = new Set();
  const realFlags = [];
  let falsePositiveCount = 0;

  for (const f of rawFlags) {
    const kind = classifyRedLine(f);
    if (kind === 'schema_false_positive') {
      falsePositiveCount += 1;
      continue;
    }
    if (kind === 'ignored') continue;
    groups.add(kind);
    realFlags.push(f);
  }

  return {
    hasRaw: rawFlags.length > 0,
    hasReal: realFlags.length > 0,
    falsePositiveCount,
    groups: [...groups],
    realFlags,
  };
}
