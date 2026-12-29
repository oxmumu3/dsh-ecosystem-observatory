// One UTC day belongs to at most one post-release group. Neighboring
// reference windows may contain other releases, which remain visible.
export function releaseReview(v, end, peers = []) {
  const day = 86400000, count = n => Number.isSafeInteger(n) && n >= 0;
  const usable = x => x?.end === end && x.series?.length === 30 &&
    x.series.every((d,i) => count(d.n) && Date.parse(d.date) === Date.parse(end) - (29-i)*day);
  if (!usable(v) || !v.first || !v.series.every(d => count(d.versions))) return null;
  const rows = v.series;
  const sum = (s, k = 'n') => s.reduce((a,b) => a+b[k], 0);
  const ratio = (a,b) => a>0 ? Math.round(1000*(b-a)/a)/10 : null;
  const out = [];
  for (let i=0; i<30; i++) {
    if (!rows[i].versions || rows[i].date < v.first) continue;
    const after = rows.slice(i,i+7);
    const pre = i>=7 && rows[i-7].date >= v.first ? rows.slice(i-7,i) : [];
    const peak = after.reduce((a,b) => a.n >= b.n ? a : b);
    const complete = after.length === 7 && pre.length === 7;
    const a = pre.length ? sum(pre) : null, b = sum(after);
    const next = i+14 <= rows.length ? rows.slice(i+7,i+14) : [];
    const names = [], seen = new Set();
    let old = 0, cur = 0;
    if (complete) for (const {npm, record} of peers) {
      if (!npm || seen.has(npm.toLowerCase()) || !usable(record) || !record.first || record.first>pre[0].date) continue;
      seen.add(npm.toLowerCase());
      names.push(npm);
      old+=sum(record.series.slice(i-7,i));
      cur+=sum(record.series.slice(i,i+7));
    }
    out.push({
      start: rows[i].date, end: after.at(-1).date, n_days:after.length,
      publications: sum(after,'versions'), versions: (v.releases || []).filter(r =>
        r.at.slice(0,10)>=rows[i].date && r.at.slice(0,10)<=after.at(-1).date).map(r=>r.version),
      prior: a, prior_publications: pre.length ? sum(pre,'versions') : null,
      current: b, comparable: complete, pct_change: complete ? ratio(a,b) : null,
      peak: {date:peak.date, requests:peak.n},
      follow_up: next.length ? { start:next[0].date,end:next.at(-1).date,requests:sum(next),publications:sum(next,'versions'),
        pct_vs_prior:a!=null?ratio(a,sum(next)):null } : null,
      peers: names.length ? {names, prior:old, current:cur, pct_change:ratio(old,cur)} : null,
    });
    i+=6;
  }
  return { source:'api.npmjs.org', through:end, groups:out.reverse() };
}

export function renderReleaseReview(report,tr,fmt,esc) {
  if (!report?.groups.length) return '';
  const label = (x) => x==null?'':(x>0?'+':'')+x+'%';
  const span = g => g.start.slice(5)+' – '+g.end.slice(5);
  const latest = report.groups[0];
  const focus = report.groups.find(g=>g.comparable) || latest;
  const change = g => g.comparable ? fmt(g.prior)+' → '+fmt(g.current)+' '+label(g.pct_change) :
    g.n_days<7 ? tr('发版后仅 '+g.n_days+' 天','Only '+g.n_days+' days observed') : tr('发版前记录不足','Incomplete baseline');
  return `<details class="rel23" data-release-review><summary><b>${tr('发版复盘','Release review')}</b><span>${span(focus)} · ${tr('发版 '+focus.publications+' 次','Releases '+focus.publications)} · ${change(focus)}</span></summary>
    <p>${tr('npm 逐日请求 · UTC。发版日起 7 天内的版本合并，与此前 7 天比较。下周仍可能有发版，变化不能单独归因于某一版。','UTC npm counts. Group releases within seven days, compare with the prior week. Other releases may affect both comparisons.')}</p>
    ${report.groups.map(g=>`<section>
      <strong>${span(g)} · ${tr('发版 '+g.publications+' 次',g.publications+' releases')}</strong>
      <small>${g.versions.map(s=>esc(s)).slice(0,4).join(' · ')}${g.versions.length>4?' …':''}</small>
      <div>${tr('前后两周','Before / after')}　${change(g)}${g.prior_publications?tr('，前周发版 '+g.prior_publications+' 次',', previous releases '+g.prior_publications):''}</div>
      <div>${tr('组内峰值','Peak')}　${g.peak.date.slice(5)} · ${fmt(g.peak.requests)}</div>
      <div>${tr('随后 7 天','Following week')}　${g.follow_up?
        fmt(g.follow_up.requests)+tr(' 次，发版 '+g.follow_up.publications+' 次',' requests, releases '+g.follow_up.publications)
        +(g.follow_up.pct_vs_prior!=null?tr('，比发版前 ',', vs. baseline ')+label(g.follow_up.pct_vs_prior):''):tr('尚未满 7 天','Incomplete')}</div>
      ${g.comparable?`<div>${tr('同期同行','Peers')}　${g.peers?
        fmt(g.peers.prior)+' → '+fmt(g.peers.current)+' '+label(g.peers.pct_change)+' · '+g.peers.names.map(esc).join(', ')
        :tr('暂无同主任务的完整日记录','No same-task peers verified for these dates')}</div>`:''}
    </section>`).join('')}
    <p>${tr('只对比有同窗记录的同行样本。','Only verified peers for the same dates are compared.')}</p>
  </details>`;
}
