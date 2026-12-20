import type { AppState } from '@/types';
import { createInitialState } from '@/data/seed';
import { lisbonInstant } from './calendar';
export function restoreBackup(value: unknown, current: AppState): AppState {
  if (!value || typeof value !== 'object') throw new Error('Backup inválido.');
  const saved = value as Partial<AppState>;
  if (!saved.profile || !Array.isArray(saved.warmups)) throw new Error('Backup sem perfil ou warmups.');
  const base = createInitialState();
  const next = { ...base, ...saved, profile: { ...base.profile, ...saved.profile }, auth: current.auth, supabaseConfig: current.supabaseConfig, integrations: { ...base.integrations, ...saved.integrations, henrikApiKey: '' } };
  for (const key of ['sessions', 'praccs', 'snapshots', 'vods', 'journalEntries', 'benchmarks', 'kovaaksRuns', 'favoritePlaylists'] as const) {
    if (!Array.isArray(next[key])) throw new Error(`Campo inválido no backup: ${key}.`);
  }
  for (const s of next.sessions) {
    lisbonInstant(s.date, s.time);
    if (typeof s.id !== 'string' || typeof s.title !== 'string' || !(s.durationMinutes > 0) || !Number.isFinite(s.durationMinutes)) throw new Error('Sessão inválida no backup.');
  }
  if (!Array.isArray(next.profile.weeklyGoalChecklist)) throw new Error('Objetivos inválidos.');
  return next;
}
