import { loadLocalState, saveLocalState } from './supabase';
import type { AppState } from '@/types';
const cache = new Map<string, { at: number; status: number; body: string; headers: Headers }>();
const pending = new Map<string, Promise<Response>>();
let blockedUntil = 0;
export async function integrationHeaders(endpoint?: string): Promise<Record<string, string>> {
  const state = loadLocalState();
  const auth = state?.auth, cfg = state?.supabaseConfig;
  if (!auth || auth.provider !== 'supabase' || !cfg?.url || !auth.accessToken) return {};
  if (endpoint && new URL(endpoint).origin !== new URL(cfg.url).origin) return {};
  let token = auth.accessToken;
  if (auth.expiresAt && Date.parse(auth.expiresAt) < Date.now() + 60000) {
    if (!auth.refreshToken) return {};
    const res = await globalThis.fetch(`${cfg.url.replace(/\/$/, '')}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: cfg.anonKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: auth.refreshToken }), signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return {};
    const data = await res.json(); token = data.access_token;
    state!.auth = { ...auth, accessToken: token, refreshToken: data.refresh_token, expiresAt: new Date(Date.now() + data.expires_in * 1000).toISOString() };
    saveLocalState(state as AppState);
    window.dispatchEvent(new CustomEvent('hub-auth-refreshed', { detail: state!.auth }));
  }
  return { Authorization: `Bearer ${token}`, apikey: cfg.anonKey };
}
export async function cachedIntegrationFetch(input: string, init?: RequestInit): Promise<Response> {
  const auth = new Headers(init?.headers).get('Authorization') || '';
  const key = `${loadLocalState()?.auth?.userId || 'local'}:${auth}:${input}`;
  const entry = cache.get(key);
  if (entry && Date.now() - entry.at < 5 * 60000) return new Response(entry.body, { status: entry.status, headers: entry.headers });
  if (Date.now() < blockedUntil) return new Response('{}', { status: 429 });
  const existing = pending.get(key); if (existing) return (await existing).clone();
  const task = (async () => {
    const response = await globalThis.fetch(input, { ...init, signal: AbortSignal.timeout(20000) });
    if (response.status === 429) blockedUntil = Date.now() + Math.max(60, Number(response.headers.get('Retry-After')) || 60) * 1000;
    if (response.ok) {
      const body = await response.clone().text();
      cache.set(key, { at: Date.now(), status: response.status, headers: response.headers, body });
      if (cache.size > 100) cache.delete(cache.keys().next().value!);
    }
    return response;
  })();
  pending.set(key, task);
  try { return (await task).clone(); } finally { pending.delete(key); }
}
