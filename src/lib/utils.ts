import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatISODate(date: Date): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function addDays(base: Date, delta: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + delta);
  return next;
}

export function startOfWeekMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const r = mins % 60;
  return r === 0 ? `${h}h` : `${h}h ${r}m`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatDatePt(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}

export function formatWeekdayShort(date: Date): string {
  return date.toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '');
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function calculateStreak(sessions: { date: string; completed: boolean }[]): number {
  const completedDates = new Set(sessions.filter((s) => s.completed).map((s) => s.date));
  const today = new Date();
  let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!completedDates.has(formatISODate(cursor))) {
    cursor = addDays(cursor, -1);
  }
  let streak = 0;
  while (completedDates.has(formatISODate(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export const VALORANT_RANKS = [
  'Ferro 1', 'Ferro 2', 'Ferro 3',
  'Bronze 1', 'Bronze 2', 'Bronze 3',
  'Prata 1', 'Prata 2', 'Prata 3',
  'Ouro 1', 'Ouro 2', 'Ouro 3',
  'Platina 1', 'Platina 2', 'Platina 3',
  'Diamante 1', 'Diamante 2', 'Diamante 3',
  'Ascendente 1', 'Ascendente 2', 'Ascendente 3',
  'Imortal 1', 'Imortal 2', 'Imortal 3',
  'Radiant',
];

export const VALORANT_AGENTS = [
  { name: 'Jett', role: 'Duelista' as const, color: '#38BDF8' },
  { name: 'Raze', role: 'Duelista' as const, color: '#F97316' },
  { name: 'Reyna', role: 'Duelista' as const, color: '#A855F7' },
  { name: 'Neon', role: 'Duelista' as const, color: '#22D3EE' },
  { name: 'Iso', role: 'Duelista' as const, color: '#818CF8' },
  { name: 'Yoru', role: 'Duelista' as const, color: '#3B82F6' },
  { name: 'Sova', role: 'Iniciador' as const, color: '#60A5FA' },
  { name: 'Fade', role: 'Iniciador' as const, color: '#94A3B8' },
  { name: 'Breach', role: 'Iniciador' as const, color: '#EA580C' },
  { name: 'Skye', role: 'Iniciador' as const, color: '#4ADE80' },
  { name: 'Gekko', role: 'Iniciador' as const, color: '#A3E635' },
  { name: 'KAY/O', role: 'Iniciador' as const, color: '#64748B' },
  { name: 'Omen', role: 'Controlador' as const, color: '#6366F1' },
  { name: 'Viper', role: 'Controlador' as const, color: '#22C55E' },
  { name: 'Brimstone', role: 'Controlador' as const, color: '#D97706' },
  { name: 'Astra', role: 'Controlador' as const, color: '#C084FC' },
  { name: 'Clove', role: 'Controlador' as const, color: '#F472B6' },
  { name: 'Killjoy', role: 'Sentinela' as const, color: '#FACC15' },
  { name: 'Cypher', role: 'Sentinela' as const, color: '#E2E8F0' },
  { name: 'Sage', role: 'Sentinela' as const, color: '#2DD4BF' },
  { name: 'Vyse', role: 'Sentinela' as const, color: '#FB7185' },
];

export const VALORANT_MAPS = [
  'Ascent', 'Bind', 'Haven', 'Split', 'Icebox', 'Lotus', 'Sunset', 'Abyss', 'Pearl', 'Breeze', 'Fracture',
];
