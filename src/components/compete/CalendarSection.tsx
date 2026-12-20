import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, CheckCircle2, Circle } from 'lucide-react';
import type { TrainingSession } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn, formatDatePt, formatISODate } from '@/lib/utils';

interface CalendarSectionProps {
  sessions: TrainingSession[];
  onToggleSession: (id: string) => void;
  onQuickAddSession: (date: string) => void;
}

export function CalendarSection({ sessions, onToggleSession, onQuickAddSession }: CalendarSectionProps) {
  const today = useMemo(() => new Date(), []);
  const todayIso = formatISODate(today);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(todayIso);

  const calendarMeta = useMemo(() => {
    const viewDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const label = viewDate.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });
    const firstWeekday = (viewDate.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string | null; dayNum: number | null; mins: number; pending: number; hasPracc: boolean }[] = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ iso: null, dayNum: null, mins: 0, pending: 0, hasPracc: false });
    }
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const iso = formatISODate(new Date(year, month, dayNum));
      const daySessions = sessions.filter((s) => s.date === iso);
      cells.push({
        iso,
        dayNum,
        mins: daySessions.filter((s) => s.completed).reduce((a, s) => a + s.durationMinutes, 0),
        pending: daySessions.filter((s) => !s.completed).length,
        hasPracc: daySessions.some((s) => s.category === 'scrim'),
      });
    }
    return { label, cells };
  }, [today, monthOffset, sessions]);

  const selectedDaySessions = useMemo(
    () => sessions.filter((s) => s.date === selectedDay).sort((a, b) => a.time.localeCompare(b.time)),
    [sessions, selectedDay]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      <Card className="xl:col-span-7">
        <CardHeader className="flex-row items-center justify-between space-y-0 gap-2">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-[#FF4655]" />
            <CardTitle className="capitalize">{calendarMeta.label}</CardTitle>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMonthOffset((o) => o - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                setMonthOffset(0);
                setSelectedDay(todayIso);
              }}
            >
              Hoje
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMonthOffset((o) => o + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarMeta.cells.map((cell, i) => {
              if (!cell.iso) return <div key={`e_${i}`} className="h-12 rounded-lg" />;
              const isSelected = cell.iso === selectedDay;
              const isToday = cell.iso === todayIso;
              const intensity =
                cell.mins >= 90
                  ? 'bg-[#FF4655]/40 border-[#FF4655]/55 text-white'
                  : cell.mins >= 45
                    ? 'bg-[#FF4655]/22 border-[#FF4655]/30 text-zinc-100'
                    : cell.mins > 0
                      ? 'bg-[#FF4655]/10 border-[#FF4655]/18 text-zinc-200'
                      : 'bg-white/[0.02] border-white/[0.05] text-zinc-400 hover:bg-white/[0.05]';
              return (
                <button
                  key={cell.iso}
                  onClick={() => setSelectedDay(cell.iso!)}
                  className={cn(
                    'relative flex h-12 flex-col items-center justify-center rounded-lg border text-xs font-medium transition-all cursor-pointer tabular-nums',
                    intensity,
                    isSelected && 'ring-2 ring-white/80 ring-offset-1 ring-offset-[#12151E]',
                    isToday && !isSelected && 'ring-1 ring-[#FF4655]'
                  )}
                >
                  <span>{cell.dayNum}</span>
                  {cell.mins > 0 ? (
                    <span className="text-[9px] font-mono opacity-85">{cell.mins}m</span>
                  ) : cell.hasPracc ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF4655] mt-0.5" />
                  ) : cell.pending > 0 ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 mt-0.5" />
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FF4655]" /> Pracc agendada
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" /> Treino pendente
            </span>
            <span>Intensidade vermelha = minutos concluídos</span>
          </div>
        </CardContent>
      </Card>

      <Card className="xl:col-span-5">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Dia selecionado</span>
            <CardTitle className="mt-0.5">
              {formatDatePt(selectedDay)} {selectedDay === todayIso && <span className="text-[#FF4655]">· Hoje</span>}
            </CardTitle>
          </div>
          <Button size="sm" onClick={() => onQuickAddSession(selectedDay)}>
            <Plus className="h-3.5 w-3.5" /> Agendar
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {selectedDaySessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">
              Sem treinos ou praccs neste dia.
            </div>
          ) : (
            selectedDaySessions.map((s) => (
              <button
                key={s.id}
                onClick={() => onToggleSession(s.id)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer',
                  s.completed
                    ? 'border-emerald-500/20 bg-emerald-500/[0.05]'
                    : 'border-white/7 bg-white/[0.02] hover:border-white/15'
                )}
              >
                {s.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-4 w-4 text-zinc-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className={cn('text-sm font-medium', s.completed ? 'text-zinc-400 line-through' : 'text-zinc-100')}>
                    {s.title}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                    {s.time} · {s.durationMinutes} min {s.category === 'scrim' ? '· Pracc' : ''}
                  </div>
                  {s.notes && <p className="mt-1 text-xs text-zinc-400">{s.notes}</p>}
                </div>
              </button>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
