import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { Crosshair, TrendingUp, Plus, Trophy, MapPin } from 'lucide-react';
import type { KovaaksBenchmark, SkillSnapshot, TrainingSession, VodReview } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress, Input } from '@/components/ui/controls';
import { addDays, cn, formatISODate, formatWeekdayShort, startOfWeekMonday } from '@/lib/utils';
import { toast } from 'sonner';

interface AnalyticsPageProps {
  snapshots: SkillSnapshot[];
  benchmarks: KovaaksBenchmark[];
  vods: VodReview[];
  sessions?: TrainingSession[];
  onUpdateBenchmark: (id: string, newScore: number) => void;
  onAddSnapshot: (snap: SkillSnapshot) => void;
}

export function AnalyticsPage({
  snapshots,
  benchmarks,
  vods,
  sessions = [],
  onUpdateBenchmark,
  onAddSnapshot,
}: AnalyticsPageProps) {
  const [editingBench, setEditingBench] = useState<Record<string, string>>({});

  const latest = snapshots[snapshots.length - 1];
  const first = snapshots[0];

  const radarData = useMemo(() => {
    if (!latest) return [];
    return [
      { skill: 'Static Aim', atual: latest.staticClicking, meta: 92 },
      { skill: 'Dynamic', atual: latest.dynamicClicking, meta: 90 },
      { skill: 'Tracking', atual: latest.tracking, meta: 88 },
      { skill: 'Crosshair', atual: latest.crosshairPlacement, meta: 94 },
      { skill: 'Movimento', atual: latest.movement, meta: 90 },
      { skill: 'Game Sense', atual: latest.gameSense, meta: 92 },
      { skill: 'Utilidade', atual: latest.utilityComms, meta: 89 },
    ];
  }, [latest]);

  const weeklyBarData = useMemo(() => {
    const start = startOfWeekMonday(new Date());
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      const iso = formatISODate(date);
      const mins = sessions
        .filter((s) => s.date === iso && s.completed)
        .reduce((acc, s) => acc + s.durationMinutes, 0);
      return { day: formatWeekdayShort(date).toUpperCase(), minutos: mins };
    });
  }, [sessions]);

  const mapStats = useMemo(() => {
    const grouped: Record<string, { map: string; games: number; wins: number; hsSum: number }> = {};
    vods.forEach((v) => {
      if (!grouped[v.map]) grouped[v.map] = { map: v.map, games: 0, wins: 0, hsSum: 0 };
      grouped[v.map].games += 1;
      if (v.result === 'W') grouped[v.map].wins += 1;
      grouped[v.map].hsSum += v.hsPct;
    });
    return Object.values(grouped).map((g) => ({
      map: g.map,
      winrate: Math.round((g.wins / g.games) * 100),
      hs: Number((g.hsSum / g.games).toFixed(1)),
      jogos: g.games,
    }));
  }, [vods]);

  const handleSaveScore = (b: KovaaksBenchmark) => {
    const raw = editingBench[b.id];
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onUpdateBenchmark(b.id, parsed);
    setEditingBench((prev) => {
      const next = { ...prev };
      delete next[b.id];
      return next;
    });
    toast.success(`Novo score em ${b.scenario}: ${parsed} ${b.unit}`);
  };

  const handleLogQuickProgress = () => {
    if (!latest) return;
    const next: SkillSnapshot = {
      ...latest,
      id: `sn_${Date.now()}`,
      date: formatISODate(new Date()),
      label: `Sem ${snapshots.length + 1}`,
      staticClicking: Math.min(99, latest.staticClicking + 1),
      dynamicClicking: Math.min(99, latest.dynamicClicking + 1),
      tracking: Math.min(99, latest.tracking + 1),
      rrTotal: latest.rrTotal + 18,
      hsPct: Number(Math.min(45, latest.hsPct + 0.4).toFixed(1)),
      kdRatio: Number(Math.min(2.2, latest.kdRatio + 0.02).toFixed(2)),
      winRate: Math.min(80, latest.winRate + 1),
    };
    onAddSnapshot(next);
    toast.success('Checkpoint semanal adicionado!');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Radar + Weekly Minutes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Perfil atual</span>
              <CardTitle>Capacidades vs Radiant</CardTitle>
            </div>
            <Badge variant="neutral">Snapshot</Badge>
          </CardHeader>
          <CardContent className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                <PolarGrid stroke="rgba(255,255,255,0.08)" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: '#A1A1AA', fontSize: 11 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar name="Meta Radiant" dataKey="meta" stroke="#F5C542" fill="#F5C542" fillOpacity={0.07} strokeDasharray="4 3" />
                <Radar name="Atual" dataKey="atual" stroke="#FF4655" fill="#FF4655" fillOpacity={0.28} strokeWidth={2} />
                <Tooltip contentStyle={{ backgroundColor: '#12151E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 12 }} />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Consistência</span>
            <CardTitle>Minutos Treinados (Seg–Dom)</CardTitle>
          </CardHeader>
          <CardContent className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyBarData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} unit="m" />
                <Tooltip cursor={{ fill: 'rgba(255,70,85,0.07)' }} contentStyle={{ backgroundColor: '#12151E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="minutos" name="Minutos" fill="#FF4655" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Mechanical Evolution Line Chart */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center justify-between space-y-2 sm:space-y-0">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">
              {first?.label || 'Início'} → {latest?.label || 'Atual'}
            </span>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#FF4655]" /> Evolução Mecânica (0–100)
            </CardTitle>
          </div>
          <Button size="sm" variant="secondary" onClick={handleLogQuickProgress}>
            <Plus className="h-3.5 w-3.5" /> Novo Snapshot
          </Button>
        </CardHeader>
        <CardContent className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={snapshots} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[55, 100]} tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ backgroundColor: '#12151E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="staticClicking" name="Static Aim" stroke="#FF4655" strokeWidth={2.2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="dynamicClicking" name="Dynamic Aim" stroke="#38BDF8" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="tracking" name="Tracking" stroke="#22C55E" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="crosshairPlacement" name="Crosshair" stroke="#F5C542" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Benchmarks + Maps */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Clica no score para editar</span>
            <CardTitle className="flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-[#FF4655]" /> Benchmarks KovaaK’s
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {benchmarks.map((b) => {
              const pct = Math.min(100, Math.round((b.currentScore / Math.max(1, b.targetScore)) * 100));
              const isEditing = editingBench[b.id] !== undefined;
              return (
                <div key={b.id} className="rounded-xl border border-white/7 bg-black/25 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-white">{b.scenario}</span>
                      <Badge variant="neutral">{b.category}</Badge>
                      {b.source === 'csv' && <Badge variant="cyan">CSV Real</Badge>}
                      {b.source === 'api' && <Badge variant="emerald">API Live</Badge>}
                      {typeof b.accuracyPct === 'number' && b.accuracyPct > 0 && (
                        <span className="text-[10px] font-mono text-zinc-500">Acc {b.accuracyPct}%</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {isEditing ? (
                        <>
                          <Input
                            className="h-7 w-20 text-xs font-mono px-2"
                            value={editingBench[b.id]}
                            onChange={(e) => setEditingBench((p) => ({ ...p, [b.id]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleSaveScore(b)}
                            autoFocus
                          />
                          <Button size="sm" className="h-7 text-xs px-2" onClick={() => handleSaveScore(b)}>OK</Button>
                        </>
                      ) : (
                        <button
                          onClick={() => setEditingBench((p) => ({ ...p, [b.id]: String(b.currentScore) }))}
                          className="font-mono text-xs text-zinc-300 hover:text-[#FF4655] tabular-nums cursor-pointer"
                        >
                          <strong>{b.currentScore}</strong> / {b.targetScore} {b.unit}
                        </button>
                      )}
                      {pct >= 100 && <Trophy className="h-3.5 w-3.5 text-amber-400" />}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Progress value={pct} className="h-1.5 flex-1" />
                    <span className="font-mono text-[11px] text-zinc-400 tabular-nums w-10 text-right">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Map pool (VODs)</span>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#FF4655]" /> Winrate & HS% por Mapa
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[310px]">
            {mapStats.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-zinc-500">Sem mapas registados ainda.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mapStats} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="map" tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip contentStyle={{ backgroundColor: '#12151E', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="winrate" name="Winrate %" fill="#FF4655" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="hs" name="HS %" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}
