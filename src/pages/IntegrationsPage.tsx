import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  RefreshCw,
  Upload,
  FolderOpen,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Crosshair,
  ShieldCheck,
  Radio,
  Plus,
  Trash2,
  Sparkles,
  Copy,
  Info,
} from 'lucide-react';
import type {
  IntegrationsConfig,
  KovaaksBenchmark,
  KovaaksRunRecord,
  LiveValorantStats,
  PlayerProfile,
  RealMatchRecord,
  VodReview,
} from '@/types';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, SelectField } from '@/components/ui/controls';
import { cn, formatDatePt, generateId } from '@/lib/utils';
import {
  fetchKovaaksOnlineScores,
  fetchValorantLiveData,
  getTrackerGgUrl,
  mergeKovaaksRunsIntoBenchmarks,
  parseKovaaksCsvText,
} from '@/lib/integrations';
import { toast } from 'sonner';

interface IntegrationsPageProps {
  profile: PlayerProfile;
  integrations: IntegrationsConfig;
  liveValorant: LiveValorantStats | null;
  benchmarks: KovaaksBenchmark[];
  kovaaksRuns: KovaaksRunRecord[];
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onUpdateIntegrations: (patch: Partial<IntegrationsConfig>) => void;
  onApplyValorantStats: (stats: LiveValorantStats) => void;
  onApplyKovaaksImport: (benchmarks: KovaaksBenchmark[], runs: KovaaksRunRecord[]) => void;
  onImportMatchToVod: (vod: VodReview) => void;
  onClearDemoData: () => void;
}

const DEFAULT_KOVAAKS_PATH = 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\FPSAimTrainer\\FPSAimTrainer\\stats';

export function IntegrationsPage({
  profile,
  integrations,
  liveValorant,
  benchmarks,
  kovaaksRuns,
  onUpdateProfile,
  onUpdateIntegrations,
  onApplyValorantStats,
  onApplyKovaaksImport,
  onImportMatchToVod,
  onClearDemoData,
}: IntegrationsPageProps) {
  const [riotInput, setRiotInput] = useState(profile.riotId);
  const [regionInput, setRegionInput] = useState<PlayerProfile['region']>(profile.region);
  const [apiKeyInput, setApiKeyInput] = useState(integrations.henrikApiKey);
  const [proxyInput, setProxyInput] = useState(integrations.proxyUrl);
  const [kvUserInput, setKvUserInput] = useState(integrations.kovaaksUsername);

  const [valLoading, setValLoading] = useState(false);
  const [valError, setValError] = useState<string | null>(null);

  const [kvLoading, setKvLoading] = useState(false);
  const [kvMessage, setKvMessage] = useState<{ type: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<string>('all');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const trackerUrl = getTrackerGgUrl(riotInput || profile.riotId);

  const handleValorantSync = async () => {
    setValError(null);
    setValLoading(true);
    const updatedCfg: IntegrationsConfig = {
      ...integrations,
      henrikApiKey: '',
      proxyUrl: proxyInput.trim(),
    };
    onUpdateIntegrations({
      henrikApiKey: apiKeyInput.trim(),
      proxyUrl: proxyInput.trim(),
    });
    onUpdateProfile({ riotId: riotInput.trim(), region: regionInput });

    const res = await fetchValorantLiveData(riotInput.trim(), regionInput, updatedCfg);
    setValLoading(false);

    if (res.error) {
      setValError(res.error);
      toast.error(res.error);
      return;
    }
    if (res.stats) {
      onApplyValorantStats(res.stats);
      toast.success(`Dados reais obtidos! ${res.stats.currentRank} · ${res.stats.currentRr} RR`);
    }
  };

  const processCsvFiles = async (fileList: FileList | File[]) => {
    const csvFiles = Array.from(fileList).filter((f) => f.name.toLowerCase().endsWith('.csv'));
    if (csvFiles.length === 0) {
      setKvMessage({ type: 'err', text: 'Nenhum ficheiro .csv encontrado. Seleciona os ficheiros ou a pasta stats do KovaaK’s.' });
      return;
    }
    setKvLoading(true);
    setKvMessage(null);
    const parsed: KovaaksRunRecord[] = [];
    for (const file of csvFiles) {
      try {
        const text = await file.text();
        const run = parseKovaaksCsvText(file.name, text);
        if (run) parsed.push(run);
      } catch {
        // skip unreadable file
      }
    }
    if (parsed.length === 0) {
      setKvLoading(false);
      setKvMessage({ type: 'err', text: `Lidos ${csvFiles.length} ficheiro(s), mas nenhum tinha o formato Stats.csv do KovaaK’s.` });
      return;
    }
    const merged = mergeKovaaksRunsIntoBenchmarks(benchmarks, kovaaksRuns, parsed);
    onApplyKovaaksImport(merged.benchmarks, merged.runs);
    onUpdateIntegrations({ lastKovaaksSync: new Date().toISOString(), dataMode: 'live' });
    setKvLoading(false);
    const msg = `Importados ${parsed.length} ficheiros CSV (${merged.addedRuns} novos runs). ${merged.updatedBenchmarks} benchmarks atualizados!`;
    setKvMessage({ type: 'ok', text: msg });
    toast.success(msg);
  };

  const handleKovaaksApiSync = async () => {
    setKvMessage(null);
    setKvLoading(true);
    onUpdateIntegrations({ kovaaksUsername: kvUserInput.trim(), proxyUrl: proxyInput.trim() });
    const scenarioNames = benchmarks.map((b) => b.scenario);
    const { runs, errors } = await fetchKovaaksOnlineScores(kvUserInput.trim(), scenarioNames, proxyInput.trim());
    setKvLoading(false);

    if (runs.length > 0) {
      const merged = mergeKovaaksRunsIntoBenchmarks(benchmarks, kovaaksRuns, runs);
      onApplyKovaaksImport(merged.benchmarks, merged.runs);
      onUpdateIntegrations({ lastKovaaksSync: new Date().toISOString(), dataMode: 'live' });
      const msg = `API KovaaK’s: ${merged.addedRuns} novos scores importados (${merged.updatedBenchmarks} cenários atualizados)!`;
      setKvMessage({ type: 'ok', text: msg });
      toast.success(msg);
    } else if (errors.length > 0) {
      setKvMessage({
        type: 'err',
        text: `Não foi possível obter via API (${errors[0]}). Dica: usa a importação da pasta CSV do KovaaK’s acima — é 100% real e instantânea!`,
      });
    } else {
      setKvMessage({ type: 'info', text: 'Nenhum score encontrado para esse username nos cenários atuais.' });
    }
  };

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(DEFAULT_KOVAAKS_PATH);
      toast.success('Caminho da pasta stats copiado!');
    } catch {
      toast.info(DEFAULT_KOVAAKS_PATH);
    }
  };

  const handleSendMatchToVod = (m: RealMatchRecord) => {
    const vod: VodReview = {
      id: `vod_${m.matchId}`,
      matchDate: m.date,
      map: m.map,
      agent: m.agent,
      result: m.result,
      score: m.score,
      kills: m.kills,
      deaths: m.deaths,
      assists: m.assists,
      hsPct: m.hsPct,
      acs: m.acs,
      rrDelta: m.rrDelta,
      mistakes: m.result === 'L' ? ['Posicionamento'] : ['Timing / Rotações'],
      notes: `Importado automaticamente da partida competitiva (${m.date}). Adiciona aqui as tuas notas após rever o VOD.`,
      actionRule: 'Revê as primeiras 3 mortes e escreve o ajuste principal.',
    };
    onImportMatchToVod(vod);
    toast.success(`Partida em ${m.map} (${m.score}) enviada para VOD Review!`);
  };

  const availableScenarios = useMemo(() => {
    return Array.from(new Set(kovaaksRuns.map((r) => r.scenario))).sort();
  }, [kovaaksRuns]);

  const activeChartScenario = selectedScenario === 'all' ? availableScenarios[0] : selectedScenario;

  const kvChartData = useMemo(() => {
    if (!activeChartScenario) return [];
    return kovaaksRuns
      .filter((r) => r.scenario === activeChartScenario)
      .slice(0, 30)
      .reverse()
      .map((r) => ({
        data: r.playedAt.slice(5, 16),
        score: r.score,
        acc: r.accuracyPct,
      }));
  }, [kovaaksRuns, activeChartScenario]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      {/* Mode Status Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-r from-[#161924] via-[#12141C] to-[#11131A] p-5">
        <div className="flex items-start gap-3.5">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border',
              integrations.dataMode === 'live'
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-amber-400/15 border-amber-400/35 text-amber-300'
            )}
          >
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-extrabold uppercase text-white leading-none">
                Central de Dados Reais
              </h2>
              <Badge variant={integrations.dataMode === 'live' ? 'emerald' : 'gold'}>
                {integrations.dataMode === 'live' ? 'A usar Dados Reais' : 'Modo Exemplo Inicial'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-zinc-400 max-w-2xl">
              Liga a tua conta Valorant (via HenrikDev API — o Tracker.gg bloqueia pedidos diretos do browser) e importa os teus scores reais do <strong>KovaaK’s</strong> diretamente da pasta <code className="font-mono text-zinc-200">stats/*.csv</code> ou pelo backend público, sem garantias de histórico completo.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href={trackerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/12 bg-white/5 px-3.5 text-xs font-semibold text-zinc-100 hover:border-[#FF4655]/50 hover:text-white transition-colors"
          >
            Abrir Tracker.gg <ExternalLink className="h-3.5 w-3.5 text-[#FF4655]" />
          </a>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              if (!window.confirm('Esta ação limpa sessões, histórico e reviews locais. Exporta primeiro um backup. Continuar?')) return;
              onClearDemoData();
              toast.success('Dados de exemplo limpos! Pronto para os teus dados reais.');
            }}
          >
            <Trash2 className="h-3.5 w-3.5" /> Limpar Exemplo
          </Button>
        </div>
      </div>

      {/* Two Integration Engines Side by Side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* 1. VALORANT LIVE (HenrikDev API) */}
        <Card className="border-[#FF4655]/25">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6B77]">RR · Rank · Partidas</span>
              <CardTitle className="flex items-center gap-2 mt-0.5">
                <ShieldCheck className="h-4 w-4 text-[#FF4655]" /> Valorant Live Sync
              </CardTitle>
            </div>
            {integrations.lastValorantSync && (
              <Badge variant="emerald">
                Sync {new Date(integrations.lastValorantSync).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-white/8 bg-black/35 p-3 text-[11px] text-zinc-300 space-y-1 leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-white">
                <Info className="h-3.5 w-3.5 text-sky-400 shrink-0" /> Como obter a tua chave gratuita em 1 minuto:
              </div>
              <p className="text-zinc-400">
                1. O site <strong>Tracker.gg</strong> não tem API pública para apps externas (VALORANT não está disponível na API pública). A alternativa real usada pela comunidade é a <strong>HenrikDev API</strong> (<a href="https://docs.henrikdev.xyz" target="_blank" rel="noreferrer" className="text-[#FF6B77] hover:underline">docs.henrikdev.xyz</a>).
              </p>
              <p className="text-zinc-400">
                2. Gera uma <strong>Basic Key gratuita</strong> no dashboard/Discord da HenrikDev, guarda em Supabase Secrets como HENRIK_API_KEY; configura o URL da Edge Function abaixo com o teu Riot ID e clica em <strong>Sincronizar Agora</strong>.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">O teu Riot ID</label>
                <Input
                  value={riotInput}
                  onChange={(e) => setRiotInput(e.target.value)}
                  placeholder="TeuNome#EUW"
                  className="font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Região</label>
                <SelectField value={regionInput} onChange={(e) => setRegionInput(e.target.value as PlayerProfile['region'])}>
                  {['EU', 'NA', 'BR', 'AP', 'KR'].map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </SelectField>
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">
                HenrikDev API Key (apenas no servidor)
              </label>
              <Input
                type="password"
                value="Configurada exclusivamente em Supabase Secrets" disabled
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="HDEV-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">
                Supabase Edge Function URL (obrigatório para VALORANT)
              </label>
              <Input
                value={proxyInput}
                onChange={(e) => setProxyInput(e.target.value)}
                placeholder="https://teu-projeto.supabase.co/functions/v1/sync-proxy"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-2 text-sm"><Button variant="outline" onClick={async () => { if (!('Notification' in window)) { toast.error('Notificações não suportadas neste browser.'); return; } const permission = await Notification.requestPermission(); onUpdateIntegrations({ notificationsEnabled: permission === 'granted' }); }}>Ativar lembretes de pracc (app aberta)</Button><label className="flex gap-2"><input type="checkbox" checked={integrations.autoSyncOnLoad} onChange={e => onUpdateIntegrations({ autoSyncOnLoad: e.target.checked })} /> Sincronizar ao abrir e periodicamente</label><label className="flex gap-2"><input type="checkbox" checked={!!integrations.autoSaveCloud} onChange={e => onUpdateIntegrations({ autoSaveCloud: e.target.checked })} /> Guardar alterações automaticamente no Supabase (restaura primeiro o backup cloud ao mudar de dispositivo)</label><label>Intervalo (minutos, mínimo 5)<Input type="number" min="5" max="1440" value={integrations.syncIntervalMinutes || 15} onChange={e => onUpdateIntegrations({ syncIntervalMinutes: Math.max(5, Math.min(1440, +e.target.value || 15)) })} /></label></div>
            <Button onClick={handleValorantSync} disabled={valLoading} className="w-full h-10">
              <RefreshCw className={cn('h-4 w-4', valLoading && 'animate-spin')} />
              {valLoading ? 'A obter RR e partidas reais...' : 'Sincronizar RR & Stats do Valorant'}
            </Button>

            {valError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{valError}</span>
              </div>
            )}

            {liveValorant && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {liveValorant.rankIconUrl ? (
                      <img src={liveValorant.rankIconUrl} alt={liveValorant.currentRank} className="h-10 w-10 object-contain" />
                    ) : (
                      <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                    )}
                    <div>
                      <div className="font-display text-2xl font-extrabold uppercase text-white leading-none">
                        {liveValorant.currentRank} · {liveValorant.currentRr} RR
                      </div>
                      <div className="text-[11px] text-emerald-300 mt-0.5">
                        Peak: {liveValorant.peakRank}
                        {liveValorant.lastRrDelta !== null && (
                          <> · Último jogo: <strong>{liveValorant.lastRrDelta >= 0 ? `+${liveValorant.lastRrDelta}` : liveValorant.lastRrDelta} RR</strong></>
                        )}
                      </div>
                    </div>
                  </div>
                  <Badge variant="emerald">Live</Badge>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { l: 'WR (10j)', v: `${liveValorant.winRatePct}%` },
                    { l: 'K/D', v: liveValorant.kdRatio.toFixed(2) },
                    { l: 'HS%', v: `${liveValorant.hsPct}%` },
                    { l: 'ACS', v: String(liveValorant.avgAcs) },
                  ].map((s) => (
                    <div key={s.l} className="rounded-lg bg-black/35 py-2 border border-white/6">
                      <div className="text-[9px] uppercase text-zinc-400">{s.l}</div>
                      <div className="font-mono text-sm font-bold text-white tabular-nums">{s.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. KOVAAK'S REAL DATA (CSV Folder + Web API) */}
        <Card className="border-sky-400/25">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-400">Highscores · Accuracy · Runs</span>
              <CardTitle className="flex items-center gap-2 mt-0.5">
                <Crosshair className="h-4 w-4 text-sky-400" /> KovaaK’s Aim Data
              </CardTitle>
            </div>
            <Badge variant={kovaaksRuns.length > 0 ? 'cyan' : 'neutral'}>
              {kovaaksRuns.length} runs lidos
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Drag & Drop / Folder Upload */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                if (e.dataTransfer.files?.length) {
                  processCsvFiles(e.dataTransfer.files);
                }
              }}
              className={cn(
                'rounded-xl border-2 border-dashed p-5 text-center transition-all',
                dragActive
                  ? 'border-sky-400 bg-sky-400/15'
                  : 'border-white/15 bg-black/30 hover:border-sky-400/50'
              )}
            >
              <Upload className="h-8 w-8 mx-auto text-sky-400 mb-2" />
              <div className="font-display text-lg font-bold uppercase text-white">
                Importar Pasta Stats.csv do KovaaK’s
              </div>
              <p className="mt-1 text-xs text-zinc-400 max-w-md mx-auto">
                100% real, zero API key e zero CORS. Arrasta os ficheiros <code className="font-mono text-zinc-200">.csv</code> para aqui ou seleciona diretamente a pasta <code className="font-mono text-zinc-200">stats</code> do jogo.
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <Button size="sm" onClick={() => folderInputRef.current?.click()} disabled={kvLoading}>
                  <FolderOpen className="h-4 w-4" /> Selecionar Pasta stats
                </Button>
                <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={kvLoading}>
                  <Upload className="h-4 w-4" /> Escolher CSVs
                </Button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                multiple
                className="hidden"
                onChange={(e) => e.target.files && processCsvFiles(e.target.files)}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                webkitdirectory="true"
                className="hidden"
                onChange={(e) => e.target.files && processCsvFiles(e.target.files)}
              />

              <button
                onClick={handleCopyPath}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-white/8 bg-black/40 px-2.5 py-1 font-mono text-[10px] text-zinc-400 hover:text-white cursor-pointer"
                title="Copiar caminho padrão da Steam"
              >
                <Copy className="h-3 w-3 shrink-0" />
                <span className="truncate max-w-[260px] sm:max-w-full">{DEFAULT_KOVAAKS_PATH}</span>
              </button>
            </div>

            {/* Online KovaaK's API */}
            <div className="rounded-xl border border-white/8 bg-black/25 p-3.5 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                Ou sincronizar via API pública (últimos 10 runs/cenário)
              </div>
              <div className="flex gap-2">
                <Input
                  value={kvUserInput}
                  onChange={(e) => setKvUserInput(e.target.value)}
                  placeholder="O teu username no kovaaks.com"
                  className="h-9 text-xs"
                />
                <Button size="sm" variant="secondary" className="h-9 shrink-0" onClick={handleKovaaksApiSync} disabled={kvLoading}>
                  <RefreshCw className={cn('h-3.5 w-3.5', kvLoading && 'animate-spin')} /> Sync API
                </Button>
              </div>
              <p className="text-[11px] text-emerald-300/90 leading-snug">
                <strong>Histórico permanente:</strong> mesmo que a API só devolva os últimos 10 runs por cenário, cada sincronização guarda e acumula automaticamente todos os runs novos (sem duplicar) em <code className="font-mono">localStorage</code> — até 5.000 runs — e no Supabase (<code className="font-mono">kovaaks_runs</code>) quando ligado.
              </p>
            </div>

            {kvMessage && (
              <div
                className={cn(
                  'flex items-start gap-2 rounded-lg border p-3 text-xs',
                  kvMessage.type === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : kvMessage.type === 'err'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                      : 'border-sky-400/30 bg-sky-400/10 text-sky-200'
                )}
              >
                {kvMessage.type === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                )}
                <span>{kvMessage.text}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Real Matches Table (when synced from HenrikDev) */}
      {liveValorant && liveValorant.lastMatches.length > 0 && (
        <Card>
          <CardHeader>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6B77]">Competitivo Live</span>
            <CardTitle>Últimas Partidas Reais (Clica para enviar para VOD Review)</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-zinc-500">
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 px-2">Mapa</th>
                  <th className="py-2 px-2">Agente</th>
                  <th className="py-2 px-2">Resultado</th>
                  <th className="py-2 px-2">K / D / A</th>
                  <th className="py-2 px-2">HS%</th>
                  <th className="py-2 px-2">ACS</th>
                  <th className="py-2 px-2">RR</th>
                  <th className="py-2 pl-2 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6 tabular-nums">
                {liveValorant.lastMatches.map((m) => (
                  <tr key={m.matchId} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 pr-3 text-zinc-400">{formatDatePt(m.date)}</td>
                    <td className="py-2.5 px-2 font-semibold text-white">{m.map}</td>
                    <td className="py-2.5 px-2 text-zinc-300">{m.agent}</td>
                    <td className="py-2.5 px-2">
                      <Badge variant={m.result === 'W' ? 'emerald' : m.result === 'L' ? 'default' : 'neutral'}>
                        {m.result} {m.score}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-2 font-mono text-zinc-200">{m.kills}/{m.deaths}/{m.assists}</td>
                    <td className="py-2.5 px-2 font-mono text-sky-300">{m.hsPct}%</td>
                    <td className="py-2.5 px-2 font-mono text-amber-300">{m.acs}</td>
                    <td className={cn('py-2.5 px-2 font-mono font-bold', m.rrDelta >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                      {m.rrAvailable === false ? 'N/D' : m.rrDelta >= 0 ? `+${m.rrDelta}` : m.rrDelta}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <Button size="sm" variant="ghost" className="h-7 text-[11px]" onClick={() => handleSendMatchToVod(m)}>
                        <Plus className="h-3 w-3" /> VOD
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* KovaaK's Imported Runs Evolution Chart */}
      {kovaaksRuns.length > 0 && (
        <Card>
          <CardHeader className="flex-col sm:flex-row sm:items-center justify-between space-y-2 sm:space-y-0">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-sky-400">Histórico Real Importado</span>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-400" /> Evolução KovaaK’s por Cenário
              </CardTitle>
            </div>
            <SelectField
              value={activeChartScenario || ''}
              onChange={(e) => setSelectedScenario(e.target.value)}
              className="w-full sm:w-72 h-8 text-xs"
            >
              {availableScenarios.map((sc) => (
                <option key={sc} value={sc}>{sc}</option>
              ))}
            </SelectField>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={kvChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="kvGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="data" tick={{ fill: '#9CA3AF', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ backgroundColor: '#12151E', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, fontSize: 12 }} />
                <Area type="monotone" dataKey="score" name="Score" stroke="#38BDF8" strokeWidth={2.5} fill="url(#kvGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}
