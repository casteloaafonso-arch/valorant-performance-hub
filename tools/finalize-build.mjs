import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
async function walk(dir, prefix = '') {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) result.push(...await walk(join(dir, entry.name), path + '/'));
    else if (!['sw.js', 'precache.js', '404.html'].includes(entry.name)) result.push(path);
  }
  return result;
}
const assets = await walk('dist');
await writeFile('dist/precache.js', `self.VPHUB_VERSION=${JSON.stringify(Date.now().toString())};self.VPHUB_ASSETS=${JSON.stringify(assets)};`);
