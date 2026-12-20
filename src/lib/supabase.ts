import { pushCloud } from './cloud';
import type { AppState, AuthSession, SupabaseConfig } from '@/types';

const STORAGE_KEY = 'valorant_performance_hub_fearless_v3';

export function getEnvSupabaseConfig(): SupabaseConfig {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return {
      url: meta.env?.VITE_SUPABASE_URL || '',
      anonKey: meta.env?.VITE_SUPABASE_ANON_KEY || '',
    };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export function isSupabaseConfigured(cfg: SupabaseConfig): boolean {
  return Boolean(
    cfg?.url &&
    cfg?.anonKey &&
    cfg.url.startsWith('http') &&
    !cfg.url.includes('seu-projeto')
  );
}

export function loadLocalState(): Partial<AppState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed.integrations) parsed.integrations.henrikApiKey = '';
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalState(state: AppState): void {
  try {
    const serialized = JSON.stringify({ ...state, integrations: { ...state.integrations, henrikApiKey: '' } });
    localStorage.setItem(STORAGE_KEY, serialized);
    if (state.auth?.provider === 'supabase') localStorage.setItem('vphub_user_' + state.auth.userId, JSON.stringify({ ...state, auth: null, integrations: { ...state.integrations, henrikApiKey: '' } }));
  } catch {
    // quota exceeded or storage disabled
  }
}

export function clearLocalState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function buildHeaders(cfg: SupabaseConfig, accessToken?: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    apikey: cfg.anonKey,
    Authorization: `Bearer ${accessToken || cfg.anonKey}`,
  };
}

export async function supabaseTestConnection(cfg: SupabaseConfig): Promise<{ ok: boolean; message: string }> {
  if (!isSupabaseConfigured(cfg)) {
    return { ok: false, message: 'Insere uma URL e Anon Key válidas do teu projeto Supabase.' };
  }
  try {
    const base = cfg.url.replace(/\/$/, '');
    const res = await fetch(`${base}/rest/v1/profiles?select=id&limit=1`, {
      method: 'GET',
      headers: buildHeaders(cfg),
    });
    if (res.ok) {
      return { ok: true, message: 'Ligação ao endpoint Supabase confirmada.' };
    }
    return { ok: false, message: `Resposta inesperada (${res.status}). Verifica a URL e se executaste o schema.sql.` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Não foi possível contactar o servidor Supabase.',
    };
  }
}

export async function supabaseSignIn(
  cfg: SupabaseConfig,
  email: string,
  password: string
): Promise<{ session?: AuthSession; error?: string }> {
  const base = cfg.url.replace(/\/$/, '');
  const res = await fetch(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { error: data.error_description || data.msg || 'Credenciais inválidas no Supabase.' };
  }
  return {
    session: {
      userId: data.user?.id || 'supabase-user',
      email: data.user?.email || email,
      displayName: data.user?.user_metadata?.display_name || email.split('@')[0],
      provider: 'supabase',
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString(),
    },
  };
}

export async function supabaseSignUp(
  cfg: SupabaseConfig,
  email: string,
  password: string,
  displayName: string
): Promise<{ session?: AuthSession; message?: string; error?: string }> {
  const base = cfg.url.replace(/\/$/, '');
  const res = await fetch(`${base}/auth/v1/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
    body: JSON.stringify({ email, password, data: { display_name: displayName } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { error: data.error_description || data.msg || 'Erro ao criar conta no Supabase.' };
  }
  if (data.access_token) {
    return {
      session: {
        userId: data.user?.id || 'supabase-user',
        email: data.user?.email || email,
        displayName,
        provider: 'supabase',
        accessToken: data.access_token,
      },
    };
  }
  return { message: 'Conta criada! Confirma o email enviado pelo Supabase para iniciar sessão.' };
}

export async function supabasePushProfile(
  cfg: SupabaseConfig,
  auth: AuthSession,
  state: AppState
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured(cfg) || auth.provider !== 'supabase' || !auth.accessToken) {
    return { ok: false, error: 'Sessão Supabase não autenticada.' };
  }
  const base = cfg.url.replace(/\/$/, '');
  const headers = {
    ...buildHeaders(cfg, auth.accessToken),
    Prefer: 'resolution=merge-duplicates',
  };
  try {
    const profileRes = await fetch(`${base}/rest/v1/profiles`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        id: auth.userId,
        display_name: state.profile.displayName,
        riot_id: state.profile.riotId,
        region: state.profile.region,
        current_rank: state.profile.currentRank,
        current_rr: state.profile.currentRr,
        target_rank: state.profile.targetRank,
        target_rr: state.profile.targetRr,
        main_agent: state.profile.mainAgent,
        role: state.profile.role,
        weekly_target_minutes: state.profile.weeklyTargetMinutes,
        weekly_goal_title: state.profile.weeklyGoalTitle,
        weekly_goal_checklist: state.profile.weeklyGoalChecklist,
        sensitivity: state.profile.sensitivity,
        dpi: state.profile.dpi,
        resolution: state.profile.resolution,
        crosshair_code: state.profile.crosshairCode,
        sound_enabled: state.profile.soundEnabled,
        sound_volume: state.profile.soundVolume,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!profileRes.ok) {
      return { ok: false, error: `Falha ao sincronizar perfil (${profileRes.status}).` };
    }
    if (state.sessions.length > 0) {
      const sessionsRes = await fetch(`${base}/rest/v1/training_sessions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(
          state.sessions.map((s) => ({
            id: s.id,
            user_id: auth.userId,
            title: s.title,
            category: s.category,
            scheduled_date: s.date,
            scheduled_time: s.time,
            duration_minutes: s.durationMinutes,
            completed: s.completed,
            notes: s.notes || '',
            metadata: { kind: s.kind, actualMinutes: s.actualMinutes, externalId: s.externalId, cancelled: s.cancelled, seriesId: s.seriesId, source: s.source },
          }))
        ),
      });
      if (!sessionsRes.ok) return { ok: false, error: `Falha nas sessões (${sessionsRes.status}).` };
    }
    if (state.kovaaksRuns.length > 0) {
      const runsRes = await fetch(`${base}/rest/v1/kovaaks_runs`, {
        method: 'POST',
        headers,
        body: JSON.stringify(
          state.kovaaksRuns.map((r) => ({
            id: r.id,
            user_id: auth.userId,
            scenario: r.scenario,
            score: r.score,
            accuracy_pct: r.accuracyPct,
            hits: r.hits,
            misses: r.misses,
            kills: r.kills,
            avg_ttk: r.avgTtk,
            played_at: r.playedAt,
            source: r.source,
            duration_seconds: r.durationSeconds ?? null,
          }))
        ),
      });
      if (!runsRes.ok) return { ok: false, error: `Falha nos resultados (${runsRes.status}).` };
    }
    await pushCloud(cfg, auth, state);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erro de rede na sincronização.' };
  }
}
