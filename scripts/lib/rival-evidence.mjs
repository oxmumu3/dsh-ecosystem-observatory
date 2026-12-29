// The same factory runs in the standalone page and the public site. No request
// is made until the visitor opens evidence for the selected pair.
export function createRivalEvidence(opts) {
  const { end, tr = (zh) => zh, taskName = (id) => id, verified = () => null } = opts;
  const day = 86400000;
  const last = Date.parse(end + 'T00:00:00Z');
  const iso = (n) => new Date(n).toISOString().slice(0, 10);
  if (!Number.isFinite(last) || iso(last) !== end) return { mount() {} };
  const start = iso(last - 6 * day);
  const prior = iso(last - 13 * day);
  const utc = (s) => {
    const t = typeof s === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN;
    return Number.isFinite(t) && t >= last - 6 * day && t < last + day ? iso(t) : '';
  };
  const enc = encodeURIComponent;
  const escape = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const link = (url, label) => url
    ? '<a target="_blank" rel="noopener noreferrer" href="' + escape(url) + '">' + escape(label) + ' ↗</a>'
    : escape(label);
  const fmt = (v) => v.toLocaleString('en-US');
  const excerpt = (s) => String(s || '').replace(/https?:\/\/[^\s)]+/gi, '').replace(/[#*_]+/g, ' ')
    .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 145);
  const pkg = (p) => typeof p.npm === 'string' && p.npm.length <= 214 &&
    /^(?:@[\w~-][\w.~-]*\/)?[\w~-][\w.~-]*$/.test(p.npm) ? p.npm : '';
  function repository(q) {
    const m = /^https:\/\/github\.com\/([\w-]+\/[\w.-]+)(?:\/tree\/[^/]+\/([^?#]+))?\/?$/i.exec(q.url || '');
    if (!m || /\.{2}|\.$/.test(m[1]) || m[1].toLowerCase() !==
        (q.owner + '/' + String(q.name || '').split('#')[0]).toLowerCase()) return null;
    const path = (m[2] || '').replace(/\/$/, '');
    if ((q.isMono && !path) || path.split('/').some(x => x === '..' || x === '.')) return null;
    // Read only the file for the actual subproject on the default branch.
    const dir = path ? path + '/' : '';
    const src = q.ai?.url || '';
    const base = 'https://github.com/' + m[1];
    const file = /\/(README(?:\.zh-CN\.md|\.zh\.md|_CN\.md|\.rst|\.txt|\.md)?)$/i.exec(src);
    const same = file && src.toLowerCase().startsWith((base + '/blob/').toLowerCase()) &&
      src.slice(base.length + 6).split('/').slice(1).join('/') === dir + file[1];
    return { base, path: dir + (same ? file[1] : 'README.md'), api: 'https://api.github.com/repos/' + m[1] };
  }

  const cache = new Map();
  const limited = new Map();
  async function read(url, parse) {
    const now = Date.now(), saved = cache.get(url);
    if (saved?.until > now) return saved.result;
    const origin = new URL(url).origin;
    if (limited.get(origin) > now) return { issue: 'limit' };
    const result = (async () => {
      try {
        const response = await (opts.fetch || globalThis.fetch)(url, {
          credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000),
          redirect: 'error'
        });
        if (response.status === 429 || (response.status === 403 && response.headers?.get('x-ratelimit-remaining') === '0')) {
          limited.set(origin, Date.now() + 60000);
          return { issue: 'limit' };
        }
        if (!response.ok) return { issue: 'unknown' };
        const data = parse(await response.json());
        return data == null ? { issue: 'unknown' } : { data };
      } catch { return { issue: 'unknown' }; }
    })();
    if (cache.size >= 96) cache.delete(cache.keys().next().value);
    cache.set(url, { result, until: now + 300000 });
    const value = await result;
    if (value.issue) cache.delete(url);
    return value;
  }
  function series(rows) {
    const a = Array.isArray(rows) && rows.slice(-14);
    return a && a.length === 14 && a.every((d,i) => d?.date === iso(last - (13-i)*day) &&
      Number.isSafeInteger(d.n) && d.n >= 0) ? a.map(d => d.n) : null;
  }
  async function pulls(p) {
    const name = pkg(p);
    if (!name) return { issue: 'unknown' };
    const url = 'https://api.npmjs.org/downloads/range/' + prior + ':' + end + '/' + enc(name);
    const v = verified(p);
    if (v?.first > prior) return { issue: 'short', url };
    const existing = v?.end === end && series(v.series);
    if (existing) return { data: existing, url };
    const control = await read('https://api.npmjs.org/downloads/point/' + end + ':' + end + '/npm',
      d => d?.package === 'npm' && d.start === end && d.end === end &&
        Number.isSafeInteger(d.downloads) && d.downloads > 0 ? true : null);
    if (!control.data) return { issue: control.issue, url };
    const answer = await read(url, (r) => {
      if (r?.package !== name || r.start !== prior || r.end !== end || r.downloads?.length !== 14) return null;
      return series(r.downloads.map(d => ({ date: d.day, n: d.downloads })));
    });
    return { ...answer, url };
  }
  async function versions(q) {
    const name = pkg(q);
    if (!name) return { issue: 'unknown' };
    const url = 'https://registry.npmjs.org/' + enc(name);
    const answer = await read(url, (d) => {
      if (d?.name !== name || !d.time || !Number.isFinite(Date.parse(d.time.created))) return null;
      const list = [];
      for (const [version, at] of Object.entries(d.time)) {
        if (!/^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(version)) continue;
        if (!Number.isFinite(Date.parse(at))) return null;
        const date = utc(at);
        if (date) list.push({ date, at, version, url: 'https://www.npmjs.com/package/' + name + '/v/' + enc(version) });
      }
      return { first: iso(Date.parse(d.time.created)), list: list.sort((a,b) => Date.parse(b.at)-Date.parse(a.at)) };
    });
    return { ...answer, url };
  }
  async function releases(repo) {
    if (!repo) return { issue: 'repo' };
    const answer = await read(repo.api + '/releases?per_page=30', (rows) => {
      if (!Array.isArray(rows)) return null;
      const list = [];
      for (const r of rows) {
        const date = utc(r?.published_at);
        if (!date || r.draft || typeof r.tag_name !== 'string' || !r.tag_name) continue;
        const text = excerpt(r.body) || excerpt(r.name);
        list.push({ date, label: r.tag_name.slice(0, 64), text,
          url: repo.base + '/releases/tag/' + enc(r.tag_name) });
      }
      return list.sort((a,b) => b.date.localeCompare(a.date)).slice(0, 3);
    });
    return { ...answer, url: repo.base + '/releases' };
  }
  async function readme(repo) {
    if (!repo) return { issue: 'repo' };
    const params = new URLSearchParams({
      path: repo.path, until: end + 'T23:59:59Z', per_page: '10'
    });
    const url = repo.base + '/commits/HEAD/' + repo.path.split('/').map(enc).join('/');
    const answer = await read(repo.api + '/commits?' + params, (rows) => {
      // Query back from the cutoff, including older entries. An empty
      // history for the assumed filename does not mean no change.
      if (!Array.isArray(rows) || !rows.length || !rows.every(r =>
        Number.isFinite(Date.parse(r?.commit?.committer?.date)) && /^[0-9a-f]{40}$/.test(r.sha))) return null;
      return rows.flatMap(r => {
        const date = utc(r?.commit?.committer?.date);
        return date && /^[0-9a-f]{40}$/.test(r.sha)
          ? [{ date, sha: r.sha, label: r.sha.slice(0,7), text: excerpt(r.commit.message?.split('\n')[0]),
            url: repo.base + '/commit/' + r.sha }] : [];
      }).sort((a,b) => b.date.localeCompare(a.date)).slice(0, 3);
    });
    const first = answer.data?.[0];
    if (!first) return { ...answer, url, path: repo.path };
    // Only display additions in that README. A commit title alone does not
    // establish either a code change or a feature being shipped.
    const patch = await read(repo.api + '/commits/' + first.sha, (d) => {
      if (d?.sha !== first.sha) return '';
      const file = d.files?.find(f => f.filename === repo.path);
      if (!file?.patch) return '';
      return file.patch.split('\n').filter(s => /^\+(?!\+\+)/.test(s))
        .map(s => excerpt(s.slice(1))).find(s => s.length >= 10) || '';
    });
    return { ...answer, url, path: repo.path, addition: patch.data || '' };
  }
  async function load(p,q) {
    const repo = repository(q);
    const [a,b,npm,gh,doc,own] = await Promise.all([pulls(p), pulls(q), versions(q), releases(repo), readme(repo),
      verified(p)?.first ? null : versions(p)]);
    function checkAge(x,item,record) {
      const first = record?.data?.first || verified(item)?.first;
      if (!x.data) return x;
      if (!first || first > prior) return { issue:first ? 'short' : (record?.issue || 'unknown'), url:x.url };
      return x;
    }
    return { a:checkAge(a,p,own), b:checkAge(b,q,npm), npm, gh, doc };
  }
  function diagnosis({ a,b,npm }) {
    if (!a.data || !b.data) return null;
    const sum = (arr) => arr.reduce((x,y) => x+y,0);
    const totals = [a,b].map(x => [sum(x.data.slice(0,7)), sum(x.data.slice(7))]);
    const cross = b.data.findIndex((n,i) => i >= 7 && n > a.data[i] && b.data[i-1] <= a.data[i-1]);
    const turn = cross < 0 ? '' : iso(last-(13-cross)*day);
    const before = turn && npm.data?.list.find(v => v.date < turn);
    const leadDays = b.data.filter((n,i) => i >= 7 && n > a.data[i]).length;
    return { totals, turn, before, leadDays };
  }
  function issue(code) {
    return ({
      limit: tr('请求受限，稍后再试', 'Rate limited, retry later'),
      short: tr('发布未满两个完整周', 'Fewer than two full weeks since launch'),
      repo: tr('仓库或子目录待核实', 'Repository or subdirectory not verified')
    })[code] || tr('暂未取得数据，请查原始记录', 'Unavailable. Check the source.');
  }
  function draw(p,q,r) {
    const diag = diagnosis(r), v = r.npm.data?.list;
    const common = (q.tasks || []).filter(id => p.tasks?.includes(id));
    const other = (q.tasks || []).filter(id => !p.tasks?.includes(id));
    const tags = (ids) => escape(ids.map(id => taskName(id)).join(' / ') || '—');
    const growth = opts.growth?.(q);
    let context = '';
    if (growth?.status === 'ok' && growth.source === 'npm' && growth.windows?.[1]?.[1] === end) {
      const dates = growth.windows.map(w => w[1]).join(' → ');
      const size = growth.small_sample ? tr(' · 样本少',' · Small sample') : '';
      const ownChange = Array.isArray(q.rankPoint) && q.status === 'ok' ? q.dlNpm - q.rankPoint[0] : null;
      const shown = Number.isSafeInteger(ownChange)
        ? tr('对方 ', 'Peer ') + (ownChange > 0 ? '+' : '') + fmt(ownChange) + tr(' 次 · ', ' pulls · ') : '';
      context = '<div class="r23-item"><strong>' + escape(taskName(q.primary)) + ' · ' +
        tr('30 天 npm 目录快照','30-day npm catalog') + '</strong>' +
        shown + tr('同批 ' + growth.paired + ' 款中 ' + growth.up + ' 款上涨',
          growth.up + ' of ' + growth.paired + ' matched packages grew') +
        size + '<small>' + tr('窗口截止日 ', 'Window cutoffs ') + escape(dates) + '</small></div>';
    }
    const group = (label, x, empty) => '<div class="r23-item"><strong>' + link(x.url,label) +
      '</strong>' + (x.issue ? escape(issue(x.issue)) : x.data?.length
        ? x.data.map(d => '<p>' + link(d.url,d.date.slice(5) + ' · ' + d.label) + ' ' + escape(d.text) + '</p>').join('')
        : escape(empty)) + '</div>';
    const npm = v?.length ? v.slice(0,5).map(d => link(d.url, d.date.slice(5) + ' · ' + d.version)).join(' / ') +
      (v.length > 5 ? tr(' 等 ' + v.length + ' 版',' · ' + v.length + ' versions') : '')
      : v ? tr('本周未查到发版', 'No versions found this week') : escape(issue(r.npm.issue));
    let motion = diag ? diag.totals.map(([prev,cur],i) => link(i ? r.b.url : r.a.url,
      i ? tr('对方','Peer') : tr('当前插件','Selected')) + ' ' + fmt(prev) + ' → ' + fmt(cur)).join(' · ')
      : [r.a,r.b].map((x,i) => link(x.url,i ? tr('对方','Peer') : tr('当前插件','Selected')) +
        ' ' + (x.issue ? escape(issue(x.issue)) : tr('已核对','Checked'))).join(' · ');
    if (diag) {
      const { turn,before,leadDays } = diag;
      motion += '<p>' + tr('本周有 ' + leadDays + ' 天对方的请求量更高。','The peer led on ' + leadDays + ' of 7 days. ') +
        (turn ? escape(tr('第一次单日反超发生在 ' + turn + '。', 'First daily crossover this week on ' + turn + '. ')) +
          (before ? tr('反超前最近一次周内发版 ', 'Latest earlier version this week ') + link(before.url,before.date + ' · ' + before.version)
            : tr('未核实到本周更早日期的发版。','No earlier release date confirmed this week.')) : '') + '</p>';
    }
    return '<div class="r23-item"><strong>' + tr('npm 请求 · 前 7 天 → 后 7 天', 'npm requests · previous → last seven days') +
      '</strong>' + motion + '</div>' + context + '<div class="r23-item"><strong>' + tr('任务与使用方式','Task and channel labels') +
      '</strong>' + tr('共同标注 ','Both tagged ') + tags(common) + '<br>' + tr('仅对方标注 ','Only peer tagged ') + tags(other) +
      '</div><div class="r23-item"><strong>' + link(r.npm.url,tr('对方 npm 发版','Peer npm versions')) + '</strong>' + npm + '</div>' +
      group(tr('对方仓库发布说明','Peer repository releases'), r.gh, tr('最近 30 条中未见该周记录','No match among the latest 30')) +
      group(r.doc.path || 'README', r.doc, tr('该路径有过往记录，本周未查到提交','Older commits found on this path, none this week')) +
      (r.doc.addition ? '<p>' + tr('最新提交中新增的文字 · ','Latest commit added · ') + escape(r.doc.addition) + '</p>' : '') +
      '<small>' + tr('仅列本周最多 3 条仓库发布与 3 条文档提交，多包仓库可能含其他项目。任务标注不全，文档和发版仅供核对，单日变化无法解释榜单升降。',
        'Up to three releases and three README commits. Shared repositories can include other projects. Tags may be incomplete. Daily crossovers do not establish causes of rank changes.') + '</small>';
  }
  function mount(container,p,q) {
    if (!container || !p || !q) return;
    const section = document.createElement('section');
    section.className = 'rivals23';
    section.innerHTML = '<div class="r23-head"><button type="button" class="btn-secondary" aria-expanded="false">' +
      tr('查对方这周更新','Check peer updates') + '</button><small>' + start + ' – ' + end + ' UTC · GitHub / npm</small></div>' +
      '<div class="r23-result" aria-live="polite" hidden></div>';
    container.prepend(section);
    const button = section.querySelector('button'), output = section.querySelector('.r23-result');
    let complete = false;
    button.onclick = async () => {
      if (!output.hidden) {
        output.hidden = true;
        button.setAttribute('aria-expanded','false');
        button.textContent = tr('查对方这周更新','Check peer updates');
        return;
      }
      output.hidden = false;
      button.setAttribute('aria-expanded','true');
      button.textContent = tr('收起更新','Hide updates');
      if (complete) return;
      if (globalThis.navigator?.onLine === false) {
        output.textContent = tr('当前离线。下方仍可对比快照，联网后重新展开核对。','Offline. Compare the snapshot below and reopen when online.');
        return;
      }
      button.disabled = true;
      output.textContent = tr('正在核对公开的发版、README 和逐日请求…','Checking public releases, README history and daily requests…');
      try {
        const result = await load(p,q);
        if (!section.isConnected) return;
        output.innerHTML = draw(p,q,result);
        complete = !Object.values(result).some(x => x.issue && ['limit','unknown'].includes(x.issue));
      } catch {
        output.textContent = tr('未能取得更新，收起后可重试。','Could not load updates. Collapse and retry.');
      } finally { button.disabled = false; }
    };
  }
  return { mount, load, draw, diagnosis };
}
