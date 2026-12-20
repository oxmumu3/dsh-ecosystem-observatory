import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { createFallback, validFallback } from '../scripts/lib/readme-fallback.mjs';

const p = {
  url: 'https://github.com/team/suite/tree/main/plugins/one-agent',
  npm: '@team/one-agent',
  version: '1.2.3',
};
const sibling = { ...p, url: p.url.replace('one-agent', 'two-agent'), npm: '@team/two-agent' };
const description = 'This DSH plugin lets you read project documentation from a phone.';
const root = 'https://raw.githubusercontent.com/team/suite/main/README.md';
const onlyRoot = (body) => async (url) => (url === root ? body : null);
const lookup = (read, plugins = [p]) => createFallback(plugins, { read });

test('npm registry requires a matching package, a real README and a non-versioned public URL', async () => {
  const read = async (url) =>
    url === 'https://registry.npmjs.org/@team%2Fone-agent'
      ? JSON.stringify({ name: p.npm, readme: description })
      : null;
  const doc = await lookup(read)(p);
  assert.equal(doc.url, 'https://www.npmjs.com/package/@team/one-agent');
  assert.equal(doc.source, 'npm');
  assert.equal(validFallback(p, doc), true);
  assert.equal(validFallback(p, { ...doc, body: 'altered' }), false);
  assert.equal(validFallback(p, { ...doc, url: doc.url + '-other' }), false);
  assert.equal(await createFallback([p], { used: [doc], read })(p), null);
  for (const entry of [
    { name: 'different', readme: description },
    { name: p.npm, readme: 'ERROR: No README data found!'.repeat(2) },
    { name: p.npm, readme: 'The Simplified Chinese README is now the repository default. See README.md.' },
  ]) {
    const attempt = lookup(async (url) => (url.includes('registry.npmjs.org') ? JSON.stringify(entry) : null));
    assert.equal(await attempt(p), null);
  }
});

test('a portfolio README is rejected unless uniquely anchored to this exact plugin', async () => {
  const plugins = [p, sibling];
  for (const suffix of ['', '@team/one-agent-pro', '@team/one-agent @team/two-agent']) {
    assert.equal(await lookup(onlyRoot(description + ' ' + suffix), plugins)(p), null);
  }
  const match = lookup(onlyRoot(description + ' ' + p.npm), plugins);
  const doc = await match(p);
  assert.equal(doc.source, 'root');
  assert.ok(validFallback(p, doc));
  assert.equal(await match(sibling), null);
  assert.equal(validFallback(sibling, doc), false);
  assert.equal(await lookup(onlyRoot('suite ' + description))(p), null);
});

test('alternate branch documents stay in the exact subdirectory and cannot be shared', async () => {
  const fallback = lookup(async (url) => (url.endsWith('/Readme.md') ? description : null), [p, sibling]);
  const doc = await fallback(p);
  assert.equal(doc.source, 'branch');
  assert.equal(doc.url, 'https://github.com/team/suite/blob/main/plugins/one-agent/Readme.md');
  assert.ok(validFallback(p, doc));
  assert.equal(await fallback(sibling), null);
});

function registry(file, type = 48, patch = {}) {
  const tar = Buffer.alloc(2048);
  tar.write(file);
  tar.write(Buffer.byteLength(description).toString(8).padStart(11, '0'), 124);
  tar[156] = type;
  tar.write(description, 512);
  const compressed = gzipSync(tar);
  const url = 'https://registry.npmjs.org/@team/one-agent/-/one-agent-1.2.3.tgz';
  const dist = {
    tarball: url,
    integrity: 'sha512-' + createHash('sha512').update(compressed).digest('base64'),
    ...patch,
  };
  const readBytes = async (target) => {
    if (target === 'https://registry.npmjs.org/@team%2Fone-agent/1.2.3') {
      return Buffer.from(JSON.stringify({ name: p.npm, version: p.version, dist }));
    }
    assert.equal(target, url);
    return compressed;
  };
  return createFallback([p], { read: async () => null, readBytes })(p);
}

test('only an integrity-checked, exact npm release can supply a regular README member', async () => {
  const doc = await registry('package/README.md');
  assert.equal(doc.source, 'npm-version');
  assert.equal(doc.url, 'https://www.npmjs.com/package/@team/one-agent/v/1.2.3');
  assert.equal(doc.body, description);
  assert.ok(validFallback(p, doc));
  assert.equal(await registry('package/sub/README.md'), null);
  assert.equal(await registry('package/README.md', 50), null);
  for (const patch of [
    { integrity: 'mismatch' },
    { unpackedSize: 8000001 },
    { tarball: 'https://example.org/pkg' },
  ]) {
    assert.equal(await registry('package/README.md', 48, patch), null);
  }
});
