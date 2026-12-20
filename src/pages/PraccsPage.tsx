import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Swords,
  Plus,
  Calendar,
  Clock,
  Play,
  CheckCircle2,
  Trash2,
  ShieldAlert,
  Trophy,
  Target,
  AlertTriangle,
  RotateCcw,
  Globe,
  MessageSquare,
  Edit3,
  Upload,
} from 'lucide-react';
import type { PraccMapResult, PraccRecord, PraccStatus, RankedSessionState } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, SelectField, Textarea } from '@/components/ui/controls';
import { cn, formatDatePt, formatISODate, generateId, VALORANT_AGENTS, VALORANT_MAPS } from '@/lib/utils';
import { parseIcsCalendar, parsePraccText } from '@/lib/praccParser';
import { toast } from 'sonner';

interface PraccsPageProps {
  praccs: PraccRecord[];
  rankedSession: RankedSessionState;
  mainAgent: string;
  onAddPracc: (pracc: PraccRecord) => void;
  onUpdatePracc: (pracc: PraccRecord) => void;
  onDeletePracc: (id: string) => void;
  onUpdateRankedSession: (next: RankedSessionState) => void;
  onStartScrimWarmup: () => void;
  onStartRankedWarmup: () => void;
}

const STATUS_BADGE: Record<PraccStatus, 'gold' | 'emerald' | 'cyan' | 'neutral'> = {
  Agendada: 'gold',
  Confirmada: 'cyan',
  Concluída: 'emerald',
  Cancelada: 'neutral',
};

export function PraccsPage({
  praccs,
  rankedSession,
  mainAgent,
  onAddPracc,
  onUpdatePracc,
  onDeletePracc,
  onUpdateRankedSession,
  onStartScrimWarmup,
  onStartRankedWarmup,
}: PraccsPageProps) {
  const todayIso = formatISODate(new Date());
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'done'>('all');

  // Create / Edit Pracc Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [opponent, setOpponent] = useState('');
  const [date, setDate] = useState(todayIso);
  const [time, setTime] = useState('19:00');
  const [format, setFormat] = useState<'Bo1' | 'Bo2' | 'Bo3'>('Bo2');
  const [status, setStatus] = useState<PraccStatus>('Agendada');
  const [server, setServer] = useState('Madrid / Frankfurt');
  const [contact, setContact] = useState('');
  const [teamGoal, setTeamGoal] = useState('');
  const [postNotes, setPostNotes] = useState('');
  const [maps, setMaps] = useState<PraccMapResult[]>([
    { map: 'Ascent', agent: mainAgent, score: '-', result: 'Pendente' },
    { map: 'Haven', agent: mainAgent, score: '-', result: 'Pendente' },
  ]);

  // Ranked session quick logger
  const [quickRr, setQuickRr] = useState('');
  const [quickNote, setQuickNote] = useState('');

  // Quick Import PRACC / .ics Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [icsFileCount, setIcsFileCount] = useState<number>(0);

  const importPreview = useMemo(() => {
    const trimmed = importText.trim();
    if (!trimmed) return [];
    if (/BEGIN:VEVENT/i.test(trimmed)) { try { return parseIcsCalendar(trimmed, mainAgent); } catch { return []; } }
    const single = parsePraccText(trimmed, mainAgent);
    return single ? [single] : [];
  }, [importText, mainAgent]);

  const handleImportIcsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
    const text = await file.text();
    setImportText(text);
    const single = /BEGIN:VCALENDAR/i.test(text) ? null : parsePraccText(text, mainAgent);
    const parsed = /BEGIN:VCALENDAR/i.test(text) ? parseIcsCalendar(text, mainAgent) : single ? [single] : [];
    setIcsFileCount(parsed.length);
    if (parsed.length) toast.success(`${parsed.length} evento(s) detetado(s) no ficheiro .ics!`);
    else toast.error('Nenhum evento VEVENT válido encontrado neste ficheiro.');
    } catch (error) { toast.error((error as Error).message); }
  };

  const handleConfirmImport = () => {
    if (!importPreview.length) return;
    importPreview.forEach((p) => onAddPracc(p));
    toast.success(`${importPreview.length} pracc(s) importada(s) e sincronizada(s) com o Calendário!`);
    setImportText('');
    setIcsFileCount(0);
    setImportOpen(false);
  };

  const upcoming = useMemo(
    () =>
      praccs
        .filter((p) => (p.status === 'Agendada' || p.status === 'Confirmada') && p.date >= todayIso)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    [praccs, todayIso]
  );

  const nextPracc = upcoming[0] || null;

  const praccStats = useMemo(() => {
    let mapsWon = 0;
    let mapsPlayed = 0;
    const mapCounts: Record<string, number> = {};
    praccs.forEach((p) => {
      p.maps.forEach((m) => {
        if (m.result === 'W' || m.result === 'L' || m.result === 'D') {
          mapsPlayed += 1;
          if (m.result === 'W') mapsWon += 1;
        }
        mapCounts[m.map] = (mapCounts[m.map] || 0) + 1;
      });
    });
    const topMap = Object.entries(mapCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    return {
      upcomingCount: upcoming.length,
      doneCount: praccs.filter((p) => p.status === 'Concluída').length,
      mapWinrate: mapsPlayed ? Math.round((mapsWon / mapsPlayed) * 100) : 0,
      topMap,
    };
  }, [praccs, upcoming.length]);

  const filtered = useMemo(() => {
    return [...praccs]
      .filter((p) => {
        if (filter === 'upcoming') return p.status === 'Agendada' || p.status === 'Confirmada';
        if (filter === 'done') return p.status === 'Concluída' || p.status === 'Cancelada';
        return true;
      })
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  }, [praccs, filter]);

  const openCreateModal = () => {
    setEditingId(null);
    setOpponent('');
    setDate(todayIso);
    setTime('19:00');
    setFormat('Bo2');
    setStatus('Agendada');
    setServer('Madrid / Frankfurt');
    setContact('');
    setTeamGoal('');
    setPostNotes('');
    setMaps([
      { map: 'Ascent', agent: mainAgent, score: '-', result: 'Pendente' },
      { map: 'Haven', agent: mainAgent, score: '-', result: 'Pendente' },
    ]);
    setModalOpen(true);
  };

  const openEditModal = (p: PraccRecord) => {
    setEditingId(p.id);
    setOpponent(p.opponent);
    setDate(p.date);
    setTime(p.time);
    setFormat(p.format);
    setStatus(p.status);
    setServer(p.server || '');
    setContact(p.contact || '');
    setTeamGoal(p.teamGoal);
    setPostNotes(p.postNotes || '');
    setMaps(JSON.parse(JSON.stringify(p.maps)));
    setModalOpen(true);
  };

  const handleFormatChange = (nextFmt: 'Bo1' | 'Bo2' | 'Bo3') => {
    setFormat(nextFmt);
    const targetLen = nextFmt === 'Bo1' ? 1 : nextFmt === 'Bo2' ? 2 : 3;
    setMaps((prev) => {
      const next = [...prev];
      while (next.length < targetLen) {
        next.push({ map: VALORANT_MAPS[next.length % VALORANT_MAPS.length], agent: mainAgent, score: '-', result: 'Pendente' });
      }
      return next.slice(0, targetLen);
    });
  };

  const handleSavePracc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opponent.trim()) {
      toast.error('Indica o nome da equipa adversária.');
      return;
    }
    const existing = editingId ? praccs.find((x) => x.id === editingId) : null;
    const record: PraccRecord = {
      id: editingId || generateId('pr'),
      opponent: opponent.trim(),
      date,
      time,
      format,
      status,
      server: server.trim() || undefined,
      contact: contact.trim() || undefined,
      teamGoal: teamGoal.trim() || 'Foco em comunicação, trades e disciplina de vantagem.',
      postNotes: postNotes.trim() || undefined,
      maps,
      linkedSessionId: existing?.linkedSessionId,
      externalId: existing?.externalId,
      durationMinutes: existing?.durationMinutes,
    };
    if (editingId) {
      onUpdatePracc(record);
      toast.success(`Pracc vs ${record.opponent} atualizada!`);
    } else {
      onAddPracc(record);
      toast.success(`Pracc vs ${record.opponent} agendada e adicionada ao calendário!`);
    }
    setModalOpen(false);
  };

  // Ranked Session Guard logic
  const totalGames = rankedSession.wins + rankedSession.losses;
  const hitLossLimit = rankedSession.consecutiveLosses >= rankedSession.maxConsecutiveLosses;
  const hitGameLimit = totalGames >= rankedSession.maxGames;

  const logRankedGame = (result: 'W' | 'L') => {
    if (!quickRr.trim() || !Number.isFinite(Number(quickRr))) { toast.error('Indica o RR real da partida antes de a registar manualmente.'); return; }
    const absRr = Math.abs(Number(quickRr));
    const delta = result === 'W' ? absRr : -absRr;
    const nowTime = new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    const nextConsecLoss = result === 'L' ? rankedSession.consecutiveLosses + 1 : 0;
    onUpdateRankedSession({
      ...rankedSession,
      active: true,
      wins: rankedSession.wins + (result === 'W' ? 1 : 0),
      losses: rankedSession.losses + (result === 'L' ? 1 : 0),
      rrDelta: rankedSession.rrDelta + delta,
      consecutiveLosses: nextConsecLoss,
      games: [
        { id: generateId('rg'), result, rr: delta, note: quickNote.trim() || undefined, time: nowTime },
        ...rankedSession.games,
      ],
    });
    setQuickNote('');
    if (nextConsecLoss >= rankedSession.maxConsecutiveLosses) {
      toast.error('STOP QUEUE! Atingiste o limite de derrotas seguidas — faz pausa e vê 1 VOD!');
    } else if (result === 'W') {
      toast.success(`Vitória registada (+${absRr} RR)!`);
    } else {
      toast.info(`Derrota registada (-${absRr} RR). Respira fundo antes da próxima.`);
    }
  };

  const resetRankedSession = () => {
    onUpdateRankedSession({
      ...rankedSession,
      active: false,
      wins: 0,
      losses: 0,
      rrDelta: 0,
      consecutiveLosses: 0,
      games: [],
    });
    toast.success('Sessão Ranked encerrada e reposta.');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        {[
          { label: 'Próximas Praccs', val: praccStats.upcomingCount, color: 'text-[#FF4655]', sub: nextPracc ? `Próx: ${formatDatePt(nextPracc.date)} ${nextPracc.time}` : 'Nenhuma agendada' },
          { label: 'Praccs Concluídas', val: praccStats.doneCount, color: 'text-emerald-400', sub: 'Histórico registado' },
          { label: 'Winrate de Mapas', val: `${praccStats.mapWinrate}%`, color: 'text-sky-400', sub: 'Nas praccs jogadas' },
          { label: 'Mapa Mais Jogado', val: praccStats.topMap, color: 'text-amber-300', sub: 'Foco tático atual' },
        ].map((k) => (
          <Card key={k.label} className="p-4">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{k.label}</span>
            <div className={cn('mt-1 font-display text-3xl font-extrabold tabular-nums leading-none', k.color)}>
              {k.val}
            </div>
            <div className="mt-1.5 text-[11px] text-zinc-400">{k.sub}</div>
          </Card>
        ))}
      </div>

      {/* Next Pracc Hero + Ranked Session Guard */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Next Pracc Spotlight */}
        <Card className="xl:col-span-7 border-[#FF4655]/25 bg-gradient-to-br from-[#191520] via-[#131620] to-[#0E1016] flex flex-col justify-between">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6B77]">Próximo Compromisso de Equipa</span>
              <CardTitle className="flex items-center gap-2 mt-0.5 text-2xl">
                <Swords className="h-5 w-5 text-[#FF4655]" />
                {nextPracc ? `vs ${nextPracc.opponent}` : 'Sem Pracc Agendada'}
              </CardTitle>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="h-3.5 w-3.5" /> Importar PRACC / .ics
              </Button>
              <Button size="sm" onClick={openCreateModal}>
                <Plus className="h-4 w-4" /> Agendar Pracc
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {nextPracc ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                  <Badge variant={STATUS_BADGE[nextPracc.status]}>{nextPracc.status}</Badge>
                  <Badge variant="neutral">{nextPracc.format}</Badge>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" /> {formatDatePt(nextPracc.date)}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" /> {nextPracc.time}
                  </span>
                  {nextPracc.server && (
                    <span className="inline-flex items-center gap-1 text-zinc-400">
                      <Globe className="h-3.5 w-3.5" /> {nextPracc.server}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {nextPracc.maps.map((m, i) => (
                    <div key={`${m.map}_${i}`} className="rounded-lg border border-white/10 bg-black/35 px-3 py-1.5 text-xs">
                      <span className="font-bold text-white">{m.map}</span>
                      <span className="text-zinc-500"> · {m.agent}</span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-white/8 bg-black/35 p-3.5 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1">
                    Objetivo Tático da Pracc
                  </span>
                  <p className="text-zinc-200">{nextPracc.teamGoal}</p>
                  {nextPracc.contact && (
                    <p className="mt-1.5 text-[11px] text-zinc-400 inline-flex items-center gap-1">
                      <MessageSquare className="h-3 w-3" /> {nextPracc.contact}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button onClick={onStartScrimWarmup} className="flex-1 min-w-[180px]">
                    <Play className="h-4 w-4 fill-current" /> Iniciar Scrim Warmup (25m)
                  </Button>
                  <Button variant="secondary" onClick={() => openEditModal(nextPracc)}>
                    <Edit3 className="h-4 w-4" /> Editar / Registar Resultado
                  </Button>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-white/12 p-6 text-center space-y-3">
                <p className="text-sm text-zinc-400">Agenda a tua próxima scrim/pracc para sincronizar automaticamente com o calendário e preparar o warmup certo.</p>
                <Button size="sm" onClick={openCreateModal}>
                  <Plus className="h-4 w-4" /> Agendar Primeira Pracc
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Ranked Session Guard (Anti-Tilt Climb Manager) */}
        <Card className={cn('xl:col-span-5', hitLossLimit ? 'border-rose-500/60 bg-rose-950/15' : 'border-sky-400/20')}>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-400">Subir de Rank sem Tilt</span>
              <CardTitle className="flex items-center gap-2 mt-0.5">
                <Target className="h-4 w-4 text-sky-400" /> Sessão Ranked Focada
              </CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={resetRankedSession} className="h-7 text-xs px-2" title="Encerrar e repor sessão">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {hitLossLimit && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/45 bg-rose-500/15 p-3 text-xs text-rose-200 animate-pulse">
                <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <span><strong>STOP QUEUE ATIVADO:</strong> {rankedSession.consecutiveLosses} derrotas seguidas. Fecha a fila, faz 15 min de pausa e revê 1 morte em VOD para proteger o teu RR!</span>
              </div>
            )}
            {!hitLossLimit && hitGameLimit && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Atingiste a meta de {rankedSession.maxGames} jogos focados nesta sessão. Pausa para manter o pico de consistência!</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="rounded-xl border border-white/8 bg-black/35 py-2.5">
                <div className="text-[10px] uppercase text-zinc-500">V / D</div>
                <div className="font-display text-2xl font-extrabold text-white">
                  <span className="text-emerald-400">{rankedSession.wins}</span>–<span className="text-rose-400">{rankedSession.losses}</span>
                </div>
              </div>
              <div className="rounded-xl border border-white/8 bg-black/35 py-2.5">
                <div className="text-[10px] uppercase text-zinc-500">RR Sessão</div>
                <div className={cn('font-display text-2xl font-extrabold', rankedSession.rrDelta >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                  {rankedSession.rrDelta >= 0 ? `+${rankedSession.rrDelta}` : rankedSession.rrDelta}
                </div>
              </div>
              <div className="rounded-xl border border-white/8 bg-black/35 py-2.5">
                <div className="text-[10px] uppercase text-zinc-500">Jogos</div>
                <div className="font-display text-2xl font-extrabold text-sky-300">
                  {totalGames}/{rankedSession.maxGames}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Input
                value={quickRr}
                onChange={(e) => setQuickRr(e.target.value)}
                type="number"
                min={1}
                placeholder="RR"
                className="h-9 text-xs font-mono text-center"
                title="RR ganho ou perdido neste jogo"
              />
              <Button size="sm" variant="emerald" className="h-9" onClick={() => logRankedGame('W')}>
                + Vitória
              </Button>
              <Button size="sm" variant="destructive" className="h-9" onClick={() => logRankedGame('L')}>
                + Derrota
              </Button>
            </div>
            <Input
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder="Nota rápida opcional (ex: Ascent Jett — bom entry)"
              className="h-8 text-xs"
            />

            {rankedSession.games.length === 0 ? (
              <div className="flex items-center justify-between rounded-lg border border-dashed border-white/10 px-3 py-2 text-[11px] text-zinc-400">
                <span>Regra: Warmup → Máx {rankedSession.maxGames} jogos → Stop a {rankedSession.maxConsecutiveLosses}L</span>
                <button onClick={onStartRankedWarmup} className="text-[#FF6B77] font-semibold hover:underline cursor-pointer shrink-0 ml-2">
                  Warmup 15m →
                </button>
              </div>
            ) : (
              <div className="space-y-1 max-h-[120px] overflow-y-auto pr-1">
                {rankedSession.games.map((g) => (
                  <div key={g.id} className="flex items-center justify-between rounded-lg bg-black/30 border border-white/6 px-2.5 py-1.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant={g.result === 'W' ? 'emerald' : 'default'}>{g.result}</Badge>
                      <span className="truncate text-zinc-300">{g.note || 'Partida competitiva'}</span>
                    </div>
                    <span className={cn('font-mono font-bold tabular-nums shrink-0 ml-2', g.rr >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                      {g.rr >= 0 ? `+${g.rr}` : g.rr} RR
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Praccs List */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center justify-between space-y-2 sm:space-y-0">
          <CardTitle className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" /> Agenda & Histórico de Praccs
          </CardTitle>
          <div className="flex rounded-lg border border-white/10 bg-black/30 p-0.5 text-xs">
            {([
              { id: 'all', label: 'Todas' },
              { id: 'upcoming', label: 'Agendadas' },
              { id: 'done', label: 'Concluídas' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'px-3 py-1 rounded-md cursor-pointer transition-colors',
                  filter === tab.id ? 'bg-[#FF4655] text-white' : 'text-zinc-400 hover:text-white'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-500">
              Nenhuma pracc nesta vista.
            </div>
          ) : (
            filtered.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-white/8 bg-black/30 p-4 space-y-3 hover:border-white/18 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-2xl font-bold uppercase text-white leading-none">
                      vs {p.opponent}
                    </span>
                    <Badge variant={STATUS_BADGE[p.status]}>{p.status}</Badge>
                    <Badge variant="neutral">{p.format}</Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-zinc-400 tabular-nums">
                      {formatDatePt(p.date)} · {p.time}
                    </span>
                    <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => openEditModal(p)}>
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2 text-zinc-500 hover:text-rose-400"
                      onClick={() => {
                        onDeletePracc(p.id);
                        toast.info('Pracc removida.');
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Maps Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {p.maps.map((m, idx) => (
                    <div
                      key={`${p.id}_m_${idx}`}
                      className={cn(
                        'flex items-center justify-between rounded-lg border px-3 py-2 text-xs',
                        m.result === 'W'
                          ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                          : m.result === 'L'
                            ? 'border-rose-500/25 bg-rose-500/[0.06]'
                            : 'border-white/8 bg-white/[0.025]'
                      )}
                    >
                      <div>
                        <span className="font-semibold text-white">{m.map}</span>
                        <span className="text-zinc-400"> · {m.agent}</span>
                      </div>
                      <span
                        className={cn(
                          'font-mono font-bold tabular-nums',
                          m.result === 'W' ? 'text-emerald-300' : m.result === 'L' ? 'text-rose-300' : 'text-zinc-400'
                        )}
                      >
                        {m.result === 'Pendente' ? 'Pendente' : `${m.result} ${m.score}`}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="text-xs text-zinc-300">
                  <strong className="text-amber-300">Foco:</strong> {p.teamGoal}
                </div>
                {p.postNotes && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] px-3 py-2 text-xs text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span><strong>Pós-Pracc:</strong> {p.postNotes}</span>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Recommended Daily Balance Strip */}
      <Card className="p-5">
        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-500 mb-1">Estrutura Diária Recomendada</div>
        <h3 className="font-display text-xl font-bold uppercase text-white mb-3">
          Como combinar Treino + Pracc + Ranked sem Burnout
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          {[
            { step: '01', title: 'Warmup & Aim (20–30m)', desc: 'Mobilidade + 1 playlist do teu cofre KovaaK’s (ex.: Sato / Chronicle) + Range/DM.' },
            { step: '02', title: 'Pracc / Scrim (90m)', desc: 'Executa o foco tático combinado com a equipa. Aponta 2 erros recorrentes logo ao terminar.' },
            { step: '03', title: 'Bloco Ranked (2–3 jogos)', desc: 'Usa a Sessão Ranked Focada. Pára se perderes 2 seguidas para proteger o RR e a cabeça.' },
            { step: '04', title: 'Review Rápido (15m)', desc: 'Regista 1 VOD/partida e define a tua Regra de Ouro para o dia seguinte.' },
          ].map((b) => (
            <div key={b.step} className="rounded-xl border border-white/8 bg-black/30 p-3.5 space-y-1">
              <span className="font-mono text-[11px] font-bold text-[#FF6B77]">{b.step}</span>
              <div className="font-semibold text-white">{b.title}</div>
              <p className="text-zinc-400 leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Create / Edit Pracc Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          className="max-w-xl"
          title={editingId ? 'Editar Pracc' : 'Agendar Nova Pracc'}
          description="As novas praccs entram automaticamente no Calendário do Dashboard."
        >
          <form onSubmit={handleSavePracc} className="space-y-3.5">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Adversário *</label>
                <Input value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="Ex: Iberia Five" />
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Estado</label>
                <SelectField value={status} onChange={(e) => setStatus(e.target.value as PraccStatus)}>
                  <option value="Agendada">Agendada</option>
                  <option value="Confirmada">Confirmada</option>
                  <option value="Concluída">Concluída</option>
                  <option value="Cancelada">Cancelada</option>
                </SelectField>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Data</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Hora</label>
                <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Formato</label>
                <SelectField value={format} onChange={(e) => handleFormatChange(e.target.value as 'Bo1' | 'Bo2' | 'Bo3')}>
                  <option value="Bo1">Bo1</option>
                  <option value="Bo2">Bo2</option>
                  <option value="Bo3">Bo3</option>
                </SelectField>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase text-zinc-400 font-semibold block">Mapas, Agente & Resultado</label>
              {maps.map((m, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <SelectField
                    className="col-span-4 h-8 text-xs"
                    value={m.map}
                    onChange={(e) => setMaps((prev) => prev.map((x, i) => (i === idx ? { ...x, map: e.target.value } : x)))}
                  >
                    {VALORANT_MAPS.map((mp) => <option key={mp}>{mp}</option>)}
                  </SelectField>
                  <SelectField
                    className="col-span-3 h-8 text-xs"
                    value={m.agent}
                    onChange={(e) => setMaps((prev) => prev.map((x, i) => (i === idx ? { ...x, agent: e.target.value } : x)))}
                  >
                    {VALORANT_AGENTS.map((a) => <option key={a.name}>{a.name}</option>)}
                  </SelectField>
                  <Input
                    className="col-span-2 h-8 text-xs font-mono text-center px-1"
                    value={m.score}
                    placeholder="13-9"
                    onChange={(e) => setMaps((prev) => prev.map((x, i) => (i === idx ? { ...x, score: e.target.value } : x)))}
                  />
                  <SelectField
                    className="col-span-3 h-8 text-xs"
                    value={m.result}
                    onChange={(e) =>
                      setMaps((prev) => prev.map((x, i) => (i === idx ? { ...x, result: e.target.value as PraccMapResult['result'] } : x)))
                    }
                  >
                    <option value="Pendente">Pendente</option>
                    <option value="W">Vitória</option>
                    <option value="L">Derrota</option>
                    <option value="D">Empate</option>
                  </SelectField>
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Servidor</label>
                <Input value={server} onChange={(e) => setServer(e.target.value)} placeholder="Madrid / Frankfurt" />
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Contacto / Discord</label>
                <Input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Discord do coach/IGL" />
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Objetivo Tático da Pracc</label>
              <Input value={teamGoal} onChange={(e) => setTeamGoal(e.target.value)} placeholder="Ex: Melhorar entradas lentas em A e trades em eco." />
            </div>

            <div>
              <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Notas Pós-Pracc (opcional)</label>
              <Textarea value={postNotes} onChange={(e) => setPostNotes(e.target.value)} placeholder="O que correu bem e o que corrigir no próximo treino?" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
              <Button type="submit">{editingId ? 'Guardar Pracc' : 'Agendar Pracc'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Quick Import PRACC.com / Discord / .ics Modal */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent
          className="max-w-xl"
          title="Importar PRACC.com / Discord / .ics"
          description="Cola a mensagem de confirmação do bot do Discord / email do PRACC.com ou carrega um ficheiro .ics."
        >
          <div className="space-y-3.5">
            <label className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-sky-400/40 bg-sky-400/[0.06] px-4 py-3 text-xs font-semibold text-sky-200 hover:bg-sky-400/12 cursor-pointer transition-colors">
              <Upload className="h-4 w-4" />
              {icsFileCount > 0 ? `${icsFileCount} evento(s) .ics carregado(s)` : 'Carregar ficheiro de calendário (.ics)'}
              <input type="file" accept=".ics,.txt" className="hidden" onChange={handleImportIcsFile} />
            </label>

            <div>
              <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">
                Ou cola o texto do PRACC.com / Discord
              </label>
              <Textarea
                value={importText}
                onChange={(e) => { setImportText(e.target.value); setIcsFileCount(0); }}
                placeholder="Ex: Scrim confirmed vs Iberia Five | 22/12/2026 21:00 | Maps: Lotus, Ascent | Bo2 | Server: Madrid"
                className="min-h-[96px] text-xs font-mono"
              />
            </div>

            {importPreview.length > 0 && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Pré-visualização ({importPreview.length} pracc{importPreview.length > 1 ? 's' : ''})
                </div>
                {importPreview.slice(0, 4).map((p) => (
                  <div key={p.id} className="rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-white">vs {p.opponent}</strong>
                      <span className="text-zinc-400"> · {p.format} · {p.maps.map((m) => m.map).join(', ')}</span>
                    </div>
                    <span className="font-mono text-emerald-300">{formatDatePt(p.date)} {p.time}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setImportOpen(false)}>Cancelar</Button>
              <Button onClick={handleConfirmImport} disabled={importPreview.length === 0}>
                <CheckCircle2 className="h-4 w-4" /> Importar e Agendar ({importPreview.length})
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
