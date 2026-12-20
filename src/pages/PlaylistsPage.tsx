import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  Check,
  Star,
  Search,
  ExternalLink,
  Calendar,
  Flame,
  Plus,
  CheckCircle2,
  Users,
  Crosshair,
  Moon,
  Sparkles,
  Info,
} from 'lucide-react';
import { PRO_PLAYLISTS, type PlaylistCategory, type ProPlaylist } from '@/data/proPlaylists';
import type { PlayerProfile } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, SelectField } from '@/components/ui/controls';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface PlaylistsPageProps {
  profile: PlayerProfile;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onAddToCustomWarmup: (playlist: ProPlaylist) => void;
  onLogPlaylistDone: (playlist: ProPlaylist, minutes: number) => void;
}

const CAT_META: Record<PlaylistCategory, { label: string; variant: 'default' | 'cyan' | 'amber' | 'gold' | 'emerald' | 'neutral' }> = {
  warmup: { label: 'Warmup', variant: 'default' },
  routine: { label: 'Rotina', variant: 'cyan' },
  weekly: { label: 'Semanal Sato', variant: 'gold' },
  flicks: { label: 'Flicks', variant: 'amber' },
  micro: { label: 'Microajustes', variant: 'emerald' },
  sleep: { label: 'Pré-Sono', variant: 'neutral' },
};

const WEEKDAY_PT = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function PlaylistsPage({
  profile,
  favorites,
  onToggleFavorite,
  onAddToCustomWarmup,
  onLogPlaylistDone,
}: PlaylistsPageProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | 'favorites' | PlaylistCategory | 'aim_focus'>('all');
  const [proFilter, setProFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'default' | 'closest_edpi' | 'edpi_asc' | 'edpi_desc' | 'name'>('default');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const myEdpi = Math.round(profile.dpi * profile.sensitivity);
  const todayWeekday = new Date().getDay(); // 0=Sun..6=Sat

  // Compute shared share codes across multiple pros
  const sharedMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const p of PRO_PLAYLISTS) {
      if (!map[p.code]) map[p.code] = [];
      if (!map[p.code].includes(p.pro)) map[p.code].push(p.pro);
    }
    return map;
  }, []);

  const popularShared = useMemo(() => {
    return Object.entries(sharedMap)
      .filter(([, pros]) => pros.length > 1)
      .sort((a, b) => b[1].length - a[1].length)
      .map(([code, pros]) => ({ code, pros }));
  }, [sharedMap]);

  const prosList = useMemo(
    () => Array.from(new Set(PRO_PLAYLISTS.map((p) => p.pro))).sort((a, b) => a.localeCompare(b)),
    []
  );

  const satoWeekly = useMemo(
    () => PRO_PLAYLISTS.filter((p) => p.category === 'weekly').sort((a, b) => ((a.weekday ?? 7) === 0 ? 7 : a.weekday!) - ((b.weekday ?? 7) === 0 ? 7 : b.weekday!)),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = PRO_PLAYLISTS.filter((p) => {
      if (catFilter === 'favorites' && !favorites.includes(p.id)) return false;
      if (catFilter === 'aim_focus' && p.category !== 'flicks' && p.category !== 'micro') return false;
      if (catFilter !== 'all' && catFilter !== 'favorites' && catFilter !== 'aim_focus' && p.category !== catFilter) return false;
      if (proFilter !== 'all' && p.pro !== proFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.pro.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'closest_edpi') {
      list = [...list].sort((a, b) => Math.abs(a.edpi - myEdpi) - Math.abs(b.edpi - myEdpi));
    } else if (sortBy === 'edpi_asc') {
      list = [...list].sort((a, b) => a.edpi - b.edpi);
    } else if (sortBy === 'edpi_desc') {
      list = [...list].sort((a, b) => b.edpi - a.edpi);
    } else if (sortBy === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [query, catFilter, proFilter, sortBy, favorites, myEdpi]);

  const handleCopy = async (code: string, keyId: string, label: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Código de ${label} copiado! Cola em KovaaK’s → Online Playlists → Import Share Code.`);
    } catch {
      toast.info(`Share Code: ${code}`);
    }
    setCopiedId(keyId);
    window.setTimeout(() => setCopiedId((prev) => (prev === keyId ? null : prev)), 1800);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[#FF4655]/25 bg-gradient-to-br from-[#191520] via-[#12151E] to-[#0D0F14] p-5 sm:p-6">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full opacity-20 blur-3xl"
          style={{ background: 'radial-gradient(circle, #FF4655 0%, transparent 70%)' }}
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">Importado do teu PDF</Badge>
              <Badge variant="cyan">{PRO_PLAYLISTS.length} Playlists Únicas</Badge>
              <Badge variant="gold">{prosList.length} Pros</Badge>
              {favorites.length > 0 && <Badge variant="emerald">★ {favorites.length} Favoritas</Badge>}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-none">
              Cofre de Playlists dos Pros
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-2xl">
              Todas as tuas rotinas KovaaK’s (Sato, Alfajer, Chronicle, Karon, Zekken, Something, Kaajak, Oxy, Jingg, Cryo e mais) com comparação automática ao teu <strong className="text-white font-mono">eDPI ({myEdpi})</strong>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href="steam://rungameid/824270"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#FF4655] px-4 text-xs sm:text-sm font-semibold text-white hover:bg-[#E63946] transition-colors shadow-[0_6px_20px_-6px_rgba(255,70,85,0.6)]"
            >
              <ExternalLink className="h-4 w-4" /> Abrir KovaaK’s (Steam)
            </a>
            <Button
              variant="secondary"
              size="sm"
              className="h-10"
              onClick={() => setSortBy('closest_edpi')}
            >
              <Crosshair className="h-4 w-4 text-sky-400" /> Perto do meu eDPI
            </Button>
          </div>
        </div>
        <div className="relative mt-4 flex items-start gap-2 rounded-lg border border-white/8 bg-black/30 px-3 py-2 text-[11px] text-zinc-400">
          <Info className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
          <span>
            No KovaaK’s: vai a <strong className="text-zinc-200">Online Playlists → Import Share Code</strong> e cola qualquer código copiado abaixo. (Nota: 1 entrada duplicada de <em>Bao</em> no PDF foi consolidada automaticamente; os 3 códigos diferentes de <em>Darkkkkkk</em> estão preservados.)
          </span>
        </div>
      </div>

      {/* Sato Weekly Highlight Strip */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-400">Destaque Semanal</span>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-amber-400" /> Rotina Semanal do Sato — Hoje é {WEEKDAY_PT[todayWeekday]}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {satoWeekly.map((p) => {
              const isToday = p.weekday === todayWeekday;
              const isCopied = copiedId === `w_${p.id}`;
              return (
                <button
                  key={p.id}
                  onClick={() => handleCopy(p.code, `w_${p.id}`, p.name)}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-all cursor-pointer',
                    isToday
                      ? 'border-[#FF4655] bg-[#FF4655]/18 shadow-[0_0_20px_rgba(255,70,85,0.2)]'
                      : 'border-white/8 bg-black/30 hover:border-white/20'
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className={cn('text-[10px] font-bold uppercase tracking-wider', isToday ? 'text-[#FF6B77]' : 'text-zinc-400')}>
                      {p.weekday !== null ? WEEKDAY_PT[p.weekday].slice(0, 3) : p.name}
                    </span>
                    {isToday && <span className="h-2 w-2 rounded-full bg-[#FF4655] animate-pulse" />}
                  </div>
                  <div className="text-xs font-semibold text-white truncate w-full">{p.name.replace(/^Sato \d+\s*/, '')}</div>
                  <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-zinc-400">
                    {isCopied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{isCopied ? 'Copiado!' : 'Copiar'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Most Popular Shared Codes Across Multiple Pros */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {popularShared.map((item) => (
          <button
            key={item.code}
            onClick={() => handleCopy(item.code, `pop_${item.code}`, item.pros.join(' / '))}
            className="flex flex-col gap-1.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-3.5 text-left hover:border-amber-400/45 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Users className="h-3 w-3" /> Partilhada por {item.pros.length} pros
              </span>
              {copiedId === `pop_${item.code}` ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-zinc-400" />
              )}
            </div>
            <div className="text-xs font-semibold text-white">{item.pros.join(' · ')}</div>
            <code className="font-mono text-[10px] text-zinc-400 truncate w-full">{item.code}</code>
          </button>
        ))}
      </div>

      {/* Filters Toolbar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar pro, rotina ou share code (ex: Alfajer, Zekken, Micro, KovaaKs...)..."
              className="pl-9"
            />
          </div>
          <SelectField value={proFilter} onChange={(e) => setProFilter(e.target.value)} className="md:w-48">
            <option value="all">Todos os pros ({prosList.length})</option>
            {prosList.map((pr) => (
              <option key={pr} value={pr}>{pr}</option>
            ))}
          </SelectField>
          <SelectField value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="md:w-52">
            <option value="default">Ordenar: Lista Original</option>
            <option value="closest_edpi">Mais perto do meu eDPI ({myEdpi})</option>
            <option value="edpi_asc">Menor eDPI → Maior</option>
            <option value="edpi_desc">Maior eDPI → Menor</option>
            <option value="name">Nome (A → Z)</option>
          </SelectField>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Todas (${PRO_PLAYLISTS.length})`, icon: Sparkles },
            { id: 'favorites', label: `Favoritas (${favorites.length})`, icon: Star },
            { id: 'warmup', label: 'Warmup', icon: Flame },
            { id: 'routine', label: 'Rotinas', icon: Crosshair },
            { id: 'weekly', label: 'Semanal Sato', icon: Calendar },
            { id: 'aim_focus', label: 'Flicks & Micro', icon: Crosshair },
            { id: 'sleep', label: 'Pré-Sono', icon: Moon },
          ].map((chip) => {
            const Icon = chip.icon;
            const active = catFilter === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setCatFilter(chip.id as typeof catFilter)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-[#FF4655] bg-[#FF4655]/20 text-white'
                    : 'border-white/8 bg-black/30 text-zinc-400 hover:text-zinc-200 hover:border-white/20'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {chip.label}
              </button>
            );
          })}
          <span className="ml-auto text-[11px] font-mono text-zinc-500 tabular-nums">
            A mostrar {filtered.length} / {PRO_PLAYLISTS.length}
          </span>
        </div>
      </Card>

      {/* Playlist Cards Grid */}
      {filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-zinc-500">
          Nenhuma playlist corresponde a este filtro.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filtered.map((p) => {
            const meta = CAT_META[p.category];
            const isFav = favorites.includes(p.id);
            const isCopied = copiedId === p.id;
            const sharedCount = sharedMap[p.code]?.length || 1;
            const edpiDiff = p.edpi - myEdpi;
            const isCloseEdpi = Math.abs(edpiDiff) <= 35;
            const cm360 = p.edpi > 0 ? ((360 / (0.07 * p.edpi)) * 2.54).toFixed(1) : '—';
            const unusualDpi = p.dpi > 3200;

            return (
              <Card key={p.id} className="esports-card-hover p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        {sharedCount > 1 && <Badge variant="gold">{sharedCount}x pros</Badge>}
                        {isCloseEdpi && (
                          <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                            ≈ Tua Sens
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white truncate">
                        {p.name}
                      </h3>
                    </div>
                    <button
                      onClick={() => onToggleFavorite(p.id)}
                      className={cn(
                        'rounded-lg p-1.5 transition-colors cursor-pointer shrink-0',
                        isFav ? 'text-amber-400 bg-amber-400/10' : 'text-zinc-500 hover:text-amber-300 hover:bg-white/5'
                      )}
                      aria-label={isFav ? 'Remover dos favoritos' : 'Guardar nos favoritos'}
                    >
                      <Star className={cn('h-4 w-4', isFav && 'fill-current')} />
                    </button>
                  </div>

                  {/* Share code box */}
                  <button
                    onClick={() => handleCopy(p.code, p.id, p.name)}
                    className="group w-full flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-left hover:border-[#FF4655]/50 transition-colors cursor-pointer"
                    title="Clica para copiar o Share Code"
                  >
                    <code className="font-mono text-[11px] text-zinc-200 truncate">{p.code}</code>
                    {isCopied ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 shrink-0">
                        <Check className="h-3.5 w-3.5" /> OK
                      </span>
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-zinc-500 group-hover:text-[#FF4655] shrink-0" />
                    )}
                  </button>

                  {/* Sens / DPI / eDPI / cm360 */}
                  <div className="grid grid-cols-4 gap-1.5 text-center tabular-nums">
                    <div className="rounded-lg bg-white/[0.03] border border-white/6 py-1.5">
                      <div className="text-[9px] uppercase text-zinc-500">Sens</div>
                      <div className="font-mono text-xs font-semibold text-white">{p.sens}</div>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] border border-white/6 py-1.5" title={unusualDpi ? 'Valor exato indicado no teu PDF: 8600 DPI' : undefined}>
                      <div className="text-[9px] uppercase text-zinc-500">DPI</div>
                      <div className={cn('font-mono text-xs font-semibold', unusualDpi ? 'text-amber-300' : 'text-white')}>
                        {p.dpi}{unusualDpi ? '*' : ''}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] border border-white/6 py-1.5">
                      <div className="text-[9px] uppercase text-zinc-500">eDPI</div>
                      <div className="font-mono text-xs font-bold text-[#FF6B77]">{p.edpi}</div>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] border border-white/6 py-1.5">
                      <div className="text-[9px] uppercase text-zinc-500">cm/360</div>
                      <div className="font-mono text-xs font-semibold text-sky-300">{cm360}</div>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1 h-8 text-[11px]"
                    onClick={() => onAddToCustomWarmup(p)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Custom Warmup
                  </Button>
                  <Button
                    size="sm"
                    variant="emerald"
                    className="flex-1 h-8 text-[11px]"
                    onClick={() => onLogPlaylistDone(p, p.category === 'warmup' ? 15 : 25)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Feita ({p.category === 'warmup' ? '15m' : '25m'})
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
