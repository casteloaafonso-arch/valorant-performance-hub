import { importIcs, lisbonInstant } from './calendar';
import type { PraccRecord } from '@/types';
import { addDays, formatISODate, generateId, VALORANT_MAPS } from '@/lib/utils';

function extractMaps(text: string): string[] {
  const low = text.toLowerCase();
  const found: string[] = [];
  for (const map of VALORANT_MAPS) {
    if (new RegExp(`\\b${map.toLowerCase()}\\b`, 'i').test(low)) {
      found.push(map);
    }
  }
  if (/summit/i.test(low)) found.push('Summit');
  return found;
}

function extractFormat(text: string, mapCount: number): 'Bo1' | 'Bo2' | 'Bo3' {
  const m = text.match(/\bbo\s*([123])\b/i);
  if (m) return `Bo${m[1]}` as 'Bo1' | 'Bo2' | 'Bo3';
  if (/1\s*map|single/i.test(text)) return 'Bo1';
  if (/3\s*maps?/i.test(text) || mapCount >= 3) return 'Bo3';
  return 'Bo2';
}

function extractDate(text: string): string {
  const now = new Date();
  if (/\b(amanh[aã]|tomorrow)\b/i.test(text)) return formatISODate(addDays(now, 1));
  if (/\b(hoje|today)\b/i.test(text)) return formatISODate(now);

  // YYYY-MM-DD
  let m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  // DD/MM
  m = text.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (m) {
    return `${now.getFullYear()}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return '';
}

function extractTime(text: string): string {
  const m = text.match(/\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/i);
  if (m) return `${m[1].padStart(2, '0')}:${m[2]}`;
  return '';
}

function extractOpponent(text: string): string {
  const stop = '(?=\\s*(?:\\||—|-|\\n|,|@)|\\s+(?:em|on|at|maps?:|bo[123])\\b|\\s+\\d{1,2}[/:]|$)';
  const patterns = [
    new RegExp(`\\bvs\\.?\\s+([A-Za-z0-9_.\\- ]{2,32}?)${stop}`, 'i'),
    new RegExp(`\\bagainst\\s+([A-Za-z0-9_.\\- ]{2,32}?)${stop}`, 'i'),
    new RegExp(`\\bcontra\\s+([A-Za-z0-9_.\\- ]{2,32}?)${stop}`, 'i'),
    /\bopponent:\s*([^\n|,]+)/i,
    /\bequipa:\s*([^\n|,]+)/i,
  ];
  for (const pat of patterns) {
    const m = text.match(pat);
    if (m && m[1]?.trim()) return m[1].trim();
  }
  const firstLine = text.split('\n').map((l) => l.trim()).find(Boolean) || 'Adversário PRACC';
  return firstLine.replace(/^(scrim|pracc|match)\s*(confirmed|booked|confirmada)?\s*[-:|]?\s*/i, '').slice(0, 32) || 'Adversário PRACC';
}

function extractServer(text: string): string | undefined {
  const servers: string[] = [];
  for (const s of ['Madrid', 'Frankfurt', 'Paris', 'London', 'Stockholm', 'Warsaw']) {
    if (new RegExp(`\\b${s}\\b`, 'i').test(text)) servers.push(s);
  }
  return servers.length ? servers.join(' / ') : undefined;
}

/**
 * Parses a pasted PRACC.com / Discord / Email confirmation message into a PraccRecord.
 */
export function parsePraccText(raw: string, defaultAgent = 'Fade'): PraccRecord | null {
  const text = raw.trim();
  if (!text) return null;

  const opponent = extractOpponent(text);
  const date = extractDate(text);
  const time = extractTime(text);
  if (!date || !time) return null;
  try { lisbonInstant(date, time); } catch { return null; }
  const mapsList = extractMaps(text);
  const format = extractFormat(text, mapsList.length);
  const targetLen = format === 'Bo1' ? 1 : format === 'Bo2' ? 2 : 3;
  const chosenMaps = mapsList.slice(0, targetLen);

  const server = extractServer(text);

  return {
    id: `pr_txt_${encodeURIComponent(opponent.toLowerCase())}_${date}_${time}`,
    opponent,
    date,
    time,
    format,
    status: /cancel/i.test(text) ? 'Cancelada' : /confirm|booked|accepted/i.test(text) ? 'Confirmada' : 'Agendada',
    server,
    teamGoal: 'Importado automaticamente — rever objetivo tático antes da pracc.',
    postNotes: undefined,
    maps: chosenMaps.map((mp) => ({
      map: mp,
      agent: defaultAgent,
      score: '-',
      result: 'Pendente',
    })),
  };
}

/** Uses the same validated ICS parser as the central calendar. */
export function parseIcsCalendar(content: string, defaultAgent = 'Fade'): PraccRecord[] {
  return importIcs(content).map(event => ({
    id: 'pr_ics_' + encodeURIComponent(event.externalId!), externalId: event.externalId,
    opponent: extractOpponent(event.title), date: event.date, time: event.time, durationMinutes: event.durationMinutes,
    format: extractFormat(event.title + ' ' + (event.notes || ''), extractMaps(event.title).length),
    status: event.cancelled ? 'Cancelada' : 'Confirmada', teamGoal: event.notes || '',
    maps: extractMaps(event.title + ' ' + (event.notes || '')).map(map => ({ map, agent: defaultAgent, score: '-', result: 'Pendente' })),
  }));
}
