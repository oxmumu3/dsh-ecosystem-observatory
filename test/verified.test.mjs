import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyPackage, preferVerified } from '../scripts/lib/verified.mjs';

const name = '@sample/test';
const start = '2024-02-28', end = '2024-03-01';
const times = {
  created: '2024-02-28T09:00:00Z',
  '1.0.0': '2024-02-28T09:00:00Z',
  '1.0.1': '2024-02-29T05:00:00+08:00',
  '1.1.0-rc.1': '2024-03-01T09:00:00Z',
  '1.1.0': '2024-03-02T09:00:00Z',
  modified: '2024-03-03T10:00:00Z',
};

// Simulate the three public APIs. Tests never depend on network access.
function options(adjust = () => {}) {
  return { fetch: async (url, init) => {
    assert.equal(init.credentials, 'omit');
    const { hostname, pathname } = new URL(url);
    let source, row;
    if (hostname === 'registry.npmjs.org') {
      assert.equal(decodeURIComponent(pathname.slice(1)), name);
      source = 'registry';
      row = { name, time: { ...times } };
    } else {
      const [, , type, range, pkg] = pathname.split('/');
      const [a, b] = range.split(':');
      const target = decodeURIComponent(pkg);
      source = hostname === 'api.npmjs.org' ? 'npm' : 'mirror';
      row = { package: target, start: a, end: b, downloads: 8 };
      if (target === 'npm') source += '-control';
      else if (type === 'range') {
        row.downloads = [10, 2, 20].map((downloads, i) => ({
          day: new Date(Date.parse(a) + i * 86400000).toISOString().slice(0, 10), downloads,
        }));
      } else if (source === 'npm') source = 'history';
    }
    const status = adjust(source, row);
    return Response.json(row, { status: status || 200 });
  }};
}

test('embedded function sums independent channels, counts UTC releases, separates the last day', async () => {
  const embedded = Function('return (' + verifyPackage.toString() + ')')();
  const r = await embedded(name, start, end, options());
  assert.equal(r.status, 'ok');
  assert.deepEqual([r.npm, r.mirror, r.total, r.day, r.life], [32, 8, 40, 20, 32]);
  assert.deepEqual([r.versions, r.releaseDays, r.on, r.off], [3, 2, 15, 2]);
  assert.equal(r.releases[1].at, '2024-02-28T21:00:00.000Z');
  assert.deepEqual(r.series.map((d) => d.versions), [2, 0, 1]);
});

test('does not fill an unreported day, count a duplicate, accept stale dates or accept another package', async () => {
  for (const change of [
    (r) => r.downloads.pop(),
    (r) => { r.downloads[1].day = start; },
    (r) => { r.downloads[1].downloads = null; },
    (r) => { r.downloads[1].downloads = -1; },
    (r) => { r.package = 'other'; },
    (r) => { r.end = start; },
  ]) {
    const r = await verifyPackage(name, start, end, options((s, body) => {
      if (s === 'npm') change(body);
    }));
    assert.equal(r.status, 'partial');
    assert.deepEqual([r.npm, r.day, r.total, r.life, r.on, r.off, r.mirror], [null, null, null, null, null, null, 8]);
    assert.deepEqual(r.series, []);
  }
});

test('an empty control day blocks that feed, but a measured zero is valid', async () => {
  const delayed = await verifyPackage(name, start, end, options((s, body) => {
    if (s === 'npm-control') body.downloads = 0;
  }));
  assert.equal(delayed.issues.npm, 'source-pending');
  assert.equal(delayed.total, null);
  const ok = await verifyPackage(name, start, end, options((s, body) => {
    if (s === 'npm') body.downloads[2].downloads = 0;
    if (s === 'mirror') body.downloads = 0;
  }));
  assert.equal(ok.status, 'ok');
  assert.deepEqual([ok.day, ok.total], [0, 12]);
});

test('failed mirror request never changes npm counts or becomes a zero or a total', async () => {
  for (const code of [404, 429, 503]) {
    const r = await verifyPackage(name, start, end, options((s) => s === 'mirror' ? code : 200));
    assert.equal(r.issues.mirror, 'http-' + code);
    assert.deepEqual([r.npm, r.life, r.mirror, r.total], [32, 32, null, null]);
  }
  const blocked = await verifyPackage(name, start, end, { fetch: async () => { throw new TypeError(); } });
  assert.equal(blocked.status, 'unavailable');
  assert.equal(blocked.issues.mirror, 'network-or-cors');
});

test('unknown releases and incomplete timestamps are not evidence of zero releases', async () => {
  const r = await verifyPackage(name, start, end, options((s, body) => {
    if (s === 'registry') body.time['1.0.1'] = '2024-02-29T06:00:00';
  }));
  assert.equal(r.issues.registry, 'invalid-publish-time');
  assert.deepEqual([r.total, r.versions, r.releaseDays, r.on, r.off, r.first, r.life], [40, null, null, null, null, null, null]);
  assert.equal(r.series[0].versions, null);
});

test('averages exclude pre-publication days and empty cohorts stay null', async () => {
  const r = await verifyPackage(name, start, end, options((s, body) => {
    if (s === 'registry') body.time = { '1.0.0': '2024-03-01T10:00:00Z' };
    if (s === 'npm') body.downloads[0].downloads = body.downloads[1].downloads = 0;
  }));
  assert.deepEqual([r.life, r.on, r.off, r.versions], [20, 20, null, 1]);
});

test('history beyond the first range is disjoint and its failure cannot invalidate this month', async () => {
  for (const fail of [false, true]) {
    const history = [];
    const r = await verifyPackage(name, start, end, options((s, body) => {
      if (s === 'registry') body.time = { '1.0.0': '2023-03-01T01:00:00Z' };
      if (s === 'npm') body.downloads = Array.from({ length: 365 }, (_, i) => ({
        day: new Date(Date.parse(body.start) + i * 86400000).toISOString().slice(0, 10), downloads: 1,
      }));
      if (s === 'history') {
        history.push([body.start, body.end]);
        if (fail) return 503;
      }
    }));
    assert.deepEqual(history, [['2023-03-01', '2023-03-02']]);
    assert.deepEqual([r.npm, r.day, r.life, r.on, r.off], [3, 1, fail ? null : 373, null, 1]);
  }
});

test('on outage retain only an intact same-window result and its original check time', async () => {
  const old = await verifyPackage(name, start, end, options());
  const outage = await verifyPackage(name, start, end, options(() => 429));
  const kept = preferVerified(outage, old);
  assert.equal(kept.checkedAt, old.checkedAt);
  assert.equal(kept.cached, true);
  assert.equal(kept.retryIssues.npm, 'http-429');
  assert.equal(preferVerified(outage, { ...old, end: '2024-02-29' }), outage);
  assert.equal(preferVerified(old, kept), old);
});

test('refuses invalid package identifiers, malformed and unclosed windows before fetching', async () => {
  let called = false;
  for (const args of [['..', start, end], ['@a/b/c', start, end], [name, '2024-02-31', end],
    [name, end, start], [name, start, '2999-01-01']]) {
    await assert.rejects(verifyPackage(...args, { fetch: () => { called = true; } }), /invalid-/);
  }
  assert.equal(called, false);
});

test('a reused package name cannot imply zero activity before its first publication', async () => {
  const r = await verifyPackage(name, start, end, options((s, body) => {
    if (s === 'registry') body.time = { '1.0.0': '2024-03-02T00:00:00Z' };
  }));
  assert.equal(r.status, 'unavailable');
  assert.equal(r.issues.npm, 'not-yet-published');
  assert.deepEqual([r.first, r.npm, r.mirror, r.total, r.life], ['2024-03-02', null, null, null, null]);
});
