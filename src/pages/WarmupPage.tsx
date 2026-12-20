import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  Volume2,
  VolumeX,
  Bell,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Pencil,
  CheckCircle2,
  Crosshair,
  Flame,
  Trophy,
  Sliders,
  Hand,
  Brain,
  Target,
  Activity,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import type { ExerciseCategory, PlayerProfile, WarmupExercise, WarmupPreset } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress, Input, SelectField, Textarea } from '@/components/ui/controls';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn, formatClock, generateId } from '@/lib/utils';
import { audioEngine } from '@/lib/audio';
import { PRO_PLAYLISTS } from '@/data/proPlaylists';
import { toast } from 'sonner';

interface WarmupTimerApi {
  preset: WarmupPreset;
  selectedPresetId: string;
  selectPreset: (id: string) => void;
  currentIndex: number;
  currentExercise: WarmupExercise;
  nextExercise: WarmupExercise | null;
  remainingSec: number;
  totalPresetSec: number;
  globalRemainingSec: number;
  globalProgressPct: number;
  exerciseProgressPct: number;
  isRunning: boolean;
  completedAll: boolean;
  toggleRun: () => void;
  skipNext: () => void;
  skipPrev: () => void;
  jumpTo: (index: number) => void;
  reset: () => void;
}

interface WarmupPageProps {
  warmups: WarmupPreset[];
  profile: PlayerProfile;
  timer: WarmupTimerApi;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onUpdateWarmup: (preset: WarmupPreset) => void;
}

const MODE_META: Record<string, { icon: React.ComponentType<{ className?: string }>; accent: string; border: string }> = {
  ranked: { icon: Flame, accent: 'text-orange-400', border: 'hover:border-orange-400/50' },
  scrim: { icon: Target, accent: 'text-sky-400', border: 'hover:border-sky-400/50' },
  tournament: { icon: Trophy, accent: 'text-[#FF4655]', border: 'hover:border-[#FF4655]/60' },
  custom: { icon: Sliders, accent: 'text-amber-400', border: 'hover:border-amber-400/50' },
};

const CAT_ICON: Record<ExerciseCategory, React.ComponentType<{ className?: string }>> = {
  mobility: Hand,
  tracking: Activity,
  static: Crosshair,
  dynamic: Target,
  range: Target,
  deathmatch: Flame,
  mental: Brain,
  custom: Sliders,
};

const CAT_LABEL: Record<ExerciseCategory, string> = {
  mobility: 'Mobilidade',
  tracking: 'Tracking',
  static: 'Static Clicking',
  dynamic: 'Dynamic Clicking',
  range: 'Valorant Range',
  deathmatch: 'Deathmatch',
  mental: 'Foco Mental',
  custom: 'Personalizado',
};

export function WarmupPage({ warmups, profile, timer, onUpdateProfile, onUpdateWarmup }: WarmupPageProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPreset, setEditingPreset] = useState<WarmupPreset | null>(null);
  const [newExTitle, setNewExTitle] = useState('');
  const [newExMin, setNewExMin] = useState('3');
  const [newExCat, setNewExCat] = useState<ExerciseCategory>('static');
  const [newExTool, setNewExTool] = useState('KovaaK’s');
  const [newExTip, setNewExTip] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const todayWeekday = new Date().getDay();
  const todaySatoPlaylist = PRO_PLAYLISTS.find((p) => p.category === 'weekly' && p.weekday === todayWeekday) || PRO_PLAYLISTS[0];

  const handleCopyCode = async (code: string, key: string, label?: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Share Code${label ? ` (${label})` : ''} copiado! Cola em KovaaK’s → Online Playlists.`);
    } catch {
      toast.info(`Share Code: ${code}`);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const openEditor = (p: WarmupPreset) => {
    setEditingPreset(JSON.parse(JSON.stringify(p)));
    setEditorOpen(true);
  };

  const handleSavePreset = () => {
    if (!editingPreset) return;
    if (editingPreset.exercises.length === 0) {
      toast.error('Adiciona pelo menos 1 exercício ao warmup.');
      return;
    }
    onUpdateWarmup(editingPreset);
    setEditorOpen(false);
    toast.success(`Warmup "${editingPreset.name}" guardado!`);
  };

  const handleAddExercise = () => {
    if (!editingPreset || !newExTitle.trim()) return;
    const sec = Math.max(15, Math.round(Number(newExMin || 1) * 60));
    const added: WarmupExercise = {
      id: generateId('ex'),
      title: newExTitle.trim(),
      durationSec: sec,
      category: newExCat,
      tool: newExTool.trim() || 'Valorant',
      focusTip: newExTip.trim() || 'Mantém postura relaxada e foco limpo.',
    };
    setEditingPreset({ ...editingPreset, exercises: [...editingPreset.exercises, added] });
    setNewExTitle('');
    setNewExTip('');
  };

  const moveExercise = (idx: number, dir: -1 | 1) => {
    if (!editingPreset) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= editingPreset.exercises.length) return;
    const arr = [...editingPreset.exercises];
    [arr[idx], arr[nextIdx]] = [arr[nextIdx], arr[idx]];
    setEditingPreset({ ...editingPreset, exercises: arr });
  };

  const updateExerciseDuration = (idx: number, minutesStr: string) => {
    if (!editingPreset) return;
    const mins = Math.max(0.5, Number(minutesStr) || 0.5);
    const arr = editingPreset.exercises.map((ex, i) =>
      i === idx ? { ...ex, durationSec: Math.round(mins * 60) } : ex
    );
    setEditingPreset({ ...editingPreset, exercises: arr });
  };

  const removeExercise = (idx: number) => {
    if (!editingPreset) return;
    setEditingPreset({ ...editingPreset, exercises: editingPreset.exercises.filter((_, i) => i !== idx) });
  };

  const ringRadius = 112;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference * (1 - (timer.completedAll ? 1 : timer.exerciseProgressPct / 100));

  const ActiveCatIcon = CAT_ICON[timer.currentExercise?.category || 'static'] || Crosshair;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Warmup Mode Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {warmups.map((w) => {
          const meta = MODE_META[w.mode] || MODE_META.custom;
          const Icon = meta.icon;
          const selected = w.id === timer.selectedPresetId;
          const totalMin = Math.round(w.exercises.reduce((a, e) => a + e.durationSec, 0) / 60);
          return (
            <button
              key={w.id}
              onClick={() => timer.selectPreset(w.id)}
              className={cn(
                'group relative flex flex-col justify-between rounded-xl border p-4 text-left transition-all cursor-pointer',
                selected
                  ? 'border-[#FF4655] bg-gradient-to-br from-[#FF4655]/18 via-[#151822] to-[#11131A] shadow-[0_0_25px_rgba(255,70,85,0.18)]'
                  : cn('border-white/8 bg-[#12151E]/90', meta.border)
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-black/40 border border-white/10">
                  <Icon className={cn('h-4 w-4', selected ? 'text-[#FF4655]' : meta.accent)} />
                </div>
                <span className="font-mono text-xs font-bold text-zinc-200 tabular-nums">{totalMin} min</span>
              </div>
              <div className="mt-3">
                <div className="font-display text-xl font-bold uppercase tracking-wide text-white leading-tight">
                  {w.name}
                </div>
                <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                  {w.exercises.length} exercícios · {w.mode === 'tournament' ? 'Padrão Pro' : w.mode === 'custom' ? 'Editável' : w.tagline.split('·')[1]?.trim() || 'Pronto'}
                </div>
              </div>
              {selected && (
                <span className="absolute right-3 bottom-3 h-2 w-2 rounded-full bg-[#FF4655] shadow-[0_0_8px_#FF4655]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Timer Cockpit + Exercise Sequence */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Timer Engine */}
        <Card className="xl:col-span-7 relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-25"
            style={{ background: 'radial-gradient(ellipse at top, rgba(255,70,85,0.5), transparent 70%)' }}
          />
          <CardHeader className="relative flex-row items-center justify-between space-y-0 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant={timer.isRunning ? 'default' : 'neutral'}>
                  {timer.completedAll ? 'Concluído' : timer.isRunning ? 'Em curso' : 'Pronto'}
                </Badge>
                <span className="text-xs font-mono text-zinc-400 tabular-nums">
                  Exercício {Math.min(timer.currentIndex + 1, timer.preset.exercises.length)} / {timer.preset.exercises.length}
                </span>
              </div>
              <CardTitle className="mt-1 text-2xl">{timer.preset.name}</CardTitle>
            </div>
            <Button variant="outline" size="sm" onClick={() => openEditor(timer.preset)}>
              <Pencil className="h-3.5 w-3.5" /> Editar sequência
            </Button>
          </CardHeader>

          <CardContent className="relative flex flex-col items-center pt-2 pb-6 space-y-6">
            {/* Circular Animated Countdown Ring */}
            <div className="relative flex items-center justify-center">
              <svg className="h-64 w-64 sm:h-72 sm:w-72 -rotate-90" viewBox="0 0 260 260">
                <circle
                  cx="130"
                  cy="130"
                  r={ringRadius}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="12"
                  fill="none"
                />
                <circle
                  cx="130"
                  cy="130"
                  r={ringRadius}
                  stroke={timer.completedAll ? '#22C55E' : '#FF4655'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{ transition: 'stroke-dashoffset 0.35s linear, stroke 0.25s ease' }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                {timer.completedAll ? (
                  <>
                    <CheckCircle2 className="h-12 w-12 text-emerald-400 mb-2" />
                    <div className="font-display text-3xl font-extrabold uppercase text-white">Warmup Completo!</div>
                    <p className="mt-1 text-xs text-zinc-400">Registo adicionado ao Dashboard.</p>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FF6B77]">
                      <ActiveCatIcon className="h-3 w-3" />
                      {timer.currentExercise?.tool || 'Valorant'}
                    </div>
                    <div
                      className={cn(
                        'mt-2 font-mono text-5xl sm:text-6xl font-extrabold tracking-tight text-white tabular-nums',
                        timer.remainingSec <= 5 && timer.isRunning && 'text-[#FF4655] red-text-glow animate-pulse'
                      )}
                    >
                      {formatClock(timer.remainingSec)}
                    </div>
                    <div className="mt-2 max-w-[190px] text-xs font-medium text-zinc-300 leading-snug">
                      {timer.currentExercise?.title}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Coaching Tip for Active Exercise */}
            {!timer.completedAll && timer.currentExercise && (
              <AnimatePresence mode="wait">
                <motion.div
                  key={timer.currentExercise.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="w-full max-w-lg rounded-xl border border-white/8 bg-black/35 px-4 py-3 text-center"
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500 block mb-0.5">
                    Dica de Treinador
                  </span>
                  <p className="text-xs sm:text-sm text-zinc-200">{timer.currentExercise.focusTip}</p>
                  {timer.currentExercise.shareCode && (
                    <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                        {timer.currentExercise.playlistLabel || 'Playlist KovaaK’s'}:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(
                            timer.currentExercise.shareCode!,
                            `act_${timer.currentExercise.id}`,
                            timer.currentExercise.playlistLabel
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/35 bg-sky-400/12 px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-200 hover:bg-sky-400/20 cursor-pointer"
                      >
                        {copiedKey === `act_${timer.currentExercise.id}` ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {timer.currentExercise.shareCode}
                      </button>
                      <a
                        href="steam://rungameid/824270"
                        className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2 py-1 text-[10px] font-semibold text-zinc-200 hover:text-white"
                      >
                        Abrir KovaaK’s <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            )}

            {/* Controls: Prev / Start-Pause / Skip / Reset */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <Button variant="secondary" size="icon" className="h-11 w-11 rounded-xl" onClick={timer.skipPrev} title="Exercício anterior">
                <SkipBack className="h-4 w-4" />
              </Button>
              <Button size="lg" className="h-12 px-8 rounded-xl text-base min-w-[168px]" onClick={timer.toggleRun}>
                {timer.isRunning ? (
                  <>
                    <Pause className="h-5 w-5 fill-current" /> Pausar
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5 fill-current" /> {timer.completedAll ? 'Repetir' : 'Iniciar'}
                  </>
                )}
              </Button>
              <Button variant="secondary" size="icon" className="h-11 w-11 rounded-xl" onClick={timer.skipNext} title="Saltar exercício">
                <SkipForward className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-11 w-11 rounded-xl" onClick={timer.reset} title="Reiniciar warmup">
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>

            {/* Dual Progress Bars: Exercise + Global */}
            <div className="w-full space-y-3 pt-2 border-t border-white/8">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">Progresso do exercício atual</span>
                  <span className="font-mono text-zinc-200 tabular-nums">{Math.round(timer.exerciseProgressPct)}%</span>
                </div>
                <Progress value={timer.exerciseProgressPct} className="h-2" />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-zinc-400">Progresso total do warmup</span>
                  <span className="font-mono text-zinc-200 tabular-nums">
                    Falta {formatClock(timer.globalRemainingSec)} / {formatClock(timer.totalPresetSec)}
                  </span>
                </div>
                <Progress
                  value={timer.globalProgressPct}
                  className="h-2"
                  indicatorClassName="bg-gradient-to-r from-amber-500 to-emerald-400"
                />
              </div>
            </div>

            {/* Sound Alerts Panel (Web Audio API) */}
            <div className="w-full rounded-xl border border-white/8 bg-[#0D1017] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => onUpdateProfile({ soundEnabled: !profile.soundEnabled })}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer',
                    profile.soundEnabled
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-zinc-800 text-zinc-500'
                  )}
                >
                  {profile.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <div>
                  <div className="text-xs font-semibold text-white">Avisos sonoros automáticos</div>
                  <div className="text-[11px] text-zinc-400">Beep 3-2-1, transição de exercício e conclusão final</div>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={profile.soundVolume}
                  onChange={(e) => onUpdateProfile({ soundVolume: parseFloat(e.target.value) })}
                  className="w-24 accent-[#FF4655] cursor-pointer"
                  aria-label="Volume dos avisos sonoros"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs border border-white/10 h-8"
                  onClick={() => onUpdateProfile({ countdownBeeps: !profile.countdownBeeps })}
                >
                  3-2-1: {profile.countdownBeeps ? 'ON' : 'OFF'}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="text-xs h-8"
                  onClick={() => {
                    audioEngine.unlock();
                    audioEngine.playExerciseComplete(profile.soundVolume);
                    toast.info('Aviso sonoro testado!');
                  }}
                >
                  <Bell className="h-3.5 w-3.5" /> Testar
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: Exercise Sequence List */}
        <Card className="xl:col-span-5 flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500">Sequência Guiada</span>
              <CardTitle>Exercícios ({timer.preset.exercises.length})</CardTitle>
            </div>
            <Badge variant="gold" className="font-mono">{formatClock(timer.totalPresetSec)}</Badge>
          </CardHeader>
          <CardContent className="flex-1 space-y-2.5 overflow-y-auto max-h-[620px]">
            <p className="text-xs text-zinc-400">{timer.preset.description}</p>

            {/* Recommended Playlist of the Day (Exact 160 eDPI match from user PDF) */}
            <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">
                  <Sparkles className="h-3 w-3" /> Playlist do dia (160 eDPI): {todaySatoPlaylist.name}
                </span>
                <a
                  href="steam://rungameid/824270"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-300 hover:text-white"
                  title="Abrir KovaaK’s na Steam"
                >
                  Steam <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(todaySatoPlaylist.code, 'today_sato', todaySatoPlaylist.name)}
                className="w-full flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-left hover:border-amber-400/50 transition-colors cursor-pointer"
              >
                <code className="font-mono text-[11px] text-amber-100 truncate">{todaySatoPlaylist.code}</code>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 shrink-0">
                  {copiedKey === 'today_sato' ? <><Check className="h-3 w-3 text-emerald-400" /> Copiado</> : <><Copy className="h-3 w-3" /> Copiar</>}
                </span>
              </button>
            </div>

            {timer.preset.exercises.map((ex, idx) => {
              const Icon = CAT_ICON[ex.category] || Crosshair;
              const isCurrent = idx === timer.currentIndex && !timer.completedAll;
              const isDone = timer.completedAll || idx < timer.currentIndex;
              const isCopied = copiedKey === `row_${ex.id}`;
              return (
                <div
                  key={ex.id}
                  onClick={() => timer.jumpTo(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && timer.jumpTo(idx)}
                  className={cn(
                    'w-full flex flex-col gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer',
                    isCurrent
                      ? 'border-[#FF4655]/70 bg-[#FF4655]/14 shadow-[0_0_20px_rgba(255,70,85,0.12)]'
                      : isDone
                        ? 'border-emerald-500/20 bg-emerald-500/[0.06]'
                        : 'border-white/7 bg-white/[0.025] hover:border-white/18'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold border',
                        isCurrent
                          ? 'bg-[#FF4655] border-[#FF4655] text-white'
                          : isDone
                            ? 'bg-emerald-500/20 border-emerald-500/35 text-emerald-300'
                            : 'bg-black/40 border-white/10 text-zinc-400'
                      )}
                    >
                      {isDone ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className={cn('truncate text-sm font-semibold', isDone ? 'text-zinc-400 line-through' : 'text-white')}>
                        {ex.title}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                        <Icon className="h-3 w-3 shrink-0" />
                        <span>{CAT_LABEL[ex.category]}</span>
                        <span>·</span>
                        <span className="truncate">{ex.tool}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={cn('font-mono text-xs font-bold tabular-nums', isCurrent ? 'text-[#FF6B77]' : 'text-zinc-300')}>
                        {formatClock(ex.durationSec)}
                      </div>
                      {isCurrent && (
                        <div className="text-[9px] font-bold uppercase tracking-wider text-[#FF6B77]">Ativo</div>
                      )}
                    </div>
                  </div>

                  {ex.shareCode && (
                    <div className="pl-11 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-sky-300 truncate">
                          {ex.playlistLabel || 'Playlist sugerida (160 eDPI)'}
                        </div>
                        <code className="block font-mono text-[10px] text-zinc-300 truncate">
                          {ex.shareCode}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyCode(ex.shareCode!, `row_${ex.id}`, ex.playlistLabel || ex.title);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-sky-400/35 bg-sky-400/12 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-400/25 shrink-0 cursor-pointer"
                      >
                        {isCopied ? <><Check className="h-3 w-3 text-emerald-400" /> OK</> : <><Copy className="h-3 w-3" /> Copiar</>}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {timer.nextExercise && !timer.completedAll && (
              <div className="mt-3 rounded-lg border border-dashed border-white/12 bg-black/25 px-3 py-2 text-xs text-zinc-400">
                A seguir: <strong className="text-zinc-200">{timer.nextExercise.title}</strong> ({formatClock(timer.nextExercise.durationSec)})
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Custom / Preset Sequence Editor Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent
          className="max-w-2xl"
          title={editingPreset ? `Editar ${editingPreset.name}` : 'Editar Warmup'}
          description="Personaliza duração, ordem, ferramentas e dicas táticas. Tudo fica guardado automaticamente."
        >
          {editingPreset && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Nome do preset</label>
                  <Input
                    value={editingPreset.name}
                    onChange={(e) => setEditingPreset({ ...editingPreset, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Duração total</label>
                  <div className="h-9 flex items-center rounded-lg border border-white/10 bg-black/35 px-3 font-mono text-sm font-bold text-[#FF6B77]">
                    {formatClock(editingPreset.exercises.reduce((a, e) => a + e.durationSec, 0))} ({editingPreset.exercises.length} exercícios)
                  </div>
                </div>
              </div>

              <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                {editingPreset.exercises.map((ex, i) => (
                  <div key={ex.id} className="flex items-center gap-2 rounded-lg border border-white/8 bg-black/30 p-2">
                    <div className="flex flex-col gap-0.5">
                      <button
                        onClick={() => moveExercise(i, -1)}
                        disabled={i === 0}
                        className="text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => moveExercise(i, 1)}
                        disabled={i === editingPreset.exercises.length - 1}
                        className="text-zinc-500 hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <Input
                      value={ex.title}
                      onChange={(e) => {
                        const arr = editingPreset.exercises.map((it, idx) =>
                          idx === i ? { ...it, title: e.target.value } : it
                        );
                        setEditingPreset({ ...editingPreset, exercises: arr });
                      }}
                      className="h-8 text-xs flex-1"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <Input
                        type="number"
                        min="0.5"
                        step="0.5"
                        value={Number((ex.durationSec / 60).toFixed(1))}
                        onChange={(e) => updateExerciseDuration(i, e.target.value)}
                        className="h-8 w-16 text-xs text-center font-mono"
                      />
                      <span className="text-[11px] text-zinc-400">min</span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-400 hover:text-rose-300" onClick={() => removeExercise(i)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>

              {/* Add new exercise form */}
              <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] p-3.5 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-300">Adicionar exercício</div>
                <div className="grid sm:grid-cols-12 gap-2">
                  <Input
                    className="sm:col-span-6 h-8 text-xs"
                    placeholder="Nome (ex: KovaaK’s Pasu Reload)"
                    value={newExTitle}
                    onChange={(e) => setNewExTitle(e.target.value)}
                  />
                  <Input
                    className="sm:col-span-2 h-8 text-xs font-mono"
                    type="number"
                    min="0.5"
                    step="0.5"
                    placeholder="Min"
                    value={newExMin}
                    onChange={(e) => setNewExMin(e.target.value)}
                  />
                  <SelectField
                    className="sm:col-span-4 h-8 text-xs"
                    value={newExCat}
                    onChange={(e) => setNewExCat(e.target.value as ExerciseCategory)}
                  >
                    {Object.entries(CAT_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </SelectField>
                </div>
                <div className="grid sm:grid-cols-12 gap-2">
                  <Input
                    className="sm:col-span-4 h-8 text-xs"
                    placeholder="Ferramenta (ex: KovaaK’s)"
                    value={newExTool}
                    onChange={(e) => setNewExTool(e.target.value)}
                  />
                  <Input
                    className="sm:col-span-6 h-8 text-xs"
                    placeholder="Dica tática curta"
                    value={newExTip}
                    onChange={(e) => setNewExTip(e.target.value)}
                  />
                  <Button size="sm" variant="secondary" className="sm:col-span-2 h-8" onClick={handleAddExercise}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditorOpen(false)}>Cancelar</Button>
                <Button onClick={handleSavePreset}>Guardar Alterações</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
