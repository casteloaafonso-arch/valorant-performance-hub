import { beforeEach, it, expect, vi } from 'vitest';
import { createInitialState } from '../src/data/seed';
const memory = new Map<string, string>();
beforeEach(() => {
  memory.clear(); vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: (key: string) => memory.get(key) || null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key) });
});
const csv = 'Scenario:, Test\nScore:, 125.5\nHit Count:, 8\nMiss Count:, 2\nChallenge Duration:, 60\n';
const filename = 'Test - Challenge - 2026.07.14-19.00.01 Stats.csv';
it('CSV preserva pontuação, segundos e duração', async () => {
  const { parseKovaaksCsvText } = await import('../src/lib/integrations'); const run = parseKovaaksCsvText(filename, csv)!;
  expect(run.score).toBe(125.5); expect(run.durationSeconds).toBe(60); expect(run.accuracyPct).toBe(80); expect(run.playedAt).toBe('2026-07-14 19:00:01');
});
it('CSV rejeita pontuações inválidas', async () => {
  const { parseKovaaksCsvText } = await import('../src/lib/integrations');
  expect(parseKovaaksCsvText(filename, 'Score:, NaN')).toBeNull(); expect(parseKovaaksCsvText(filename, 'Score:, -1')).toBeNull();
});
it('remove duplicados dentro do mesmo lote e entre importações', async () => {
  const { parseKovaaksCsvText, mergeKovaaksRunsIntoBenchmarks } = await import('../src/lib/integrations'); const run = parseKovaaksCsvText(filename, csv)!;
  const first = mergeKovaaksRunsIntoBenchmarks([], [], [run, run]); expect(first.addedRuns).toBe(1); expect(first.runs).toHaveLength(1);
  expect(mergeKovaaksRunsIntoBenchmarks(first.benchmarks, first.runs, [run]).addedRuns).toBe(0);
});
it('não mistura cenários com nomes parcialmente semelhantes e calcula média sem duplicar primeira amostra', async () => {
  const { parseKovaaksCsvText, mergeKovaaksRunsIntoBenchmarks } = await import('../src/lib/integrations'); const run = parseKovaaksCsvText(filename, csv)!;
  const result = mergeKovaaksRunsIntoBenchmarks([], [], [run, { ...run, id: 'b', accuracyPct: 60 }, { ...run, id: 'c', scenario: 'Test Small' }]);
  expect(result.benchmarks).toHaveLength(2); expect(result.benchmarks.find(b => b.scenario === 'Test')!.accuracyPct).toBe(70);
});
it('contrato simulado KovaaKs: attributes.epoch em string não se transforma em data de hoje', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([{ score: 1593.87, attributes: { epoch: '1766647878595', kills: 169, avgTtk: 0.35489 } }]))));
  const { fetchKovaaksOnlineScores } = await import('../src/lib/integrations'); const result = await fetchKovaaksOnlineScores('fixture-user', ['Fixture Scenario']);
  expect(result.runs[0].playedAt).toBe(new Date(1766647878595).toISOString()); expect(result.runs[0].accuracyAvailable).toBe(false); expect(result.runs[0].kills).toBe(169);
});
it('não envia chave HenrikDev pelo browser e exige autenticação', async () => {
  const spy = vi.fn(); vi.stubGlobal('fetch', spy);
  const { fetchValorantLiveData } = await import('../src/lib/integrations');
  const result = await fetchValorantLiveData('Test#EU', 'EU', { ...createInitialState().integrations, henrikApiKey: 'fixture-private-key', proxyUrl: '' });
  expect(result.error).toContain('servidor'); expect(spy).not.toHaveBeenCalled();
});
it('contrato HenrikDev simulado: RR em falta não é estimado e partidas usam match ID', async () => {
  const state = createInitialState(); state.auth = { userId: 'fixture-user', email: 'fixture@example.invalid', displayName: 'Fixture', provider: 'supabase', accessToken: 'fixture-jwt' }; state.supabaseConfig = { url: 'https://fixture.supabase.co', anonKey: 'fixture-public' };
  memory.set('valorant_performance_hub_fearless_v3', JSON.stringify(state));
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-jwt');
    const target = new URL(url).searchParams.get('target')!;
    if (target.includes('/v3/mmr/')) return new Response(JSON.stringify({ data: { current: { tier: { name: 'Immortal 3' }, rr: 210, elo: 2310 }, peak: { tier: { name: 'Immortal 3' } } } }));
    if (target.includes('mmr-history')) return new Response(JSON.stringify({ data: [] }));
    return new Response(JSON.stringify({ data: [{ metadata: { matchid: 'fixture-match-1', game_start: 1797753600, rounds_played: 20, game_length: 1800, map: 'Ascent' }, teams: { red: { has_won: true, rounds_won: 13 }, blue: { rounds_won: 7 } }, players: { all_players: [{ name: 'Test', tag: 'EU', team: 'Red', character: 'Fade', damage_made: 3000, stats: { kills: 20, deaths: 10, assists: 5, score: 4000, headshots: 10, bodyshots: 20, legshots: 0 } }] } }] }));
  }));
  const { fetchValorantLiveData } = await import('../src/lib/integrations'); const result = await fetchValorantLiveData('Test#EU', 'EU', { ...state.integrations, proxyUrl: 'https://fixture.supabase.co/functions/v1/sync-proxy' });
  expect(result.stats?.lastMatches[0].matchId).toBe('fixture-match-1'); expect(result.stats?.lastMatches[0].rrAvailable).toBe(false); expect(result.stats?.lastMatches[0].adr).toBe(150); expect(result.stats?.lastMatches[0].acs).toBe(200);
});
it('cache evita pedidos repetidos e rate limit impede novos pedidos imediatos', async () => {
  const spy = vi.fn().mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(new Response('{}', { status: 429 })); vi.stubGlobal('fetch', spy);
  const { cachedIntegrationFetch } = await import('../src/lib/integrationTransport');
  await cachedIntegrationFetch('https://fixture.test/a'); await cachedIntegrationFetch('https://fixture.test/a'); expect(spy).toHaveBeenCalledTimes(1);
  await cachedIntegrationFetch('https://fixture.test/b'); expect((await cachedIntegrationFetch('https://fixture.test/c')).status).toBe(429); expect(spy).toHaveBeenCalledTimes(2);
});
it('persistência local mantém históricos e remove a chave privada legada', async () => {
  const { saveLocalState, loadLocalState } = await import('../src/lib/supabase'); const state = createInitialState(); state.integrations.henrikApiKey = 'fixture-secret';
  saveLocalState(state); expect(loadLocalState()?.profile.riotId).toBe(state.profile.riotId); expect(memory.values().next().value).not.toContain('fixture-secret');
});
it('backup exportável não inclui sessões autenticadas nem credenciais', async () => {
  const { privateBackup } = await import('../src/lib/cloud'); const state = createInitialState(); state.auth = { userId: 'fixture', email: '', displayName: '', provider: 'supabase', accessToken: 'fixture-secret-jwt', refreshToken: 'fixture-refresh-secret' };
  expect(JSON.stringify(privateBackup(state))).not.toContain('fixture-secret-jwt'); expect(privateBackup(state).auth).toBeNull();
});
it('login Supabase simulado guarda token de renovação e expiração', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: { id: 'fixture-user', email: 'fixture@example.invalid' }, access_token: 'fixture-token', refresh_token: 'fixture-refresh', expires_in: 3600 }))));
  const { supabaseSignIn } = await import('../src/lib/supabase'); const result = await supabaseSignIn({ url: 'https://fixture.supabase.co', anonKey: 'fixture-public' }, 'fixture@example.invalid', 'fixture-password');
  expect(result.session?.refreshToken).toBe('fixture-refresh'); expect(Date.parse(result.session!.expiresAt!)).toBeGreaterThan(Date.now());
});
it('sincronização não relata sucesso quando a gravação de sessões falha', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(new Response('{}', { status: 403 })));
  const { supabasePushProfile } = await import('../src/lib/supabase'); const state = createInitialState(); state.sessions = [{ id: 'fixture', title: 'Fixture', category: 'aim', date: '2026-12-20', time: '19:00', durationMinutes: 30, completed: false }];
  const result = await supabasePushProfile({ url: 'https://fixture.supabase.co', anonKey: 'fixture-public' }, { userId: 'fixture', email: '', displayName: '', provider: 'supabase', accessToken: 'fixture-token' }, state);
  expect(result.ok).toBe(false); expect(result.error).toContain('sessões');
});
