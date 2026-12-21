// Self-contained pure helpers serialized into the static dashboard via Function#toString.
// Do NOT reference module-level variables outside each exported function.

export function computeSnapshotDiff(p, ctx = {}, pre = null) {
  const universe = ctx.universe || [];
  const dates = ctx.dates || [];
  const snapshotDate = ctx.snapshotDate || '';
  const tasks = ctx.tasks || {};
  const metric = ['dlNpm', 'dlMirror', 'dlRaw'].includes(ctx.metric) ? ctx.metric : 'dlNpm';
  const v = ctx.v || null;
  const sample = ctx.sample || null;
  const dayMs = 86400000;
  const parseDay = (s) => (s && s.length >= 10 ? Date.parse(s.slice(0, 10) + 'T00:00:00Z') : NaN);
  const stripNote = (s) => String(s ?? '').replace(/\s*它的 HTTP 路由没有 DSH 的访问检查[，,][^。]*。?/g, '').trim();

  const comparable = (item) => item && (item.status === 'ok' || item.status === 'duplicate');
  const firstDailyIdx = pre
    ? pre.firstDailyIdx
    : dates.findIndex((d) => typeof d === 'string' && d >= '2026-12-19');
  const latestIdxRaw = dates.indexOf(snapshotDate);
  const latestIdx = pre ? pre.latestIdx : latestIdxRaw >= 0 ? latestIdxRaw : dates.length - 1;

  let prevIdx = pre ? pre.prevIdx : -1;
  if (!pre && firstDailyIdx >= 0 && latestIdx > firstDailyIdx) {
    const snapMs = parseDay(snapshotDate || dates[latestIdx]);
    const targetMs = snapMs - 7 * dayMs;
    let bestScore = Infinity;
    for (let i = firstDailyIdx; i < latestIdx; i++) {
      const ms = parseDay(dates[i]);
      if (!Number.isFinite(ms)) continue;
      const span = Math.round((snapMs - ms) / dayMs);
      if (span <= 0 || span > 10) continue;
      const score = Math.abs(ms - targetMs) + (span > 7 ? 3 * dayMs : 0);
      if (score < bestScore) {
        bestScore = score;
        prevIdx = i;
      }
    }
  }

  const prevDate = prevIdx >= 0 ? dates[prevIdx] : null;
  const spanDays =
    prevDate && snapshotDate ? Math.max(1, Math.round((parseDay(snapshotDate) - parseDay(prevDate)) / dayMs)) : null;

  const prevPointOf = (item) => {
    if (pre?.prevByKey) return pre.prevByKey.get(item.key) || null;
    if (!prevDate || !Array.isArray(item?.hist) || !item.hist.length) return null;
    let chosen = null;
    for (const pt of item.hist) {
      if (!Array.isArray(pt) || pt.length < 4) continue;
      const idx = pt[0];
      if (idx < firstDailyIdx || idx > prevIdx) continue;
      const dlMirror = pt[2];
      const dlRaw = pt[3];
      if (!Number.isFinite(dlMirror) || !Number.isFinite(dlRaw) || dlMirror < 0 || dlRaw < dlMirror) continue;
      if (!chosen || idx >= chosen.idx) {
        chosen = { idx, stars: pt[1], dlMirror, dlRaw, dlNpm: dlRaw - dlMirror };
      }
    }
    return chosen;
  };

  const valOfPrev = (pt) => (pt ? pt[metric] : null);
  const trackOf = (item) => {
    const tid = item.primary ?? item.tasks?.find((t) => tasks[t]?.axis !== 'channel') ?? null;
    return tid && tasks[tid] ? { id: tid, label: tasks[tid].zh || tid } : { id: '', label: item.cat || '' };
  };

  let downloads7d = null;
  let releases7d = null;
  if (v?.series?.length >= 14) {
    const last7 = v.series.slice(-7).reduce((s, d) => s + (d.n || 0), 0);
    const prev7 = v.series.slice(-14, -7).reduce((s, d) => s + (d.n || 0), 0);
    const diffPct = prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : null;
    downloads7d = { last7, prev7, diffPct };
    if (v.series.every((d) => Number.isFinite(d.versions))) {
      const rel7 = v.series.slice(-7).reduce((s, d) => s + (d.versions || 0), 0);
      const relPrev7 = v.series.slice(-14, -7).reduce((s, d) => s + (d.versions || 0), 0);
      releases7d = { last7: rel7, prev7: relPrev7 };
    }
  }

  let spike = null;
  if (v?.series?.length && Number.isFinite(v.npm) && v.npm >= 1000) {
    const sortedDays = [...v.series].sort((a, b) => (b.n || 0) - (a.n || 0));
    const peakDay = sortedDays[0];
    const peakShare = (peakDay?.n || 0) / v.npm;
    const top3Sum = sortedDays.slice(0, 3).reduce((s, d) => s + (d.n || 0), 0);
    const top3Share = top3Sum / v.npm;
    if (peakShare >= 0.45) {
      spike = {
        source: 'daily',
        days: 1,
        pct: Math.round(peakShare * 100),
        peakDate: peakDay.date,
        peakN: peakDay.n,
      };
    } else if (top3Share >= 0.7) {
      spike = {
        source: 'daily',
        days: 3,
        pct: Math.round(top3Share * 100),
        peakDate: peakDay.date,
        peakN: peakDay.n,
      };
    }
  }

  const prevPt = comparable(p) ? prevPointOf(p) : null;
  if (!spike && prevPt && Number.isFinite(p.dlNpm) && p.dlNpm >= 3000) {
    const jump = p.dlNpm - prevPt.dlNpm;
    if (jump > 0 && jump / p.dlNpm >= 0.5) {
      spike = {
        source: 'snapshot',
        days: spanDays || 2,
        pct: Math.round((100 * jump) / p.dlNpm),
        jump,
      };
    }
  }

  const crossSourceDivergence = Boolean(
    comparable(p) && Number.isFinite(p.dlNpm) && Number.isFinite(p.dlMirror) && p.dlNpm >= 3000 && p.dlMirror < 500,
  );

  let rank = null;
  const passedMe = [];
  const iPassed = [];
  if (comparable(p) && prevPt && universe.length) {
    const pPrev = valOfPrev(prevPt);
    const pCur = p[metric];
    let curRank = pre?.curRankByKey ? pre.curRankByKey.get(p.key) : null;
    let prevRank = pre?.prevRankByKey ? pre.prevRankByKey.get(p.key) : null;
    let curGreater = 0;
    let prevGreater = 0;
    let prevTotal = 0;

    const list = pre?.paired || universe;
    for (const entry of list) {
      const q = pre?.paired ? entry.item : entry;
      const qp = pre?.paired ? entry.prev : prevPointOf(q);
      const qCur = q[metric];
      if (!pre?.curRankByKey && qCur > pCur) curGreater++;
      if (!qp) continue;
      const qPrev = valOfPrev(qp);
      prevTotal++;
      if (!pre?.prevRankByKey && qPrev > pPrev) prevGreater++;
      if (q.key === p.key) continue;
      if (qPrev <= pPrev && qCur > pCur) {
        const tk = trackOf(q);
        passedMe.push({
          key: q.key,
          name: q.name,
          npm: q.npm,
          title: q.title || '',
          prev: qPrev,
          cur: qCur,
          trackId: tk.id,
          trackLabel: tk.label,
        });
      } else if (qPrev > pPrev && qCur <= pCur) {
        const tk = trackOf(q);
        iPassed.push({
          key: q.key,
          name: q.name,
          npm: q.npm,
          title: q.title || '',
          prev: qPrev,
          cur: qCur,
          trackId: tk.id,
          trackLabel: tk.label,
        });
      }
    }
    if (!curRank) curRank = curGreater + 1;
    if (!prevRank) prevRank = prevGreater + 1;
    passedMe.sort((a, b) => b.cur - a.cur || a.name.localeCompare(b.name));
    iPassed.sort((a, b) => b.cur - a.cur || a.name.localeCompare(b.name));
    rank = {
      prev: prevRank,
      cur: curRank,
      delta: prevRank - curRank,
      prevTotal: pre?.prevTotal ?? prevTotal,
      curTotal: universe.length,
    };
  }

  let track = null;
  const tid = sample?.id || p.primary || p.tasks?.[0] || null;
  if (comparable(p) && tid && tasks[tid] && universe.length) {
    const isChannel = tasks[tid]?.axis === 'channel';
    const mode = isChannel ? 'channel' : sample?.mode === 'all' ? 'all' : 'primary';
    const bucketKey = mode + ':' + tid;
    const curTrackPeers = pre?.trackGroups?.get(bucketKey)
      ? pre.trackGroups.get(bucketKey)
      : universe
          .filter((q) => (mode === 'primary' ? q.primary === tid : q.tasks?.includes(tid)))
          .sort((a, b) => b[metric] - a[metric] || a.npm.localeCompare(b.npm));
    if (curTrackPeers.length) {
      let curTrackRank = null;
      let prevTrackRank = null;
      let rk = 0;
      for (let i = 0; i < curTrackPeers.length; i++) {
        if (!i || curTrackPeers[i - 1][metric] !== curTrackPeers[i][metric]) rk = i + 1;
        if (curTrackPeers[i].key === p.key) curTrackRank = rk;
      }
      const prevTrackPeers = [];
      const newIn = [];
      for (const q of curTrackPeers) {
        const qp = prevPointOf(q);
        if (qp) {
          prevTrackPeers.push({ q, v: valOfPrev(qp) });
        } else if (q.key !== p.key) {
          newIn.push({
            key: q.key,
            name: q.name,
            npm: q.npm,
            title: q.title || '',
            cur: q[metric],
            added: q.added || '',
          });
        }
      }
      prevTrackPeers.sort((a, b) => b.v - a.v || a.q.npm.localeCompare(b.q.npm));
      let prk = 0;
      for (let i = 0; i < prevTrackPeers.length; i++) {
        if (!i || prevTrackPeers[i - 1].v !== prevTrackPeers[i].v) prk = i + 1;
        if (prevTrackPeers[i].q.key === p.key) prevTrackRank = prk;
      }

      let lead = null;
      let gapAhead = null;
      if (curTrackRank === 1 && curTrackPeers.length >= 2) {
        const curSecond = curTrackPeers.find((q) => q.key !== p.key && q.npmLower !== p.npmLower);
        const prevSecond = prevTrackPeers.find((x) => x.q.key !== p.key && x.q.npmLower !== p.npmLower);
        if (curSecond) {
          const curLead = p[metric] - curSecond[metric];
          const prevLead =
            prevPt && prevSecond && prevTrackRank === 1 ? valOfPrev(prevPt) - prevSecond.v : null;
          lead = [prevLead, curLead, curSecond.npm || curSecond.name];
        }
      } else if (curTrackRank && curTrackRank > 1) {
        const curAhead = curTrackPeers.find((q) => q[metric] > p[metric] && q.key !== p.key);
        const curIdx = curTrackPeers.findIndex((q) => q.key === p.key);
        const directAhead = curIdx > 0 ? curTrackPeers[curIdx - 1] : curAhead;
        if (directAhead) {
          const curGap = directAhead[metric] - p[metric];
          const prevDirect = prevPointOf(directAhead);
          const prevGap = prevPt && prevDirect ? valOfPrev(prevDirect) - valOfPrev(prevPt) : null;
          gapAhead = [prevGap, curGap, directAhead.npm || directAhead.name];
        }
      }

      track = {
        id: tid,
        label: tasks[tid].zh || tid,
        mode,
        prevRank: prevTrackRank,
        curRank: curTrackRank,
        prevCount: prevTrackPeers.length,
        curCount: curTrackPeers.length,
        lead,
        gapAhead,
        newIn: newIn.sort((a, b) => b.cur - a.cur).slice(0, 6),
        noteClean: stripNote(p.ai?.reason || ''),
      };
    }
  }

  return {
    since: prevDate,
    spanDays,
    metric,
    downloads7d,
    releases7d,
    stars: prevPt ? [prevPt.stars, p.stars] : null,
    mirror: prevPt ? [prevPt.dlMirror, p.dlMirror] : null,
    npm30d: prevPt ? [prevPt.dlNpm, p.dlNpm] : null,
    rank,
    passedMe,
    iPassed,
    track,
    crossSourceDivergence,
    spike,
  };
}

export function buildAgentPayload(p, ctx = {}) {
  const {
    windowStart = '',
    windowEnd = '',
    snapshotDate = '',
    diff = null,
    rankGlobal = null,
    nextTier = null,
    typicalMedian = 1239,
    trackMeta = null,
    peers = [],
    tasks = {},
    v = null,
    baseUrl = 'https://oxmumu3.github.io/dsh-ecosystem-observatory/v1',
  } = ctx;

  const stripNote = (s) =>
    String(s ?? '')
      .replace(/\s*它的 HTTP 路由没有 DSH 的访问检查[，,][^。]*。?/g, '')
      .replace(/^(?:[-*+•]|\d+\.)\s+/, '')
      .trim();

  const pluginId = p.npm || p.key;
  const trackId = trackMeta?.id || p.primary || null;
  const changes = diff
    ? {
        since: diff.since,
        span_days: diff.spanDays,
        rank: diff.rank ? [diff.rank.prev, diff.rank.cur] : null,
        track_rank: diff.track ? [diff.track.prevRank, diff.track.curRank] : null,
        lead_over_next: diff.track?.lead ? [diff.track.lead[0], diff.track.lead[1]] : null,
        gap_to_ahead: diff.track?.gapAhead ? [diff.track.gapAhead[0], diff.track.gapAhead[1]] : null,
        releases_7d: diff.releases7d ? [diff.releases7d.prev7, diff.releases7d.last7] : null,
        stars: diff.stars,
        mirror_30d: diff.mirror,
        new_in_track: (diff.track?.newIn || []).map((x) => x.npm || x.name),
        overtaken_by: (diff.passedMe || []).slice(0, 15).map((x) => x.npm || x.name),
        overtook: (diff.iPassed || []).slice(0, 15).map((x) => x.npm || x.name),
      }
    : null;

  const payload = {
    schema: 1,
    plugin: pluginId,
    key: p.key,
    title: p.title || null,
    version: p.version || null,
    compat: p.compat || 'undeclared',
    snapshot: snapshotDate,
    window: windowStart && windowEnd ? `${windowStart}/${windowEnd}` : null,
    status: p.status || 'none',
    changes,
    downloads: {
      npm_30d: Number.isFinite(p.dlNpm) ? p.dlNpm : null,
      mirror_30d: Number.isFinite(p.dlMirror) && p.dlMirror >= 0 ? p.dlMirror : null,
      mirror_active_500: Number.isFinite(p.dlMirror) ? p.dlMirror >= 500 : false,
      typical_plugin_npm_30d: typicalMedian,
      cross_source_divergence: Boolean(diff?.crossSourceDivergence),
      spike: diff?.spike || null,
      last_7d: diff?.downloads7d?.last7 ?? null,
      prev_7d: diff?.downloads7d?.prev7 ?? null,
    },
    rank: rankGlobal
      ? {
          overall: rankGlobal.rank,
          of: rankGlobal.total,
          top_percent: rankGlobal.topPct,
          next_tier: nextTier
            ? { label: nextTier[0], rank: nextTier[2], gap: Math.max(0, nextTier[1] - (p.dlNpm || 0)) }
            : null,
        }
      : null,
    track: trackId
      ? {
          id: trackId,
          label: trackMeta?.label || tasks[trackId]?.zh || trackId,
          plugins: trackMeta?.plugins ?? diff?.track?.curCount ?? null,
          active_plugins: trackMeta?.active_plugins ?? null,
          rank: trackMeta?.rank ?? diff?.track?.curRank ?? null,
          lead_over_next: diff?.track?.lead ? diff.track.lead[1] : null,
          gap_to_ahead: diff?.track?.gapAhead ? diff.track.gapAhead[1] : null,
        }
      : null,
    peers: peers.slice(0, 5).map((item) => ({
      rank: item.rank ?? null,
      name: item.name || item.npm || item.key,
      npm_30d: Number.isFinite(item.npm_30d) ? item.npm_30d : null,
      mirror_30d: Number.isFinite(item.mirror_30d) && item.mirror_30d >= 0 ? item.mirror_30d : null,
      summary: stripNote(item.summary || ''),
    })),
    daily: v?.series?.length
      ? v.series.map((d) => ({ date: d.date, n: d.n, releases: d.versions ?? 0 }))
      : null,
    endpoints: {
      self: p.npm ? `${baseUrl}/plugin/${p.npm}.json` : null,
      track: trackId ? `${baseUrl}/track/${trackId}.json` : null,
      baseline: `${baseUrl}/baseline.json`,
    },
  };
  return payload;
}
