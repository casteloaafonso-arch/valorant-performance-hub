import { it, expect } from 'vitest';
import { restoreBackup } from '../src/lib/backup';
import { createInitialState } from '../src/data/seed';
it('importa backups antigos com defaults e preserva autenticação atual', () => {
  const state = createInitialState(); state.auth = { userId: 'fixture-user', email: '', displayName: '', provider: 'supabase', accessToken: 'fixture-token' };
  const next = restoreBackup({ profile: { riotId: 'Fixture#EU' }, warmups: state.warmups, integrations: { henrikApiKey: 'fixture-private-key' } }, state);
  expect(next.profile.riotId).toBe('Fixture#EU'); expect(next.profile.weeklyGoalChecklist).toEqual(state.profile.weeklyGoalChecklist); expect(next.auth).toBe(state.auth); expect(next.integrations.henrikApiKey).toBe('');
});
it('rejeita sessões inválidas antes de substituir dados locais', () => {
  const state = createInitialState(); expect(() => restoreBackup({ ...state, sessions: [{ id: 'a', title: 'Bad', date: '2026-02-31', time: '21:00', durationMinutes: 30 }] }, state)).toThrow();
});
