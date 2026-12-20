import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
it('service worker simulado serve shell e assets offline sem guardar endpoints privados', async () => {
  const handlers: Record<string, (event: any) => void> = {};
  const storage = new Map<string, Response>();
  const cache = { addAll: async (urls: string[]) => { for (const url of urls) storage.set(url, new Response(url.includes('index.html') ? '<html>fixture-shell</html>' : 'fixture-asset')); } };
  const self = { location: new URL('https://fixture.github.io/hub/sw.js'), VPHUB_VERSION: 'fixture', VPHUB_ASSETS: ['index.html', 'assets/app.js'], addEventListener: (key: string, value: any) => { handlers[key] = value; }, clients: { claim: async () => {} }, skipWaiting: () => {} };
  runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, URL, importScripts: () => {}, caches: { open: async () => cache, keys: async () => [], match: async (key: string | Request) => storage.get(typeof key === 'string' ? key : key.url)?.clone() }, fetch: async () => { throw new Error('fixture-offline'); } });
  let installing: Promise<unknown> = Promise.resolve(); handlers.install({ waitUntil: (task: Promise<unknown>) => { installing = task; } }); await installing;
  let response: Promise<Response> | undefined;
  handlers.fetch({ request: { url: 'https://fixture.github.io/hub/', method: 'GET', mode: 'navigate' }, respondWith: (task: Promise<Response>) => { response = task; } });
  expect(await (await response!).text()).toContain('fixture-shell');
  response = undefined;
  handlers.fetch({ request: new Request('https://fixture.supabase.co/rest/v1/profiles'), respondWith: (task: Promise<Response>) => { response = task; } }); expect(response).toBeUndefined();
  expect([...storage.keys()].every(key => key.startsWith('https://fixture.github.io/hub/'))).toBe(true);
});
