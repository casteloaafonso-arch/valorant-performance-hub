import { describe, it, expect } from 'vitest';
import { addDays, applyTrainingEvidence, conflicts, exportIcs, importIcs, lisbonInstant, lisbonParts, mergeEvents, repeatSession } from '../src/lib/calendar';
import type { TrainingSession, KovaaksRunRecord } from '../src/types';
const event: TrainingSession = { id: 'a', title: 'Pracc, treino; equipa', date: '2026-07-14', time: '21:00', durationMinutes: 120, category: 'scrim', completed: false, notes: 'Linha 1\nLinha 2' };
describe('Europe/Lisbon', () => {
  it('converte inverno e verão independentemente do fuso do sistema', () => {
    expect(lisbonInstant('2026-01-15', '21:00').toISOString()).toBe('2026-01-15T21:00:00.000Z');
    expect(lisbonInstant('2026-07-15', '21:00').toISOString()).toBe('2026-07-15T20:00:00.000Z');
  });
  it('rejeita hora inexistente na primavera e datas impossíveis', () => {
    expect(() => lisbonInstant('2026-03-29', '01:30')).toThrow();
    expect(() => lisbonInstant('2026-02-31', '21:00')).toThrow();
  });
  it('escolhe primeira ocorrência na ambiguidade de outono', () => expect(lisbonInstant('2026-10-25', '01:30').toISOString()).toBe('2026-10-25T00:30:00.000Z'));
  it('converte a data local junto à meia-noite de verão', () => expect(lisbonParts(new Date('2026-07-14T23:30Z')).date).toBe('2026-07-15'));
  it('adiciona dias através da mudança de ano', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
});
describe('calendário e ICS', () => {
  it('deteta conflitos e permite eventos adjacentes', () => {
    expect(conflicts([event], { ...event, id: 'b', time: '22:00' })).toHaveLength(1);
    expect(conflicts([event], { ...event, id: 'b', time: '23:00' })).toHaveLength(0);
    expect(conflicts([{ ...event, cancelled: true }], { ...event, id: 'b' })).toHaveLength(0);
  });
  it('deteta conflitos que passam da meia-noite', () => expect(conflicts([{ ...event, time: '23:30' }], { ...event, id: 'b', date: '2026-07-15', time: '00:30' })).toHaveLength(1));
  it('repete à mesma hora local através da mudança DST', () => {
    const repeated = repeatSession({ ...event, date: '2026-03-22' }, 'weekly', 3);
    expect(repeated.map(s => s.date)).toEqual(['2026-03-22', '2026-03-29', '2026-04-05']);
    expect(repeated[1].time).toBe('21:00'); expect(new Set(repeated.map(s => s.id)).size).toBe(3);
  });
  it('exporta e importa texto escapado com horas UTC', () => {
    const [parsed] = importIcs(exportIcs([event]));
    expect(parsed.title).toBe(event.title); expect(parsed.notes).toBe(event.notes); expect(parsed.time).toBe('21:00'); expect(parsed.durationMinutes).toBe(120);
  });
  it('atualiza por UID sem duplicar e reconhece cancelamentos', () => {
    const imported = importIcs(exportIcs([event]));
    const updated = importIcs(exportIcs([{ ...event, time: '20:00', cancelled: true }]));
    const result = mergeEvents(imported, updated); expect(result).toHaveLength(1); expect(result[0].cancelled).toBe(true); expect(result[0].time).toBe('20:00');
  });
  it('rejeita recorrências ICS e fusos não suportados sem importar parcialmente', () => {
    expect(() => importIcs(exportIcs([event]).replace('END:VEVENT', 'RRULE:FREQ=WEEKLY\r\nEND:VEVENT'))).toThrow('recorrências');
    expect(() => importIcs(exportIcs([event]).replace(/DTSTART:.*\r\n/, 'DTSTART;TZID=America/New_York:20260714T210000\r\n'))).toThrow('Fuso');
  });
  it('desdobra linhas longas UTF-8 sem perder o texto', () => {
    const title = 'Preparação '.repeat(30); expect(importIcs(exportIcs([{ ...event, title }]))[0].title).toBe(title);
  });
});
describe('evidência de treino', () => {
  const session: TrainingSession = { ...event, category: 'aim', durationMinutes: 2, time: '19:00' };
  const run: KovaaksRunRecord = { id: 'r', scenario: 'Test', score: 100, hits: 1, misses: 0, kills: 1, accuracyPct: 100, avgTtk: null, playedAt: '2026-07-14 19:00:10', source: 'csv', durationSeconds: 60 };
  it('não conclui sem duração ou duração insuficiente', () => {
    expect(applyTrainingEvidence([session], [{ ...run, durationSeconds: undefined }])[0].completed).toBe(false);
    expect(applyTrainingEvidence([session], [run])[0].completed).toBe(false);
  });
  it('conclui com evidência suficiente e não conta o mesmo run em dois eventos', () => {
    const result = applyTrainingEvidence([session, { ...session, id: 'b' }], [run, { ...run, id: 'r2', playedAt: '2026-07-14 19:01:10' }]);
    expect(result[0].completed).toBe(true); expect(result[0].actualMinutes).toBe(2); expect(result[1].completed).toBe(false);
  });
});
