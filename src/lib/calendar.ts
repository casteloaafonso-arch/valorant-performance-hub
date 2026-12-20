import type { TrainingSession, KovaaksRunRecord, PraccRecord } from '@/types';

export const ZONE = 'Europe/Lisbon';
export function lisbonParts(date: Date) {
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, seconds: p.second };
}
// Round-trip validation rejects nonexistent spring times. Ambiguous autumn times use the first occurrence.
export function lisbonInstant(date: string, time: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) throw new Error('Data ou hora inválida.');
  const wall = Date.parse(`${date}T${time}:00Z`);
  for (const offset of [60, 0]) {
    const candidate = new Date(wall - offset * 60000);
    const p = lisbonParts(candidate);
    if (p.date === date && p.time === time) return candidate;
  }
  throw new Error('Hora inexistente em Lisboa (mudança de horário de verão) ou data inválida.');
}
export function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}
export function conflicts(sessions: TrainingSession[], target: TrainingSession): TrainingSession[] {
  const start = lisbonInstant(target.date, target.time).getTime();
  return sessions.filter(s => {
    if (s.id === target.id || s.cancelled) return false;
    const other = lisbonInstant(s.date, s.time).getTime();
    return start < other + s.durationMinutes * 60000 && other < start + target.durationMinutes * 60000;
  });
}
export function repeatSession(session: TrainingSession, frequency: 'none' | 'daily' | 'weekly', count: number) {
  return Array.from({ length: frequency === 'none' ? 1 : Math.max(1, Math.min(104, count)) }, (_, i) => ({
    ...session, id: i ? `${session.id}_${i}` : session.id,
    date: addDays(session.date, i * (frequency === 'weekly' ? 7 : 1)),
    seriesId: frequency !== 'none' ? session.id : undefined,
  }));
}
function unescapeIcs(value: string) { return value.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1'); }
function escapeIcs(value: string) { return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, '\\$&'); }
function icsDate(key: string, value: string) {
  if (/VALUE=DATE(?:;|$)/.test(key) || /^\d{8}$/.test(value)) throw new Error('Eventos de dia inteiro não suportados nesta versão.');
  const m = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) throw new Error('Data ICS inválida.');
  const date = `${m[1]}-${m[2]}-${m[3]}`, time = `${m[4]}:${m[5]}`;
  if (m[7]) return new Date(`${date}T${time}:${m[6] || '00'}Z`);
  const tz = key.match(/TZID=([^;:]+)/)?.[1];
  if (tz && tz !== ZONE) throw new Error(`Fuso ICS não suportado: ${tz}. Exporta em UTC ou Europe/Lisbon.`);
  return lisbonInstant(date, time);
}
export function importIcs(text: string): TrainingSession[] {
  if (text.length > 5_000_000 || !text.includes('BEGIN:VCALENDAR')) throw new Error('Ficheiro ICS inválido ou demasiado grande.');
  const blocks = text.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1);
  const result: TrainingSession[] = [];
  for (const block of blocks) {
    const fields = block.split('END:VEVENT')[0].split(/\r?\n/).filter(Boolean).map(line => {
      const i = line.indexOf(':'); return [line.slice(0, i), line.slice(i + 1)] as const;
    });
    const get = (name: string) => fields.find(([k]) => k.split(';')[0] === name);
    if (get('RRULE') || get('RDATE') || get('RECURRENCE-ID')) throw new Error('Expande as recorrências na origem antes de importar ICS. A importação não foi aplicada.');
    const uid = get('UID')?.[1], start = get('DTSTART'), end = get('DTEND');
    if (!uid || !start || !end || !get('SUMMARY')) throw new Error('Cada evento requer UID, SUMMARY, DTSTART e DTEND.');
    const instant = icsDate(...start), finish = icsDate(...end);
    const duration = (finish.getTime() - instant.getTime()) / 60000;
    if (!Number.isFinite(duration) || duration <= 0 || duration > 10080) throw new Error('Duração ICS inválida.');
    const local = lisbonParts(instant), title = unescapeIcs(get('SUMMARY')![1]);
    result.push({ id: `ics_${encodeURIComponent(uid)}`, externalId: uid, source: 'ics', title,
      date: local.date, time: local.time, durationMinutes: duration, completed: false,
      category: /pracc|scrim/i.test(title) ? 'scrim' : /kovaak/i.test(title) ? 'aim' : 'warmup',
      kind: /torneio|tournament/i.test(title) ? 'tournament' : undefined,
      cancelled: get('STATUS')?.[1] === 'CANCELLED', notes: unescapeIcs(get('DESCRIPTION')?.[1] || '') });
  }
  if (result.length > 2000) throw new Error('Máximo de 2000 eventos por importação.');
  return result;
}
export function mergeEvents(existing: TrainingSession[], incoming: TrainingSession[]) {
  const events = new Map(existing.map(s => [s.externalId ? `external:${s.externalId}` : s.id, s]));
  for (const event of incoming) {
    const key = event.externalId ? `external:${event.externalId}` : event.id;
    const previous = events.get(key);
    events.set(key, { ...previous, ...event, id: previous?.id || event.id, completed: previous?.completed || false, actualMinutes: previous?.actualMinutes });
  }
  return [...events.values()];
}
export function reconcilePraccCalendar(praccs: PraccRecord[], previous: TrainingSession[], next: TrainingSession[]): PraccRecord[] {
  return praccs.map(pracc => {
    const event = next.find(s => s.id === pracc.linkedSessionId || !!pracc.externalId && s.externalId === pracc.externalId);
    if (!event) return previous.some(s => s.id === pracc.linkedSessionId) ? { ...pracc, status: 'Cancelada' } : pracc;
    return { ...pracc, date: event.date, time: event.time, durationMinutes: event.durationMinutes,
      status: event.cancelled ? 'Cancelada' : event.completed ? 'Concluída' : pracc.status,
      teamGoal: event.notes ?? pracc.teamGoal };
  });
}
export function exportIcs(sessions: TrainingSession[]) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VPHub//PT', 'CALSCALE:GREGORIAN'];
  for (const s of sessions) {
    const start = lisbonInstant(s.date, s.time);
    lines.push('BEGIN:VEVENT', `UID:${escapeIcs(s.externalId || `${s.id}@vphub`)}`, `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(+start + s.durationMinutes * 60000))}`,
      `SUMMARY:${escapeIcs(s.title)}`, `DESCRIPTION:${escapeIcs(s.notes || '')}`, `STATUS:${s.cancelled ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].map(line => {
    // UTF-8 aware folding (RFC 5545).
    let output = '', size = 0;
    for (const char of line) { const bytes = new TextEncoder().encode(char).length; if (size + bytes > 73) { output += '\r\n '; size = 1; } output += char; size += bytes; }
    return output;
  }).join('\r\n');
}
export function applyTrainingEvidence(sessions: TrainingSession[], runs: KovaaksRunRecord[]) {
  // Assign each run once, only inside a planned aim session; missing durations cannot complete training.
  const totals = new Map<string, number>();
  for (const run of runs) {
    if (!run.durationSeconds || run.durationSeconds <= 0) continue;
    let instant: number;
    try { instant = /Z$|[+-]\d\d:\d\d$/.test(run.playedAt) ? Date.parse(run.playedAt) : +lisbonInstant(run.playedAt.slice(0, 10), run.playedAt.slice(11, 16)); } catch { continue; }
    const session = sessions.filter(s => s.category === 'aim' && !s.cancelled).find(s => {
      const start = +lisbonInstant(s.date, s.time);
      return instant >= start && instant < start + s.durationMinutes * 60000;
    });
    if (session) totals.set(session.id, (totals.get(session.id) || 0) + run.durationSeconds / 60);
  }
  return sessions.map(s => totals.has(s.id) ? { ...s, actualMinutes: totals.get(s.id), completed: s.completed || totals.get(s.id)! >= s.durationMinutes } : s);
}
