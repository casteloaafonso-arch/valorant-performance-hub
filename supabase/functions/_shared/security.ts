import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
export function cors(req: Request) {
  const origin = req.headers.get('origin') || '';
  const allowed = (Deno.env.get('ALLOWED_ORIGINS') || 'https://casteloaafonso-arch.github.io,http://127.0.0.1:4174,http://localhost:5173').split(',').map(s => s.trim());
  return { 'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : 'null', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Vary': 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
}
export async function authenticate(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user;
}
export function admin() { return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!); }
export async function allowRequest(userId: string, scope: string, max: number) {
  const { data, error } = await admin().rpc('consume_sync_limit', { p_user: userId, p_scope: scope, p_limit: max });
  return !error && data === true;
}
