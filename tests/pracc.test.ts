import { it, expect } from 'vitest';
import { parsePraccText, parseIcsCalendar } from '../src/lib/praccParser';
import { exportIcs } from '../src/lib/calendar';
import { reconcilePraccCalendar } from '../src/lib/calendar';
it('não agenda mensagens sem data e hora explícitas', () => {
  expect(parsePraccText('Scrim confirmed vs Fixture Team')).toBeNull();
});
it('não inventa mapas e mantém ID determinístico', () => {
  const text = 'Scrim confirmed vs Fixture Team | 22/12/2026 21:00 | Bo2';
  expect(parsePraccText(text)!.maps).toEqual([]); expect(parsePraccText(text)!.id).toBe(parsePraccText(text)!.id);
});
it('praccs ICS preservam UID, duração e cancelamento', () => {
  const ics = exportIcs([{ id: 'fixture-pracc', title: 'Pracc vs Fixture Team', category: 'scrim', date: '2026-07-14', time: '21:00', durationMinutes: 120, cancelled: true, completed: false }]);
  const [pracc] = parseIcsCalendar(ics); expect(pracc.time).toBe('21:00'); expect(pracc.durationMinutes).toBe(120); expect(pracc.status).toBe('Cancelada'); expect(pracc.externalId).toBe('fixture-pracc@vphub');
});
it('cancelar/mover uma pracc no calendário atualiza também o registo usado pelo dashboard', () => {
  const pracc = { ...parsePraccText('Pracc confirmed vs Fixture | 22/12/2026 21:00 | Bo2')!, linkedSessionId: 'session' };
  const session = { id: 'session', title: 'Pracc', date: pracc.date, time: '21:00', durationMinutes: 120, category: 'scrim' as const, completed: false };
  const next = reconcilePraccCalendar([pracc], [session], [{ ...session, cancelled: true, time: '22:00' }]);
  expect(next[0].status).toBe('Cancelada'); expect(next[0].time).toBe('22:00');
});
