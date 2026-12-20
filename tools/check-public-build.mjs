import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
const html = await readFile('dist/index.html', 'utf8');
const base = process.env.VITE_BASE_PATH || '/';
const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);
for (const asset of assets) {
  if (!asset.startsWith(base)) throw new Error(`Asset fora do base path: ${asset}`);
  await stat(join('dist', asset.slice(base.length)));
}
const manifest = JSON.parse(await readFile('dist/manifest.webmanifest', 'utf8'));
if (manifest.start_url !== './' || manifest.scope !== './') throw new Error('Manifest fora do subdiretório.');
const sw = await readFile('dist/sw.js', 'utf8');
if (!sw.includes('VPHUB_ASSETS') || sw.includes("ASSETS = ['/'")) throw new Error('Cache PWA inválida.');
// Optional local-only names supplied by the release operator, never committed to public source.
const privateSentinels = (process.env.PRIVATE_SENTINELS || '').split('\n').filter(Boolean);
async function check(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await check(path);
    else if (/PRIVADO|backup-original|\.env(?:$|\.)/i.test(entry.name)) throw new Error('Ficheiro privado encontrado no build público.');
    else if (/\.(js|html|json|webmanifest)$/.test(path)) {
      const text = await readFile(path, 'utf8');
      if (privateSentinels.some(value => text.includes(value))) throw new Error('Referência pessoal original encontrada no build público.');
    }
  }
}
await check('dist');
console.log(`Build público verificado: ${assets.length} referências estáticas, base ${base}, manifest relativo; ${privateSentinels.length} marcadores privados verificados.`);
