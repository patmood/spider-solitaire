import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const worker = await readFile('src/sw.js', 'utf8');
const files = (await readdir('public', { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => `${entry.parentPath}/${entry.name}`.slice('public/'.length))
  .sort();
const assets = await Promise.all(files.map(async file => [file,
  'sha256-' + createHash('sha256').update(await readFile(`public/${file}`)).digest('base64'),
]));
const manifest = JSON.stringify(assets);
const version = createHash('sha256').update(worker).update(manifest).digest('hex').slice(0, 20);
await writeFile('public/sw.js', `const version = ${JSON.stringify(version)};\nconst assets = ${manifest};\n${worker}`);
