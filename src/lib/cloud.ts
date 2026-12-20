import type { AppState, AuthSession, SupabaseConfig } from '@/types';
import { mergeKovaaksRunsIntoBenchmarks } from './integrations';
import { applyTrainingEvidence } from './calendar';
export function privateBackup(state: AppState) {
  return { ...state, auth: null, supabaseConfig: { url: '', anonKey: '' }, integrations: { ...state.integrations, henrikApiKey: '' } };
}
function headers(cfg: SupabaseConfig, auth: AuthSession) {
  if (auth.provider !== 'supabase' || !auth.accessToken || !cfg.url.startsWith('https://')) throw new Error('Inicia sessão Supabase.');
  if (auth.expiresAt && Date.parse(auth.expiresAt) <= Date.now()) throw new Error('Sessão expirada. Inicia sessão novamente.');
  return { apikey: cfg.anonKey, Authorization: `Bearer ${auth.accessToken}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' };
}
export async function pushCloud(cfg: SupabaseConfig, auth: AuthSession, state: AppState) {
  const h = headers(cfg, auth), base = cfg.url.replace(/\/$/, '');
  const writes: [string, unknown][] = [ ['hub_backups', { user_id: auth.userId, payload: privateBackup(state), updated_at: new Date().toISOString() }],
    ['valorant_matches', (state.matchHistory || []).map(m => ({ user_id: auth.userId, match_id: m.matchId, payload: m }))],
    ['rr_history', (state.rrHistory || []).map(r => ({ user_id: auth.userId, fetched_at: r.fetchedAt, rank: r.rank, rr: r.rr }))] ];
  for (const [table, body] of writes) {
    if (Array.isArray(body) && !body.length) continue;
    const res = await fetch(`${base}/rest/v1/${table}`, { method: 'POST', headers: h, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`Falha em ${table} (${res.status}). Confirma a migração e RLS.`);
  }
}
export async function pullCloud(cfg: SupabaseConfig, auth: AuthSession, current: AppState, restoreBackup = true): Promise<AppState> {
  const h = headers(cfg, auth), base = cfg.url.replace(/\/$/, '');
  const read = async (table: string) => {
    const result: Record<string, any>[] = [];
    for (let offset = 0; ; offset += 1000) {
      const res = await fetch(`${base}/rest/v1/${table}?user_id=eq.${encodeURIComponent(auth.userId)}&select=*&offset=${offset}&limit=1000`, { headers: h, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`Falha ao ler ${table} (${res.status}).`);
      const rows = await res.json(); result.push(...rows); if (rows.length < 1000) break;
    }
    return result;
  };
  const [backup, rows, sessions, praccs, matches, rr, sync] = await Promise.all(['hub_backups', 'kovaaks_runs', 'training_sessions', 'praccs', 'valorant_matches', 'rr_history', 'sync_status'].map(read));
  const saved = restoreBackup ? backup[0]?.payload : undefined;
  if (saved && (!saved.profile || !Array.isArray(saved.sessions) || !Array.isArray(saved.warmups))) throw new Error('Backup cloud inválido.');
  const next: AppState = { ...current, ...saved, auth, supabaseConfig: cfg };
  const merged = mergeKovaaksRunsIntoBenchmarks(next.benchmarks, next.kovaaksRuns, rows.map(r => ({ id: r.id, scenario: r.scenario, score: r.score, accuracyPct: r.accuracy_pct, hits: r.hits, misses: r.misses, kills: r.kills, avgTtk: r.avg_ttk, playedAt: r.played_at, durationSeconds: r.duration_seconds, source: r.source })));
  next.kovaaksRuns = merged.runs; next.benchmarks = merged.benchmarks;
  // The snapshot is authoritative for local edits/deletions; only server imports are merged over it.
  const imported = sessions.filter(s => s.metadata?.source === 'pracc').map(s => {
    const local = next.sessions.find(event => event.id === s.id);
    return { id: s.id, title: s.title, date: s.scheduled_date, time: s.scheduled_time, category: s.category,
      durationMinutes: s.duration_minutes, completed: Boolean(s.completed || (!s.metadata.cancelled && local?.completed)),
      notes: local?.notes ?? s.notes, ...s.metadata };
  });
  next.sessions = applyTrainingEvidence([...new Map([...next.sessions, ...imported].map(s => [s.id, s])).values()], next.kovaaksRuns);
  next.praccs = [...new Map([...next.praccs, ...praccs.filter(p => p.id.startsWith('external_')).map(p => {
    const local = next.praccs.find(pracc => pracc.id === p.id);
    return { id: p.id, opponent: p.opponent, date: p.scheduled_date, time: p.scheduled_time, format: p.format,
      status: p.status === 'Cancelada' ? 'Cancelada' : local?.status === 'Concluída' ? 'Concluída' : p.status,
      maps: p.maps, teamGoal: local?.teamGoal ?? p.team_goal, postNotes: local?.postNotes ?? p.post_notes,
      linkedSessionId: `pracc_${p.id.slice(9)}` };
  })].map(p => [p.id, p])).values()];
  next.matchHistory = [...new Map([...(next.matchHistory || []), ...matches.map(m => m.payload)].map(m => [m.matchId, m])).values()];
  next.rrHistory = [...new Map([...(next.rrHistory || []), ...rr.map(r => ({ fetchedAt: r.fetched_at, rank: r.rank, rr: r.rr }))].map(r => [r.fetchedAt, r])).values()];
  const latest = sync.find(s => s.provider === 'henrikdev');
  if (latest?.payload && (!next.liveValorant || latest.payload.fetchedAt > next.liveValorant.fetchedAt)) {
    next.liveValorant = latest.payload; next.profile = { ...next.profile, currentRank: latest.payload.currentRank, currentRr: latest.payload.currentRr };
    next.integrations = { ...next.integrations, lastValorantSync: latest.last_success, lastError: latest.error };
  }
  return next;
}

export async function pushHistory(cfg: SupabaseConfig, auth: AuthSession, state: AppState) {
  const h = headers(cfg, auth), base = cfg.url.replace(/\/$/, '');
  for (const [table, body] of [
    ['valorant_matches', (state.matchHistory || []).map(m => ({ user_id: auth.userId, match_id: m.matchId, payload: m }))],
    ['rr_history', (state.rrHistory || []).map(r => ({ user_id: auth.userId, fetched_at: r.fetchedAt, rank: r.rank, rr: r.rr }))]
  ] as const) {
    if (!body.length) continue;
    const res = await fetch(base + '/rest/v1/' + table, { method: 'POST', headers: h, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error('Histórico guardado localmente; falha ao enviar para Supabase (' + res.status + ').');
  }
}
