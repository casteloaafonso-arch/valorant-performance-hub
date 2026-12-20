import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, CheckCircle2, Circle, Trash2, Clock, Calendar, Zap, Filter, BookOpen } from 'lucide-react';
import type { SessionCategory, TrainingSession } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn, formatDatePt, formatDuration, formatISODate } from '@/lib/utils';
import { toast } from 'sonner';

interface TrainingPageProps {
  sessions: TrainingSession[];
  onToggleSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onOpenNewSession: (date?: string, preset?: { title: string; category: SessionCategory; durationMinutes: number; notes: string }) => void;
}

const CAT_BADGE: Record<SessionCategory, { label: string; variant: 'default' | 'cyan' | 'amber' | 'neutral' | 'emerald' | 'gold' }> = {
  warmup: { label: 'Warmup', variant: 'default' },
  aim: { label: 'Aim / KovaaK’s', variant: 'cyan' },
  deathmatch: { label: 'Deathmatch', variant: 'amber' },
  vod: { label: 'VOD Review', variant: 'neutral' },
  movement: { label: 'Movimento', variant: 'emerald' },
  utility: { label: 'Utilidade', variant: 'gold' },
  scrim: { label: 'Scrim', variant: 'default' },
  ranked: { label: 'Ranked', variant: 'neutral' },
};

const DRILL_LIBRARY: { title: string; category: SessionCategory; durationMinutes: number; notes: string; level: string }[] = [
  {
    title: 'KovaaK’s — Precisão Estática (1w4ts / ww3t)',
    category: 'aim',
    durationMinutes: 30,
    level: 'Mecânica',
    notes: '10 min Pokeball + 10 min 1w4ts + 10 min micro-adjustments. Alvo: ≥93% accuracy.',
  },
  {
    title: 'Deathmatch — Regra de Ouro (Sem Crouch)',
    category: 'deathmatch',
    durationMinutes: 25,
    level: 'Duelos',
    notes: '2 DMs: 1º apenas Sheriff/Guardian, 2º Vandal. Desbindar crouch se necessário.',
  },
  {
    title: 'Counter-Strafing & Jett Entry Lineups',
    category: 'movement',
    durationMinutes: 30,
    level: 'Agente',
    notes: 'Mapa personalizado: praticar entry smoke+dash e limpeza de ângulos em A/B.',
  },
  {
    title: 'VOD Self-Review — Primeiras 5 Mortes',
    category: 'vod',
    durationMinutes: 35,
    level: 'Game Sense',
    notes: 'Analisar apenas derrotas: identificar se a morte foi por positioning, peek ou utilidade.',
  },
  {
    title: 'Rotina de Lineups & Pós-Plant',
    category: 'utility',
    durationMinutes: 25,
    level: 'Tática',
    notes: 'Rever 4 setups defensivos e 2 executes no mapa mais fraco da semana.',
  },
];

export function TrainingPage({ sessions, onToggleSession, onDeleteSession, onOpenNewSession }: TrainingPageProps) {
  const [catFilter, setCatFilter] = useState<'all' | SessionCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const todayIso = formatISODate(new Date());

  const filtered = useMemo(() => {
    return sessions
      .filter((s) => (catFilter === 'all' ? true : s.category === catFilter))
      .filter((s) =>
        statusFilter === 'all' ? true : statusFilter === 'completed' ? s.completed : !s.completed
      )
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  }, [sessions, catFilter, statusFilter]);

  const upcomingCount = sessions.filter((s) => !s.completed && s.date >= todayIso).length;
  const totalCompletedMin = sessions.filter((s) => s.completed).reduce((a, s) => a + s.durationMinutes, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Top summary & action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-white/8 bg-[#12151E] p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">Volume Total Concluído</span>
            <span className="font-display text-2xl font-extrabold text-white tabular-nums">{formatDuration(totalCompletedMin)}</span>
          </div>
          <div className="h-8 w-px bg-white/10 hidden sm:block" />
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">Agendadas / Pendentes</span>
            <span className="font-display text-2xl font-extrabold text-[#FF6B77] tabular-nums">{upcomingCount} sessões</span>
          </div>
        </div>
        <Button onClick={() => onOpenNewSession(todayIso)}>
          <Plus className="h-4 w-4" /> Nova Sessão
        </Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Session list */}
        <Card className="xl:col-span-8">
          <CardHeader className="flex-col sm:flex-row sm:items-center justify-between space-y-3 sm:space-y-0 gap-2">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#FF4655]" /> Histórico & Plano de Treinos
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5 text-xs">
                {(['all', 'pending', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={cn(
                      'px-2.5 py-1 rounded-md transition-colors cursor-pointer',
                      statusFilter === st ? 'bg-[#FF4655] text-white' : 'text-zinc-400 hover:text-white'
                    )}
                  >
                    {st === 'all' ? 'Todas' : st === 'pending' ? 'Pendentes' : 'Feitas'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <Filter className="h-3.5 w-3.5 text-zinc-500" />
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value as 'all' | SessionCategory)}
                  className="rounded-lg border border-white/10 bg-[#0D0F14] px-2.5 py-1 text-xs text-zinc-200 cursor-pointer"
                >
                  <option value="all">Todas categorias</option>
                  {Object.entries(CAT_BADGE).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[600px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-500">
                Nenhuma sessão encontrada com este filtro.
              </div>
            ) : (
              filtered.map((s) => {
                const badge = CAT_BADGE[s.category];
                return (
                  <div
                    key={s.id}
                    className={cn(
                      'group flex items-start sm:items-center gap-3 rounded-xl border p-3.5 transition-all',
                      s.completed
                        ? 'border-emerald-500/18 bg-emerald-500/[0.04]'
                        : 'border-white/8 bg-white/[0.025] hover:border-white/18'
                    )}
                  >
                    <button
                      onClick={() => onToggleSession(s.id)}
                      className="mt-0.5 sm:mt-0 shrink-0 cursor-pointer"
                      aria-label="Alternar conclusão"
                    >
                      {s.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-zinc-500 hover:text-[#FF4655] transition-colors" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn('text-sm font-semibold', s.completed ? 'text-zinc-400 line-through' : 'text-white')}>
                          {s.title}
                        </span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        {s.block && <span className="text-[10px] text-zinc-500">· {s.block}</span>}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {formatDatePt(s.date)} {s.date === todayIso && '(Hoje)'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {s.time} · {s.durationMinutes} min
                        </span>
                      </div>
                      {s.notes && <p className="mt-1 text-xs text-zinc-400">{s.notes}</p>}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-zinc-500 hover:text-rose-400 opacity-70 group-hover:opacity-100"
                      onClick={() => {
                        onDeleteSession(s.id);
                        toast.info('Sessão removida.');
                      }}
                      title="Remover sessão"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Curated Pro Drills Library */}
        <Card className="xl:col-span-4">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">Biblioteca Pro</span>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-amber-400" /> Drills Recomendados
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-zinc-400">
              Clica em qualquer drill para o agendar imediatamente no teu dia de treino.
            </p>
            {DRILL_LIBRARY.map((d) => (
              <div key={d.title} className="rounded-xl border border-white/8 bg-black/30 p-3.5 space-y-2 hover:border-[#FF4655]/35 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral">{d.level}</Badge>
                  <span className="font-mono text-xs text-zinc-300 tabular-nums">{d.durationMinutes} min</span>
                </div>
                <div className="text-sm font-semibold text-white">{d.title}</div>
                <p className="text-xs text-zinc-400 leading-relaxed">{d.notes}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full h-8 text-xs"
                  onClick={() => onOpenNewSession(todayIso, d)}
                >
                  <Zap className="h-3.5 w-3.5 text-[#FF4655]" /> Agendar este drill
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}
