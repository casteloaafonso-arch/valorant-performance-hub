// Adaptador para um remetente autorizado pelo utilizador. Não é um webhook oficial PRACC.
import { admin, allowRequest } from '../_shared/security.ts';
Deno.serve(async req => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return reply({ error: 'Método não permitido.' }, 405);
  const secret = Deno.env.get('WEBHOOK_SECRET'), userId = Deno.env.get('TARGET_USER_ID');
  if (!secret || !userId) return reply({ error: 'Integração não configurada.' }, 503);
  if (req.headers.get('x-webhook-secret') !== secret) return reply({ error: 'Não autorizado.' }, 401);
  try {
    if (!await allowRequest(userId, 'pracc-webhook', 10)) return reply({ error: 'Limite de pedidos.' }, 429);
    const text = await req.text(); if (text.length > 32000) return reply({ error: 'Pedido demasiado grande.' }, 413);
    const body = JSON.parse(text);
    if (typeof body.id !== 'string' || !/^[\w.:-]{1,160}$/.test(body.id) || typeof body.opponent !== 'string' || !body.opponent.trim() || body.opponent.length > 160 || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.time) || !['Bo1', 'Bo2', 'Bo3'].includes(body.format) || !['Agendada', 'Confirmada', 'Concluída', 'Cancelada'].includes(body.status)) return reply({ error: 'ID externo, adversário, data, hora, formato e estado válidos são obrigatórios.' }, 400);
    const duration = Number(body.duration_minutes || 120);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 1440 || body.maps && (!Array.isArray(body.maps) || body.maps.length > 10)) return reply({ error: 'Duração ou mapas inválidos.' }, 400);
    const { error } = await admin().rpc('upsert_imported_pracc', { p_user: userId, p_id: body.id, p_opponent: body.opponent.trim(), p_date: body.date, p_time: body.time, p_format: body.format, p_status: body.status, p_duration: duration, p_maps: body.maps || [], p_notes: String(body.notes || '').slice(0, 4000) });
    if (error) return reply({ error: 'Não foi possível guardar a pracc.' }, 400);
    return reply({ ok: true });
  } catch { return reply({ error: 'Pedido inválido.' }, 400); }
});
