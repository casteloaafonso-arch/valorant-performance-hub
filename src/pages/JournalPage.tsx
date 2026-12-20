import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Trophy,
  Plus,
  Trash2,
  Heart,
  Target,
} from 'lucide-react';
import type { JournalEntry } from '@/types';
import {
  DEVELOPMENT_ROADMAP,
  MINDSET_PRINCIPLES,
} from '@/data/personalProfile';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, SelectField, Textarea, Progress } from '@/components/ui/controls';
import { cn, formatDatePt, formatISODate, generateId } from '@/lib/utils';
import { toast } from 'sonner';

interface JournalPageProps {
  entries: JournalEntry[];
  roadmapChecked: Record<string, boolean>;
  fadeExperimentGames: number;
  onAddEntry: (entry: JournalEntry) => void;
  onDeleteEntry: (id: string) => void;
  onToggleRoadmap: (id: string) => void;
  onAdjustFadeGames: (delta: number) => void;
}

export function JournalPage({
  entries,
  roadmapChecked,
  fadeExperimentGames,
  onAddEntry,
  onDeleteEntry,
  onToggleRoadmap,
  onAdjustFadeGames,
}: JournalPageProps) {
  const [sessionType, setSessionType] = useState<JournalEntry['sessionType']>('Pracc');
  const [didWell, setDidWell] = useState('');
  const [biggestMistake, setBiggestMistake] = useState('');
  const [learned, setLearned] = useState('');
  const [tomorrowFocus, setTomorrowFocus] = useState('');
  const [confidence, setConfidence] = useState(3);
  const [focus, setFocus] = useState(4);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!didWell.trim() && !biggestMistake.trim()) {
      toast.error('Preenche pelo menos o que fizeste bem ou o teu maior erro.');
      return;
    }
    const created: JournalEntry = {
      id: generateId('jr'),
      date: formatISODate(new Date()),
      sessionType,
      didWell: didWell.trim() || '—',
      biggestMistake: biggestMistake.trim() || '—',
      learned: learned.trim() || '—',
      tomorrowFocus: tomorrowFocus.trim() || '—',
      confidence,
      focus,
    };
    onAddEntry(created);
    setDidWell('');
    setBiggestMistake('');
    setLearned('');
    setTomorrowFocus('');
    toast.success('Entrada do Diário Competitivo guardada!');
  };

  const fadeGoal = 35;
  const fadePct = Math.min(100, Math.round((fadeExperimentGames / fadeGoal) * 100));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Top: Fade Experiment Tracker + Mindset Anchor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-5 border-sky-400/25 bg-gradient-to-br from-sky-950/25 via-[#131620] to-[#0E1016]">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-400">Experiência Proposta</span>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-sky-400" /> Prioridade Fade (30–40 Jogos)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-zinc-300 leading-relaxed">
              Consulta o histórico importado em Evolução → Referência histórica. Joga um bloco comparável de partidas e avalia os resultados reais por agente, mapa e período.
            </p>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Progresso da experiência</span>
                <span className="font-mono font-bold text-sky-300 tabular-nums">{fadeExperimentGames} / {fadeGoal} jogos</span>
              </div>
              <Progress value={fadePct} indicatorClassName="bg-gradient-to-r from-sky-500 to-cyan-300" />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => onAdjustFadeGames(-1)} disabled={fadeExperimentGames <= 0}>-1 jogo</Button>
              <Button size="sm" className="flex-1" onClick={() => onAdjustFadeGames(1)}>+1 Jogo de Fade</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-7 border-[#FF4655]/20">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6B77]">Âncora Mental</span>
            <CardTitle className="flex items-center gap-2">
              <Heart className="h-4 w-4 text-[#FF4655]" /> Princípios de Mentalidade Competitiva
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-2">
              {MINDSET_PRINCIPLES.map((p, idx) => (
                <div key={idx} className="flex items-start gap-2 rounded-lg border border-white/6 bg-black/30 px-3 py-2 text-xs text-zinc-200">
                  <span className="font-mono text-[10px] font-bold text-[#FF6B77] mt-0.5">0{idx + 1}</span>
                  <span>{p}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 5-Question Post-Session Journal */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-6">
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">Auto-Avaliação</span>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-amber-400" /> Novo Diário Pós-Sessão
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Tipo de sessão</label>
                  <SelectField value={sessionType} onChange={(e) => setSessionType(e.target.value as JournalEntry['sessionType'])}>
                    <option>Pracc</option>
                    <option>Ranked</option>
                    <option>KovaaK’s</option>
                    <option>Torneio</option>
                    <option>VOD Review</option>
                  </SelectField>
                </div>
                <div>
                  <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Confiança ({confidence}/5)</label>
                  <input type="range" min={1} max={5} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} className="w-full accent-[#FF4655] mt-2" />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Concentração ({focus}/5)</label>
                  <input type="range" min={1} max={5} value={focus} onChange={(e) => setFocus(Number(e.target.value))} className="w-full accent-sky-400 mt-2" />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">1. O que fiz bem?</label>
                <Input value={didWell} onChange={(e) => setDidWell(e.target.value)} placeholder="Ex: Boas calls de mid-round e utility timing limpo com Fade." />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">2. Qual foi o meu maior erro?</label>
                <Input value={biggestMistake} onChange={(e) => setBiggestMistake(e.target.value)} placeholder="Ex: Fiz repeek em 5v3 sem esperar o trade." />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">3. O que aprendi?</label>
                <Textarea value={learned} onChange={(e) => setLearned(e.target.value)} placeholder="Conclusão concreta para aplicar no próximo jogo..." className="min-h-[60px]" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">4. O que vou trabalhar amanhã?</label>
                <Input value={tomorrowFocus} onChange={(e) => setTomorrowFocus(e.target.value)} placeholder="Ex: Protocolo anti-rush em Lotus." />
              </div>
              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" /> Guardar Reflexão
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="xl:col-span-6">
          <CardHeader>
            <CardTitle>Histórico do Diário ({entries.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 max-h-[470px] overflow-y-auto">
            {entries.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-8">Ainda sem reflexões registadas.</p>
            ) : (
              entries.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-white/8 bg-black/30 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="default">{entry.sessionType}</Badge>
                      <span className="font-mono text-zinc-400">{formatDatePt(entry.date)}</span>
                      <span className="text-zinc-500">· Conf {entry.confidence}/5 · Foco {entry.focus}/5</span>
                    </div>
                    <button
                      onClick={() => { onDeleteEntry(entry.id); toast.info('Entrada removida.'); }}
                      className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-emerald-200"><strong>Bem:</strong> {entry.didWell}</p>
                  <p className="text-rose-200"><strong>Maior erro:</strong> {entry.biggestMistake}</p>
                  <p className="text-zinc-300"><strong>Aprendi:</strong> {entry.learned}</p>
                  <p className="text-amber-200"><strong>Amanhã:</strong> {entry.tomorrowFocus}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* 30d / 3m / 6-12m Pro Roadmap */}
      <Card>
        <CardHeader>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">Rumo ao Profissional</span>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" /> Plano de Desenvolvimento (30 Dias · 3 Meses · 6–12 Meses)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid md:grid-cols-3 gap-4">
          {[DEVELOPMENT_ROADMAP.short, DEVELOPMENT_ROADMAP.medium, DEVELOPMENT_ROADMAP.long].map((block) => (
            <div key={block.title} className="rounded-xl border border-white/8 bg-black/30 p-4 space-y-2.5">
              <div className="font-display text-lg font-bold uppercase text-white">{block.title}</div>
              <div className="space-y-2">
                {block.items.map((item) => {
                  const done = Boolean(roadmapChecked[item.id]);
                  return (
                    <button
                      key={item.id}
                      onClick={() => onToggleRoadmap(item.id)}
                      className={cn(
                        'w-full flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                        done
                          ? 'border-emerald-500/25 bg-emerald-500/10 text-zinc-400 line-through'
                          : 'border-white/6 bg-white/[0.02] text-zinc-200 hover:border-white/15'
                      )}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" /> : <Circle className="h-4 w-4 text-zinc-500 shrink-0 mt-0.5" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </motion.div>
  );
}
