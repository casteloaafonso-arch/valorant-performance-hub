import { admin, allowRequest } from '../_shared/security.ts';
import { normalizeValorant } from '../_shared/valorant.ts';
// Invoke only from Supabase Cron/Vault, with x-cron-secret. One explicitly configured personal account.
Deno.serve(async req => {
  const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  const secret = Deno.env.get('CRON_SECRET'), userId = Deno.env.get('TARGET_USER_ID');
  if (req.method !== 'POST') return reply({ error: 'Método não permitido.' }, 405);
  if (!secret || !userId || Deno.env.get('BACKGROUND_SYNC_ENABLED') !== 'true') return reply({ error: 'Sincronização de fundo não configurada.' }, 503);
  if (req.headers.get('x-cron-secret') !== secret) return reply({ error: 'Não autorizado.' }, 401);
  if (!await allowRequest(userId, 'scheduled-sync', 1)) return reply({ error: 'Limite de pedidos.' }, 429);
  const db = admin(), at = new Date().toISOString();
  try {
    const { data: profile, error } = await db.from('profiles').select('riot_id,region').eq('id', userId).single();
    if (error || !profile || !profile.riot_id.includes('#')) throw new Error('Guarda primeiro o perfil no Supabase.');
    const index = profile.riot_id.lastIndexOf('#'), name = encodeURIComponent(profile.riot_id.slice(0, index)), tag = encodeURIComponent(profile.riot_id.slice(index + 1)), region = profile.region.toLowerCase();
    if (!['eu', 'na', 'br', 'ap', 'kr', 'latam'].includes(region)) throw new Error('Região inválida.');
    const key = Deno.env.get('HENRIK_API_KEY'); if (!key) throw new Error('HENRIK_API_KEY em falta.');
    const get = async (path: string) => {
      const res = await fetch('https://api.henrikdev.xyz' + path, { headers: { Authorization: key }, redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HenrikDev HTTP ${res.status}.`);
      return (await res.json()).data;
    };
    const mmr = await get(`/valorant/v3/mmr/${region}/pc/${name}/${tag}`);
    const history = await get(`/valorant/v1/mmr-history/${region}/${name}/${tag}`);
    const matches = await get(`/valorant/v3/matches/${region}/${name}/${tag}?mode=competitive&size=10`);
    const stats = normalizeValorant(mmr, matches, history, profile.riot_id, at);
    const writes = [db.from('rr_history').upsert({ user_id: userId, fetched_at: at, rank: stats.currentRank, rr: stats.currentRr }),
      db.from('sync_status').upsert({ user_id: userId, provider: 'henrikdev', last_success: at, last_attempt: at, error: null, payload: stats })];
    if (stats.lastMatches.length) writes.push(db.from('valorant_matches').upsert(stats.lastMatches.map(m => ({ user_id: userId, match_id: m.matchId, payload: m }))));
    const results = await Promise.all(writes); if (results.some(r => r.error)) throw new Error('Falha ao persistir a sincronização.');
    return reply({ ok: true, matches: stats.lastMatches.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha de sincronização.';
    await db.from('sync_status').upsert({ user_id: userId, provider: 'henrikdev', last_attempt: at, error: message });
    return reply({ error: message }, 502);
  }
});
