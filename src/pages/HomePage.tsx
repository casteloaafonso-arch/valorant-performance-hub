import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Play,
  ArrowRight,
  CheckCircle2,
  Circle,
  Plus,
  ExternalLink,
  Swords,
  Crosshair,
  Flame,
  Clock,
} from 'lucide-react';
import type {
  LiveValorantStats,
  PlayerProfile,
  PraccRecord,
  RankedSessionState,
  SkillSnapshot,
  TrainingSession,
} from '@/types';
import {
  AGENT_STATS_V26,
  DAILY_ROUTINE_SCHEDULE,
  FADE_SIMULATION,
  FEARLESS_SNAPSHOT_META,
  V26_A6_STATS,
} from '@/data/personalProfile';
import { getTrackerGgUrl } from '@/lib/integrations';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Progress } from '@/components/ui/controls';
import { CollapsiblePanel } from '@/components/ui/layout';
import { cn, formatDatePt, formatDuration, formatISODate, startOfWeekMonday, addDays } from '@/lib/utils';

interface HomePageProps {
  profile: PlayerProfile;
  sessions: TrainingSession[];
  praccs: PraccRecord[];
  rankedSession: RankedSessionState;
  snapshots: SkillSnapshot[];
  liveValorant: LiveValorantStats | null;
  streak: number;
  onStartWarmup: () => void;
  onOpenActivity: (type: 'session' | 'pracc' | 'ranked' | 'playlists') => void;
  onToggleSession: (id: string) => void;
  onToggleGoalItem: (id: string) => void;
  onAddGoalItem: (label: string) => void;
}

export function HomePage({
  profile,
  sessions,
  praccs,
  rankedSession,
  snapshots,
  liveValorant,
  streak,
  onStartWarmup,
  onOpenActivity,
  onToggleSession,
  onToggleGoalItem,
  onAddGoalItem,
}: HomePageProps) {
  const [newGoal, setNewGoal] = useState('');
  const today = useMemo(() => new Date(), []);
  const todayIso = formatISODate(today);
  const weekStart = useMemo(() => startOfWeekMonday(today), [today]);

  const weekSet = useMemo(
    () => new Set(Array.from({ length: 7 }, (_, i) => formatISODate(addDays(weekStart, i)))),
    [weekStart]
  );
  const todayMinutes = useMemo(
    () => sessions.filter((s) => s.date === todayIso && s.completed).reduce((a, s) => a + s.durationMinutes, 0),
    [sessions, todayIso]
  );
  const weekMinutes = useMemo(
    () => sessions.filter((s) => weekSet.has(s.date) && s.completed).reduce((a, s) => a + s.durationMinutes, 0),
    [sessions, weekSet]
  );

  const nextPracc = useMemo(
    () =>
      praccs
        .filter((p) => (p.status === 'Agendada' || p.status === 'Confirmada') && p.date >= todayIso)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0] || null,
    [praccs, todayIso]
  );

  const nextSession = useMemo(
    () =>
      sessions
        .filter((s) => !s.completed && s.date >= todayIso)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0] || null,
    [sessions, todayIso]
  );

  const rankPct = Math.min(100, Math.round((profile.currentRr / Math.max(1, profile.targetRr)) * 100));
  const latestSnap = snapshots[snapshots.length - 1];
  const goalDone = profile.weeklyGoalChecklist.filter((g) => g.done).length;
  const goalPct = profile.weeklyGoalChecklist.length
    ? Math.round((goalDone / profile.weeklyGoalChecklist.length) * 100)
    : 0;

  const displayKd = liveValorant ? liveValorant.kdRatio.toFixed(2) : (latestSnap?.kdRatio ?? V26_A6_STATS.kd).toFixed(2);
  const displayHs = liveValorant ? liveValorant.hsPct : (latestSnap?.hsPct ?? V26_A6_STATS.hsPct);
  const displayWr = liveValorant ? liveValorant.winRatePct : (latestSnap?.winRate ?? V26_A6_STATS.winRatePct);
  const displayAcs = liveValorant ? liveValorant.avgAcs : V26_A6_STATS.acs;

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoal.trim()) return;
    onAddGoalItem(newGoal.trim());
    setNewGoal('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      {/* Hero — Single Primary Action */}
      <section className="relative overflow-hidden rounded-2xl border border-white/8 bg-[#101218] p-6 sm:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full opacity-[0.14] blur-3xl"
          style={{ background: 'radial-gradient(circle, #FF4655 0%, transparent 70%)' }}
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-zinc-300">{profile.riotId}</span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-400">{profile.mainAgent} ({profile.role})</span>
              <span className="text-zinc-600">·</span>
              <span className="font-mono text-zinc-400">{Math.round(profile.dpi * profile.sensitivity)} eDPI</span>
              <a
                href={getTrackerGgUrl(profile.riotId)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors"
              >
                Tracker.gg <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-wide text-white leading-none">
                {profile.currentRank}
              </h2>
              <span className="font-mono text-xl font-bold text-[#FF4655] tabular-nums">
                {profile.currentRr} RR
              </span>
              <Badge variant={liveValorant ? 'emerald' : 'neutral'}>
                {liveValorant ? 'Live Sync' : 'V26: A6'}
              </Badge>
            </div>

            <div className="max-w-sm space-y-1.5">
              <Progress value={rankPct} className="h-1.5" />
              <div className="flex items-center justify-between text-[11px] text-zinc-500 tabular-nums">
                <span>Peak: {FEARLESS_SNAPSHOT_META.peakRank} ({FEARLESS_SNAPSHOT_META.peakRr} RR)</span>
                <span>Faltam {Math.max(0, profile.targetRr - profile.currentRr)} RR para {profile.targetRank}</span>
              </div>
            </div>
          </div>

          {/* ONE clear primary action on screen */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <Button size="lg" className="h-12 px-7 text-sm rounded-xl" onClick={onStartWarmup}>
              <Play className="h-4 w-4 fill-current" /> Iniciar Treino
            </Button>
            <div className="flex items-center justify-center gap-4 text-[11px] text-zinc-500 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {formatDuration(todayMinutes)} hoje · {formatDuration(weekMinutes)} sem.
              </span>
              <span className="inline-flex items-center gap-1 text-amber-300/90">
                <Flame className="h-3.5 w-3.5" /> {streak}d
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Clean Core Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'K/D Ratio', value: displayKd, hint: liveValorant ? 'Últimas 10 partidas' : 'Tracker V26: A6' },
          { label: 'Headshot %', value: `${displayHs}%`, hint: 'Precisão de primeiro tiro' },
          { label: 'Win Rate', value: `${displayWr}%`, hint: liveValorant ? 'Competitivo recente' : `${V26_A6_STATS.wins}V – ${V26_A6_STATS.losses}D*` },
          { label: 'ACS Médio', value: String(displayAcs), hint: `KAST ${V26_A6_STATS.kastPct}% · ADR ${V26_A6_STATS.adr}` },
        ].map((kpi) => (
          <Card key={kpi.label} className="p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{kpi.label}</p>
            <p className="mt-2 font-display text-4xl font-extrabold text-white tabular-nums leading-none">
              {kpi.value}
            </p>
            <p className="mt-2 text-[11px] text-zinc-500">{kpi.hint}</p>
          </Card>
        ))}
      </section>

      {/* Next Activity + Weekly Goals (2 spacious columns) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF4655]">A seguir</span>
            <CardTitle>Próxima Atividade</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {nextSession ? (
              <div className="rounded-xl border border-white/7 bg-black/25 p-4 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 uppercase tracking-wider font-semibold text-zinc-300">
                    <Crosshair className="h-3.5 w-3.5 text-[#FF4655]" />
                    {formatDatePt(nextSession.date)} · {nextSession.time}
                  </span>
                  <span className="font-mono tabular-nums">{nextSession.durationMinutes} min</span>
                </div>
                <div className="font-display text-2xl font-bold text-white leading-tight">{nextSession.title}</div>
                {nextSession.notes && <p className="text-xs text-zinc-400">{nextSession.notes}</p>}
                <button
                  onClick={() => onToggleSession(nextSession.id)}
                  className="pt-1 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Marcar como concluída
                </button>
              </div>
            ) : (
              <p className="text-sm text-zinc-500">Nenhuma sessão pendente hoje.</p>
            )}

            <button
              onClick={() => onOpenActivity('pracc')}
              className="w-full flex items-center justify-between rounded-xl border border-white/7 bg-white/[0.02] px-4 py-3 text-left hover:border-[#FF4655]/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Swords className="h-4 w-4 text-[#FF4655] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {nextPracc ? `Pracc vs ${nextPracc.opponent}` : 'Agendar próxima pracc'}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    {nextPracc
                      ? `${formatDatePt(nextPracc.date)} · ${nextPracc.time} · ${nextPracc.format}`
                      : rankedSession.wins + rankedSession.losses > 0
                        ? `Ranked: ${rankedSession.wins}V–${rankedSession.losses}D`
                        : 'Krypto Gaming · 21:00–23:00'}
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-zinc-500 shrink-0" />
            </button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-start justify-between space-y-0 gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Objetivos da semana</span>
              <CardTitle className="mt-0.5 text-lg leading-snug">{profile.weeklyGoalTitle}</CardTitle>
            </div>
            <span className="font-mono text-sm font-bold text-[#FF4655] tabular-nums shrink-0">{goalPct}%</span>
          </CardHeader>
          <CardContent className="space-y-3">
            <Progress value={goalPct} className="h-1" />
            <div className="space-y-1.5">
              {profile.weeklyGoalChecklist.map((item) => (
                <button
                  key={item.id}
                  onClick={() => onToggleGoalItem(item.id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs sm:text-sm transition-colors cursor-pointer',
                    item.done
                      ? 'text-zinc-500 line-through'
                      : 'text-zinc-200 hover:bg-white/[0.03]'
                  )}
                >
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-zinc-600" />
                  )}
                  <span className="flex-1">{item.label}</span>
                </button>
              ))}
            </div>
            <form onSubmit={handleAddGoal} className="flex gap-2 pt-2 border-t border-white/6">
              <Input
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
                placeholder="Adicionar objetivo rápido..."
                className="h-8 text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>

      {/* Expandable Secondary Details — Zero Clutter on First Load */}
      <div className="space-y-3">
        <CollapsiblePanel
          title="Resumo completo V26: A6 & agentes (Fade vs Sova vs Clove)"
          subtitle={`Tracker Score ${V26_A6_STATS.trackerScore}/1000 · ${V26_A6_STATS.matches} partidas · inclui simulação hipotética Fade`}
          badge="Detalhes"
        >
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                {[
                  { l: 'Tracker', v: `${V26_A6_STATS.trackerScore}/1000` },
                  { l: 'Round WR', v: `${V26_A6_STATS.roundWinPct}%` },
                  { l: 'First Bloods', v: String(V26_A6_STATS.firstBloods) },
                  { l: 'Aces / Flawless', v: `${V26_A6_STATS.aces} / ${V26_A6_STATS.flawlessRounds}` },
                ].map((s) => (
                  <div key={s.l} className="rounded-lg bg-black/30 border border-white/6 p-2.5">
                    <div className="text-[10px] uppercase text-zinc-500">{s.l}</div>
                    <div className="font-mono text-sm font-bold text-white mt-0.5">{s.v}</div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-zinc-400 tabular-nums">
                K/D/A total: <strong className="text-zinc-200">{V26_A6_STATS.kills.toLocaleString('pt-PT')} / {V26_A6_STATS.deaths.toLocaleString('pt-PT')} / {V26_A6_STATS.assists.toLocaleString('pt-PT')}</strong> · DDA/Round: <strong className="text-emerald-300">+{V26_A6_STATS.ddaPerRound}</strong>
              </p>
              <p className="text-[11px] text-zinc-500 italic">*{V26_A6_STATS.accountingNote}</p>
            </div>

            <div className="xl:col-span-6 space-y-3">
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/8 text-[10px] uppercase text-zinc-500 text-left">
                    <th className="py-1.5">Agente</th>
                    <th className="py-1.5 text-right">Jogos</th>
                    <th className="py-1.5 text-right">WR</th>
                    <th className="py-1.5 text-right">K/D</th>
                    <th className="py-1.5 text-right">ACS</th>
                    <th className="py-1.5 text-right">DDA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {AGENT_STATS_V26.map((ag) => (
                    <tr key={ag.agent} className={ag.agent === 'Fade' ? 'bg-[#FF4655]/[0.06]' : ''}>
                      <td className="py-2 font-semibold text-white">{ag.agent}</td>
                      <td className="py-2 text-right text-zinc-300">{ag.matches}</td>
                      <td className={cn('py-2 text-right font-semibold', ag.winRate >= 52 ? 'text-emerald-400' : 'text-zinc-300')}>{ag.winRate}%</td>
                      <td className="py-2 text-right font-mono text-white">{ag.kd.toFixed(2)}</td>
                      <td className="py-2 text-right font-mono text-zinc-300">{ag.acs}</td>
                      <td className="py-2 text-right font-mono text-emerald-300">+{ag.dda}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2 text-[11px] text-zinc-300">
                <strong className="text-amber-300">Simulação hipotética (só Fade):</strong> mantendo {FADE_SIMULATION.assumedWinRate}% WR em {FADE_SIMULATION.matches} jogos (~{FADE_SIMULATION.projectedWins}V–{FADE_SIMULATION.projectedLosses}D) → ~{FADE_SIMULATION.hypotheticalRr} RR. Não é previsão nem garantia real de MMR.
              </p>
            </div>
          </div>
        </CollapsiblePanel>

        <CollapsiblePanel
          title="Rotina diária sugerida (09:00 → >23:00)"
          subtitle="Trabalho · KovaaK’s 19:00 · Deathmatch 19:30 · Pracc Krypto Gaming 21:00–23:00"
        >
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {DAILY_ROUTINE_SCHEDULE.map((slot) => (
              <div
                key={slot.time}
                className={cn(
                  'rounded-lg border p-3 text-xs',
                  slot.category === 'pracc'
                    ? 'border-[#FF4655]/40 bg-[#FF4655]/10'
                    : slot.category === 'aim' || slot.category === 'dm'
                      ? 'border-white/15 bg-white/[0.04]'
                      : 'border-white/6 bg-black/20'
                )}
              >
                <div className="font-mono text-[11px] font-bold text-white">{slot.time}</div>
                <div className="font-medium text-zinc-200 mt-0.5">{slot.title}</div>
                <p className="text-[10px] text-zinc-500 mt-0.5">{slot.tip}</p>
              </div>
            ))}
          </div>
        </CollapsiblePanel>
      </div>
    </motion.div>
  );
}
