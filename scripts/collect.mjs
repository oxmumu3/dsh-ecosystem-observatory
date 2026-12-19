import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import {
  atomicWriteBuffer,
  clip,
  formatShanghaiDate,
  formatShanghaiIso,
  getArchiveRoot,
  safeUrl,
} from './lib/utils.mjs';

const PLUGINS_URL = 'https://awesome-dsh-plugin.com/plugins.json';
const INDEX_URLS = [
  'https://awesome-dsh-plugin.com/index.json',
  'https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json',
];
const FEED_URL = 'https://raw.githubusercontent.com/oxmumu3/dsh-ecosystem-feed/main/feed.json';

async function fetchWithRetry(url, { timeoutMs = 45000, headers = {}, retries = 1 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          'User-Agent': 'dsh-ecosystem-observatory/0.1',
          ...headers,
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

function githubHeaders() {
  const headers = { Accept: 'application/vnd.github+json' };
  const token = process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchIndex() {
  let lastErr;
  for (const url of INDEX_URLS) {
    try {
      const data = await fetchWithRetry(url, { timeoutMs: 45000, retries: 1 });
      if (data && Array.isArray(data.plugins) && data.plugins.length > 0) {
        return { url, data };
      }
      throw new Error(`Invalid index payload from ${url}`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function fetchGithubMeta() {
  const headers = githubHeaders();
  const [repo, releases, topic] = await Promise.all([
    fetchWithRetry('https://api.github.com/repos/deepseek-ai/deepseek-harness', { timeoutMs: 20000, headers }),
    fetchWithRetry('https://api.github.com/repos/deepseek-ai/deepseek-harness/releases?per_page=12', { timeoutMs: 20000, headers }),
    fetchWithRetry('https://api.github.com/search/repositories?q=topic:dsh-plugin&per_page=1', { timeoutMs: 20000, headers }),
  ]);

  return {
    fetched_at: formatShanghaiIso(),
    repo: {
      full_name: String(repo?.full_name || 'deepseek-ai/deepseek-harness'),
      stargazers_count: Number(repo?.stargazers_count) || 0,
      forks_count: Number(repo?.forks_count) || 0,
      open_issues_count: Number(repo?.open_issues_count) || 0,
      pushed_at: repo?.pushed_at || null,
      html_url: safeUrl(repo?.html_url) || 'https://github.com/deepseek-ai/deepseek-harness',
    },
    topic_dsh_plugin_total: Number(topic?.total_count) || 0,
    releases: (Array.isArray(releases) ? releases : []).map((rel) => ({
      tag_name: String(rel?.tag_name || ''),
      name: String(rel?.name || rel?.tag_name || ''),
      published_at: rel?.published_at || null,
      prerelease: Boolean(rel?.prerelease),
      url: safeUrl(rel?.html_url),
      summary: clip(String(rel?.body || '').replace(/[#*>`]/g, '').slice(0, 220), 140),
    })),
  };
}

async function writeGzJson(targetPath, data) {
  const buf = gzipSync(Buffer.from(JSON.stringify(data), 'utf8'), { level: 6 });
  await atomicWriteBuffer(targetPath, buf);
  return buf.length;
}

async function main() {
  const day = formatShanghaiDate();
  const archiveDir = join(getArchiveRoot(), day);

  const [pluginsData, indexRes, githubData, feedData] = await Promise.all([
    fetchWithRetry(PLUGINS_URL, { timeoutMs: 60000, retries: 1 }),
    fetchIndex(),
    fetchGithubMeta(),
    fetchWithRetry(FEED_URL, { timeoutMs: 20000, retries: 0 }).catch(() => null),
  ]);

  if (!pluginsData || !Array.isArray(pluginsData.plugins) || pluginsData.plugins.length < 1000) {
    throw new Error('Unexpected plugins.json payload size');
  }

  const [pBytes, iBytes, gBytes] = await Promise.all([
    writeGzJson(join(archiveDir, 'plugins.json.gz'), pluginsData),
    writeGzJson(join(archiveDir, 'index.json.gz'), indexRes.data),
    writeGzJson(join(archiveDir, 'github.json.gz'), githubData),
  ]);

  let fBytes = 0;
  if (feedData && Array.isArray(feedData.items)) {
    fBytes = await writeGzJson(join(archiveDir, 'feed.json.gz'), feedData);
  }

  const meta = {
    collected_date_shanghai: day,
    collected_at_shanghai: formatShanghaiIso(),
    plugins_source_url: PLUGINS_URL,
    plugins_updated: pluginsData.updated || null,
    plugins_count: pluginsData.plugins.length,
    index_source_url: indexRes.url,
    index_count: indexRes.data.plugins.length,
    github_topic_raw: githubData.topic_dsh_plugin_total,
    host_stars: githubData.repo.stargazers_count,
    latest_release: githubData.releases[0]?.tag_name || null,
    feed_fetched: Boolean(feedData),
    sizes_gz_bytes: { plugins: pBytes, index: iBytes, github: gBytes, feed: fBytes },
  };
  await writeGzJson(join(archiveDir, 'meta.json.gz'), meta);

  console.log(JSON.stringify({ ok: true, ...meta }));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
