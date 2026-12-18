import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { verifyDeployment } from '../scripts/check-deployment.mjs';

const expected = {version:'0.3.0',build:'test-build'};
const assets = [['src/app.js',Buffer.from('app')]];
function fixture(changes = {}) {
  const contents = {
    'version.json': JSON.stringify(expected),
    '': '<script src="/src/app.js"></script>OWNIT v0.3.0',
    'healthz.txt': 'ok\n',
    'src/app.js': 'app',
    ...changes
  };
  return async (url, opts) => {
    assert.equal(opts.redirect,'error');
    const {origin, pathname} = new URL(url);
    assert.equal(origin,'https://ownit.lknzmzd.com');
    const value = contents[pathname.slice(1)];
    return new Response(value, {status:value ? 200 : 403,
      headers:{'content-security-policy':"object-src 'none'"}});
  };
}

test('published build matches release, health, homepage and static files', async () => {
  await verifyDeployment(fixture(),expected,assets);
});

test('deployment check fails on HTTP denial, stale build, partial rollout or broken health response', async () => {
  for (const changes of [{'version.json':null}, {'version.json':'{"version":"0.3.0","build":"old"}'},
    {'':'old homepage'}, {'src/app.js':'old'}, {'healthz.txt':'html'}]) {
    await assert.rejects(verifyDeployment(fixture(changes),expected,assets));
  }
});

test('the production Worker publishes the static build directory only', async () => {
  const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  assert.equal(config.name,'lknzmzd-ownit');
  assert.equal(config.assets.directory,'./dist');
  assert.equal(config.main,undefined);
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
});
