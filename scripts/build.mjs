import { mkdir, copyFile, rm, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url), dist = new URL('dist/', root);
await rm(dist, { recursive: true, force: true });
await mkdir(new URL('src/', dist), { recursive: true });
for (const path of ['index.html','style.css','src/app.js','src/core.js','src/vault.js','src/store.js','_headers']) await copyFile(new URL(path, root), new URL(path, dist));
await writeFile(new URL('healthz.txt', dist), 'ok\n');
console.log('OWNIT static build ready in dist/');
