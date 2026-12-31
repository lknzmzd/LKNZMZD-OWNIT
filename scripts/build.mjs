import { mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const { version } = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const paths = [
  'index.html', 'robots.txt', 'sitemap.xml', 'style.css', 'mark.svg', 'room.svg', '_headers',
  ...['app','core','labels','panels','plans','reports','sample','store','ui','vault','views'].map(name => 'src/' + name + '.js')
];
const hash = createHash('sha256');
await rm(dist, { recursive:true, force:true });
await mkdir(new URL('src/', dist), { recursive:true });
for (const path of paths) {
  const file = new URL(path, root);
  if (path.endsWith('.js')) execFileSync(process.execPath, ['--check',path], {cwd:root});
  hash.update(path).update(await readFile(file));
  await copyFile(file, new URL(path, dist));
}
const build = hash.digest('hex').slice(0,16);
await writeFile(new URL('healthz.txt', dist), 'ok\n');
await writeFile(new URL('version.json', dist), JSON.stringify({ version, build }) + '\n');
console.log('Built OWNIT v' + version + ' (' + build + ')');
