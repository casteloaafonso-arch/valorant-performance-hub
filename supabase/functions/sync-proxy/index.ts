import { authenticate, cors, allowRequest, admin } from '../_shared/security.ts';
Deno.serve(async req => {
  const headers = cors(req);
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'GET') return reply({ error: 'Método não permitido.' }, 405);
  try {
    const user = await authenticate(req); if (!user) return reply({ error: 'Autenticação obrigatória.' }, 401);
    if (!await allowRequest(user.id, 'proxy', 20)) return reply({ error: 'Limite de pedidos. Aguarda um minuto.' }, 429);
    const raw = new URL(req.url).searchParams.get('target'); if (!raw || raw.length > 2000) return reply({ error: 'Destino inválido.' }, 400);
    const target = new URL(raw);
    if (target.protocol !== 'https:' || target.port || target.username || target.password) return reply({ error: 'Destino inválido.' }, 400);
    const henrik = target.hostname === 'api.henrikdev.xyz' && /^\/valorant\/(?:v3\/mmr\/(?:eu|na|br|ap|kr|latam)\/pc\/[^/]+\/[^/]+|v2\/mmr\/(?:eu|na|br|ap|kr|latam)\/[^/]+\/[^/]+|v1\/mmr-history\/(?:eu|na|br|ap|kr|latam)\/[^/]+\/[^/]+|v3\/matches\/(?:eu|na|br|ap|kr|latam)\/[^/]+\/[^/]+)$/.test(target.pathname);
    const kovaaks = target.hostname === 'kovaaks.com' && target.pathname === '/webapp-backend/user/scenario/last-scores/by-name';
    if (!henrik && !kovaaks) return reply({ error: 'Endpoint não autorizado.' }, 403);
    const allowedParams = kovaaks ? ['username', 'scenarioName'] : ['mode', 'size'];
    if ([...target.searchParams.keys()].some(k => !allowedParams.includes(k))) return reply({ error: 'Parâmetros inválidos.' }, 400);
    if (henrik && target.pathname.includes('/matches/')) { target.searchParams.set('mode', 'competitive'); target.searchParams.set('size', '10'); }
    const key = Deno.env.get('HENRIK_API_KEY');
    if (henrik && !key) return reply({ error: 'HENRIK_API_KEY não configurada no servidor.' }, 503);
    const db = admin();
    const { data: cached } = await db.from('integration_cache').select('payload,created_at').eq('user_id', user.id).eq('request_url', target.href).maybeSingle();
    if (cached && Date.now() - Date.parse(cached.created_at) < 300000) return reply(cached.payload);
    const upstream = await fetch(target.href, { headers: henrik ? { Authorization: key! } : {}, redirect: 'error', signal: AbortSignal.timeout(15000) });
    const body = await upstream.json();
    if (upstream.ok) await db.from('integration_cache').upsert({ user_id: user.id, request_url: target.href, payload: body, created_at: new Date().toISOString() });
    if (upstream.status === 429) headers['Cache-Control'] = 'no-store';
    return reply(body, upstream.status);
  } catch { return reply({ error: 'Falha ao contactar a origem. Tenta novamente mais tarde.' }, 502); }
});
