import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Plus, AlertTriangle, CheckCircle2, Trash2, Video, ShieldAlert, ExternalLink } from 'lucide-react';
import type { MistakeCategory, VodReview } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, SelectField, Textarea } from '@/components/ui/controls';
import { cn, formatDatePt, formatISODate, generateId, VALORANT_AGENTS, VALORANT_MAPS } from '@/lib/utils';
import { toast } from 'sonner';

interface VodsPageProps {
  vods: VodReview[];
  mainAgent: string;
  onAddVod: (vod: VodReview) => void;
  onDeleteVod: (id: string) => void;
}

const MISTAKE_TAGS: MistakeCategory[] = [
  'Overpeeking',
  'Posicionamento',
  'Economia',
  'Utilidade',
  'Comunicação',
  'Timing / Rotações',
  'Mental / Tilt',
  'Crosshair Placement',
];

export function VodsPage({ vods, mainAgent, onAddVod, onDeleteVod }: VodsPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [resultFilter, setResultFilter] = useState<'all' | 'W' | 'L'>('all');

  const [map, setMap] = useState('Ascent');
  const [agent, setAgent] = useState(mainAgent);
  const [result, setResult] = useState<'W' | 'L' | 'D'>('L');
  const [score, setScore] = useState('10-13');
  const [kills, setKills] = useState('21');
  const [deaths, setDeaths] = useState('17');
  const [assists, setAssists] = useState('5');
  const [hsPct, setHsPct] = useState('30.5');
  const [acs, setAcs] = useState('255');
  const [rrDelta, setRrDelta] = useState('-16');
  const [selectedMistakes, setSelectedMistakes] = useState<MistakeCategory[]>(['Overpeeking']);
  const [notes, setNotes] = useState('');
  const [actionRule, setActionRule] = useState('');
  const [vodUrl, setVodUrl] = useState('');

  const mistakeData = useMemo(() => {
    const counts: Record<string, number> = {};
    vods.forEach((v) => {
      v.mistakes.forEach((m) => {
        counts[m] = (counts[m] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .map(([erro, ocorrencias]) => ({ erro, ocorrencias }))
      .sort((a, b) => b.ocorrencias - a.ocorrencias);
  }, [vods]);

  const topLeak = mistakeData[0];

  const stats = useMemo(() => {
    if (!vods.length) return { wr: 0, kd: '0.00', hs: '0.0', acs: 0 };
    const wins = vods.filter((v) => v.result === 'W').length;
    const totK = vods.reduce((a, v) => a + v.kills, 0);
    const totD = vods.reduce((a, v) => a + v.deaths, 0);
    const avgHs = vods.reduce((a, v) => a + v.hsPct, 0) / vods.length;
    const avgAcs = vods.reduce((a, v) => a + v.acs, 0) / vods.length;
    return {
      wr: Math.round((wins / vods.length) * 100),
      kd: (totK / Math.max(1, totD)).toFixed(2),
      hs: avgHs.toFixed(1),
      acs: Math.round(avgAcs),
    };
  }, [vods]);

  const filtered = useMemo(
    () => vods.filter((v) => (resultFilter === 'all' ? true : v.result === resultFilter)).sort((a, b) => b.matchDate.localeCompare(a.matchDate)),
    [vods, resultFilter]
  );

  const toggleMistake = (tag: MistakeCategory) => {
    setSelectedMistakes((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionRule.trim()) {
      toast.error('Define uma regra de ouro para corrigir no próximo jogo.');
      return;
    }
    const newVod: VodReview = {
      id: generateId('vod'),
      matchDate: formatISODate(new Date()),
      map,
      agent,
      result,
      score: score || '13-11',
      kills: Number(kills) || 0,
      deaths: Number(deaths) || 0,
      assists: Number(assists) || 0,
      hsPct: Number(hsPct) || 0,
      acs: Number(acs) || 0,
      rrDelta: Number(rrDelta) || 0,
      mistakes: selectedMistakes.length ? selectedMistakes : ['Posicionamento'],
      notes: notes.trim(),
      actionRule: actionRule.trim(),
      vodUrl: vodUrl.trim() || undefined,
    };
    onAddVod(newVod);
    setModalOpen(false);
    setNotes('');
    setActionRule('');
    setVodUrl('');
    toast.success('VOD Review guardada e gráfico de erros atualizado!');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Top Diagnostic Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 border-[#FF4655]/25 bg-gradient-to-br from-[#FF4655]/12 via-[#151822] to-[#11131A]">
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF4655]/20 border border-[#FF4655]/35">
                <ShieldAlert className="h-5 w-5 text-[#FF4655]" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6B77]">Principal Leak Identificado</span>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white leading-tight mt-0.5">
                  {topLeak ? `${topLeak.erro} (${topLeak.ocorrencias}x)` : 'Sem erros registados'}
                </h2>
                <p className="text-xs text-zinc-300 mt-1">
                  {topLeak
                    ? `Corrigir ${topLeak.erro.toLowerCase()} é a forma mais rápida de converter derrotas apertadas em RR positivo.`
                    : 'Adiciona o teu primeiro VOD review para receber diagnóstico de erros.'}
                </p>
              </div>
            </div>
            <Button onClick={() => setModalOpen(true)} className="shrink-0">
              <Plus className="h-4 w-4" /> Registar VOD
            </Button>
          </CardContent>
        </Card>

        <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
          {[
            { l: 'Winrate (VODs)', v: `${stats.wr}%`, c: 'text-emerald-400' },
            { l: 'K/D Médio', v: stats.kd, c: 'text-white' },
            { l: 'HS% Médio', v: `${stats.hs}%`, c: 'text-sky-400' },
            { l: 'ACS Médio', v: `${stats.acs}`, c: 'text-amber-300' },
          ].map((k) => (
            <Card key={k.l} className="p-3.5 flex flex-col justify-center">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500">{k.l}</span>
              <span className={cn('font-display text-2xl font-extrabold tabular-nums mt-0.5', k.c)}>{k.v}</span>
            </Card>
          ))}
        </div>
      </div>

      {/* Mistakes Bar Chart + VOD List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-5">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Diagnóstico de Erros</span>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" /> Frequência de Leaks
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mistakeData} layout="vertical" margin={{ top: 4, right: 18, left: 22, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="erro" width={115} tick={{ fill: '#E4E4E7', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,70,85,0.08)' }}
                  contentStyle={{ backgroundColor: '#12151E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, fontSize: 12 }}
                />
                <Bar dataKey="ocorrencias" name="Ocorrências" fill="#FF4655" radius={[0, 6, 6, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader className="flex-row items-center justify-between space-y-0 gap-2">
            <CardTitle className="flex items-center gap-2">
              <Video className="h-4 w-4 text-[#FF4655]" /> Histórico de Partidas & Regras de Ouro
            </CardTitle>
            <div className="flex rounded-lg border border-white/10 bg-black/30 p-0.5 text-xs">
              {(['all', 'W', 'L'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setResultFilter(r)}
                  className={cn(
                    'px-2.5 py-1 rounded-md cursor-pointer transition-colors',
                    resultFilter === r ? 'bg-[#FF4655] text-white' : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {r === 'all' ? 'Todos' : r === 'W' ? 'Vitórias' : 'Derrotas'}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-3 max-h-[580px] overflow-y-auto">
            {filtered.map((v) => (
              <div
                key={v.id}
                className={cn(
                  'rounded-xl border p-4 space-y-2.5 transition-colors',
                  v.result === 'W'
                    ? 'border-emerald-500/20 bg-emerald-500/[0.04]'
                    : 'border-rose-500/20 bg-rose-500/[0.04]'
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'flex h-8 w-8 items-center justify-center rounded-lg font-display text-sm font-extrabold',
                        v.result === 'W' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                      )}
                    >
                      {v.result}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-xl font-bold uppercase text-white leading-none">{v.map}</span>
                        <span className="font-mono text-sm font-bold text-zinc-200">{v.score}</span>
                        <Badge variant="neutral">{v.agent}</Badge>
                      </div>
                      <div className="text-[11px] text-zinc-400 tabular-nums mt-0.5">
                        {formatDatePt(v.matchDate)} · K/D/A <strong className="text-zinc-200">{v.kills}/{v.deaths}/{v.assists}</strong> · HS {v.hsPct}% · ACS {v.acs}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('font-mono text-xs font-bold tabular-nums', v.rrDelta >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                      {v.rrDelta >= 0 ? `+${v.rrDelta}` : v.rrDelta} RR
                    </span>
                    {v.vodUrl && (
                      <a href={v.vodUrl} target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-white p-1">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <button
                      onClick={() => { onDeleteVod(v.id); toast.info('VOD removido.'); }}
                      className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                      aria-label="Eliminar VOD"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {v.mistakes.map((m) => (
                    <Badge key={m} variant="amber">{m}</Badge>
                  ))}
                </div>

                {v.notes && <p className="text-xs text-zinc-300">{v.notes}</p>}

                <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-black/30 px-3 py-2 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="text-emerald-200"><strong>Regra de ouro:</strong> {v.actionRule}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Add VOD Review Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl" title="Novo VOD Review" description="Regista as estatísticas, os erros cometidos e o plano de correção.">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Mapa</label>
                <SelectField value={map} onChange={(e) => setMap(e.target.value)}>
                  {VALORANT_MAPS.map((m) => <option key={m}>{m}</option>)}
                </SelectField>
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Agente</label>
                <SelectField value={agent} onChange={(e) => setAgent(e.target.value)}>
                  {VALORANT_AGENTS.map((a) => <option key={a.name}>{a.name}</option>)}
                </SelectField>
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Resultado</label>
                <SelectField value={result} onChange={(e) => setResult(e.target.value as 'W' | 'L' | 'D')}>
                  <option value="W">Vitória (W)</option>
                  <option value="L">Derrota (L)</option>
                  <option value="D">Empate (D)</option>
                </SelectField>
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Placar</label>
                <Input value={score} onChange={(e) => setScore(e.target.value)} placeholder="13-10" className="font-mono" />
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[
                { label: 'K', val: kills, set: setKills },
                { label: 'D', val: deaths, set: setDeaths },
                { label: 'A', val: assists, set: setAssists },
                { label: 'HS%', val: hsPct, set: setHsPct },
                { label: 'ACS', val: acs, set: setAcs },
                { label: 'RR', val: rrDelta, set: setRrDelta },
              ].map((f) => (
                <div key={f.label}>
                  <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">{f.label}</label>
                  <Input value={f.val} onChange={(e) => f.set(e.target.value)} className="font-mono text-xs px-2" />
                </div>
              ))}
            </div>

            <div>
              <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1.5">Categorias de erro identificadas</label>
              <div className="flex flex-wrap gap-1.5">
                {MISTAKE_TAGS.map((tag) => {
                  const active = selectedMistakes.includes(tag);
                  return (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => toggleMistake(tag)}
                      className={cn(
                        'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                        active
                          ? 'border-[#FF4655] bg-[#FF4655]/20 text-white'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Notas da partida</label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="O que correu mal nas rondas-chave?" />
            </div>

            <div>
              <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Regra de ouro (O que mudar já no próximo jogo) *</label>
              <Input value={actionRule} onChange={(e) => setActionRule(e.target.value)} placeholder="Ex: Esperar flash do iniciador antes de dar dash no site." />
            </div>

            <div>
              <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Link do VOD (opcional)</label>
              <Input value={vodUrl} onChange={(e) => setVodUrl(e.target.value)} placeholder="https://youtube.com/..." />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar VOD Review</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
