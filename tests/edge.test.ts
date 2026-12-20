import { beforeEach, it, expect, vi } from 'vitest';
const security = vi.hoisted(() => ({ authenticate: vi.fn(), allowRequest: vi.fn(), admin: vi.fn(), cors: () => ({ 'Content-Type': 'application/json' }) }));
vi.mock('../supabase/functions/_shared/security.ts', () => security);
let handler: (req: Request) => Promise<Response>;
beforeEach(() => {
  vi.resetModules(); security.authenticate.mockReset().mockResolvedValue({ id: 'fixture-user' }); security.allowRequest.mockReset().mockResolvedValue(true); security.admin.mockReset();
  vi.stubGlobal('Deno', { env: { get: (name: string) => ({ HENRIK_API_KEY: 'fixture-server-secret', WEBHOOK_SECRET: 'fixture-webhook-secret', TARGET_USER_ID: 'fixture-user' } as Record<string, string>)[name] }, serve: (fn: typeof handler) => { handler = fn; } });
});
const request = (target: string) => new Request('https://fixture.supabase.co/functions/v1/sync-proxy?target=' + encodeURIComponent(target));
it('proxy recusa pedidos não autenticados', async () => {
  security.authenticate.mockResolvedValue(null); await import('../supabase/functions/sync-proxy/index'); expect((await handler(request('https://api.henrikdev.xyz/valorant/v3/mmr/eu/pc/Fixture/EU'))).status).toBe(401);
});
it('proxy recusa hosts/rotas/protocolos/parâmetros não autorizados', async () => {
  await import('../supabase/functions/sync-proxy/index');
  for (const target of ['http://api.henrikdev.xyz/valorant/v3/mmr/eu/pc/Fixture/EU', 'https://127.0.0.1/private', 'https://api.henrikdev.xyz/admin', 'https://api.henrikdev.xyz/valorant/v3/mmr/eu/pc/Fixture/EU?api_key=bad']) expect((await handler(request(target))).status).toBeGreaterThanOrEqual(400);
});
it('proxy aplica limite antes de contactar a origem', async () => {
  security.allowRequest.mockResolvedValue(false); const spy = vi.fn(); vi.stubGlobal('fetch', spy); await import('../supabase/functions/sync-proxy/index'); expect((await handler(request('https://api.henrikdev.xyz/valorant/v3/mmr/eu/pc/Fixture/EU'))).status).toBe(429); expect(spy).not.toHaveBeenCalled();
});
it('webhook falha sem segredo e não usa um UUID do corpo', async () => {
  await import('../supabase/functions/pracc-webhook/index');
  expect((await handler(new Request('https://fixture.test', { method: 'POST', body: '{}' }))).status).toBe(401);
  const rpc = vi.fn().mockResolvedValue({ error: null }); security.admin.mockReturnValue({ rpc });
  const result = await handler(new Request('https://fixture.test', { method: 'POST', headers: { 'x-webhook-secret': 'fixture-webhook-secret' }, body: JSON.stringify({ user_id: 'attacker-chosen-user', id: 'external-1', opponent: 'Fixture Team', date: '2026-12-22', time: '21:00', format: 'Bo2', status: 'Confirmada' }) }));
  expect(result.status).toBe(200); expect(rpc.mock.calls[0][1].p_user).toBe('fixture-user'); expect(rpc.mock.calls[0][1].p_maps).toEqual([]);
});
it('webhook não funciona quando o segredo do servidor não está configurado', async () => {
  vi.stubGlobal('Deno', { env: { get: () => undefined }, serve: (fn: typeof handler) => { handler = fn; } });
  await import('../supabase/functions/pracc-webhook/index'); expect((await handler(new Request('https://fixture.test', { method: 'POST', body: '{}' }))).status).toBe(503);
});
