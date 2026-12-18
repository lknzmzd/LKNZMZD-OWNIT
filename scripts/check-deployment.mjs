import { readFile, readdir } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const origin = 'https://ownit.lknzmzd.com/';
const root = new URL('../dist/', import.meta.url);

export async function verifyDeployment(load, expected, assets) {
  async function get(path) {
    const response = await load(origin + path, {
      signal:AbortSignal.timeout(8000), cache:'no-store', redirect:'error'
    });
    if (response.status !== 200) throw Error('/' + path + ' returned HTTP ' + response.status);
    return response;
  }

  const home = await get('');
  const html = await home.text();
  if (!html.includes('OWNIT v' + expected.version) || !html.includes('src="/src/app.js"'))
    throw Error('Homepage differs from the release. Observed ' +
      (html.match(/OWNIT v[0-9.]+/i)?.[0] ?? 'no version marker'));
  const release = await (await get('version.json')).json();
  if (release.version !== expected.version || release.build !== expected.build)
    throw Error('Waiting for build ' + expected.build);
  if (!(home.headers.get('content-security-policy') || '').includes("object-src 'none'"))
    throw Error('Homepage is missing the expected content security policy');
  if ((await (await get('healthz.txt')).text()).trim() !== 'ok') throw Error('Unexpected health response');

  await Promise.all(assets.map(async ([path, bytes]) => {
    const file = await get(path);
    if (!Buffer.from(await file.arrayBuffer()).equals(bytes))
      throw Error('Different published file at /' + path);
  }));
}

async function main() {
  const expected = JSON.parse(await readFile(new URL('version.json', root), 'utf8'));
  const scripts = await readdir(new URL('src/', root));
  const files = ['style.css', 'mark.svg', 'room.svg', ...scripts.map(f => 'src/' + f)];
  const assets = await Promise.all(files.map(async path => [path, await readFile(new URL(path, root))]));
  const deadline = Date.now() + 240000;
  do {
    try {
      await verifyDeployment(fetch, expected, assets);
      console.log(`Verified ${origin} OWNIT v${expected.version} build ${expected.build} and ${assets.length} static files`);
      return;
    } catch (error) {
      console.warn('Public deployment check failed. ' + error.message);
    }
    await sleep(12000);
  } while (Date.now() < deadline);
  throw Error('Public deployment could not be verified for build ' + expected.build);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
