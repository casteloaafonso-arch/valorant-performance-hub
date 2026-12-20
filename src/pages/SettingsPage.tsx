import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Database,
  Smartphone,
  Copy,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  ShieldCheck,
  Crosshair,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type { AppState, AuthSession, PlayerProfile, SupabaseConfig } from '@/types';
import { PERIPHERALS_GEAR, SENS_HISTORY } from '@/data/personalProfile';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, SelectField } from '@/components/ui/controls';
import { CollapsiblePanel } from '@/components/ui/layout';
import { cn, VALORANT_AGENTS, VALORANT_RANKS } from '@/lib/utils';
import {
  isSupabaseConfigured,
  supabasePushProfile,
  supabaseSignIn,
  supabaseSignUp,
  supabaseTestConnection,
} from '@/lib/supabase';
import { restoreBackup } from '@/lib/backup';
import { pullCloud, privateBackup } from '@/lib/cloud';
import { toast } from 'sonner';

interface SettingsPageProps {
  section?: 'profile' | 'cloud';
  state: AppState;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
  onUpdateSupabaseConfig: (cfg: SupabaseConfig) => void;
  onUpdateAuth: (auth: AuthSession | null) => void;
  onSyncTimestamp: (iso: string) => void;
  onImportState: (next: AppState) => void;
  onResetDemoData: () => void;
  onOpenSetup?: () => void;
  installPrompt: Event | null;
  onTriggerInstall: () => void;
}

export function SettingsPage({
  section = 'profile',
  state,
  onUpdateProfile,
  onUpdateSupabaseConfig,
  onUpdateAuth,
  onSyncTimestamp,
  onImportState,
  onResetDemoData,
  onOpenSetup,
  installPrompt,
  onTriggerInstall,
}: SettingsPageProps) {
  const { profile, supabaseConfig, auth } = state;

  const [sbUrl, setSbUrl] = useState(supabaseConfig.url);
  const [sbKey, setSbKey] = useState(supabaseConfig.anonKey);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const [email, setEmail] = useState(auth?.email || '');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authLoading, setAuthLoading] = useState(false);

  const edpi = Math.round(profile.dpi * profile.sensitivity);
  const realCm360 = edpi > 0 ? ((360 / (0.07 * edpi)) * 2.54).toFixed(1) : '0.0';
  const sbReady = isSupabaseConfigured({ url: sbUrl, anonKey: sbKey });

  const handleCopyCrosshair = async () => {
    try {
      await navigator.clipboard.writeText(profile.crosshairCode);
      toast.success('Código da mira copiado!');
    } catch {
      toast.info('Copia manualmente o código.');
    }
  };

  const handleSaveSupabase = () => {
    onUpdateSupabaseConfig({ url: sbUrl.trim(), anonKey: sbKey.trim() });
    toast.success('Configuração Supabase guardada.');
  };

  const handleTestSupabase = async () => {
    setTesting(true);
    const res = await supabaseTestConnection({ url: sbUrl.trim(), anonKey: sbKey.trim() });
    setTestResult(res);
    setTesting(false);
    if (res.ok) toast.success(res.message);
    else toast.error(res.message);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      toast.error('Preenche email e palavra-passe.');
      return;
    }
    if (!sbReady) { toast.info('O modo local não requer login. Configura o Supabase para autenticação cloud.'); return; }
    setAuthLoading(true);
    try {
    onUpdateSupabaseConfig({ url: sbUrl.trim(), anonKey: sbKey.trim() });
    if (authMode === 'login') {
      const { session, error } = await supabaseSignIn({ url: sbUrl.trim(), anonKey: sbKey.trim() }, email.trim(), password);
      if (error) toast.error(error);
      else if (session) {
        onUpdateAuth(session);
        toast.success('Autenticado via Supabase Auth!');
        setPassword('');
      }
    } else {
      const { session, message, error } = await supabaseSignUp(
        { url: sbUrl.trim(), anonKey: sbKey.trim() },
        email.trim(),
        password,
        profile.displayName
      );
      if (error) toast.error(error);
      else if (session) {
        onUpdateAuth(session);
        toast.success('Conta Supabase criada!');
        setPassword('');
      } else if (message) {
        toast.success(message);
      }
    }
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Falha ao autenticar.'); } finally { setAuthLoading(false); }
  };

  const handleSyncNow = async () => {
    if (!auth) {
      toast.error('Inicia sessão primeiro.');
      return;
    }
    setSyncing(true);
    const res = await supabasePushProfile({ url: sbUrl.trim(), anonKey: sbKey.trim() }, auth, state);
    setSyncing(false);
    if (res.ok) {
      onSyncTimestamp(new Date().toISOString());
      toast.success('Dados sincronizados com Supabase!');
    } else {
      toast.error(res.error || 'Erro ao sincronizar.');
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(privateBackup(state), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `valhub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Backup JSON exportado!');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed.profile && Array.isArray(parsed.warmups)) {
          if (!window.confirm('Restaurar este backup e substituir os dados locais? Exporta primeiro o estado atual.')) return;
          onImportState(restoreBackup(parsed, state));
          toast.success('Backup restaurado!');
        } else {
          toast.error('Ficheiro JSON inválido.');
        }
      } catch {
        toast.error('Não foi possível ler o ficheiro JSON.');
      }
    };
    reader.readAsText(file);
  };

  if (section === 'cloud') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="space-y-4 max-w-3xl"
      >
        {auth?.provider === 'supabase' && <Button variant="outline" disabled={syncing} onClick={async () => { if (!window.confirm('Restaurar o backup cloud e recolher resultados do watcher/praccs? Exporta primeiro os dados locais.')) return; setSyncing(true); try { onImportState(await pullCloud({ url: sbUrl, anonKey: sbKey }, auth, state)); toast.success('Dados cloud recebidos.'); } catch (e) { toast.error((e as Error).message); } finally { setSyncing(false); } }}>Restaurar cloud / receber watcher e praccs</Button>}
        {/* Backup & PWA — always clean & visible */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[#FF4655]" /> Backups & App Móvel (PWA)
            </CardTitle>
            <Badge variant={auth?.provider === 'supabase' ? 'emerald' : 'neutral'}>
              {auth?.provider === 'supabase' ? 'Supabase Ativo' : 'Modo Local'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-zinc-400">
              Todos os teus dados ficam guardados automaticamente neste browser. Exporta um backup JSON sempre que quiseres segurança extra ou instala o site no telemóvel via <strong>Adicionar ao ecrã principal</strong>.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" /> Exportar Backup JSON
              </Button>
              <label>
                <input type="file" accept=".json" className="hidden" onChange={handleImport} />
                <span className="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-white/12 px-3 text-xs font-semibold text-zinc-200 hover:bg-white/5 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Importar JSON
                </span>
              </label>
              {installPrompt && (
                <Button size="sm" variant="secondary" onClick={onTriggerInstall}>
                  Instalar App
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Advanced Supabase panel collapsed by default */}
        <CollapsiblePanel
          title="Sincronização Cloud (Supabase Auth & Base de Dados)"
          subtitle="Opcional — liga o teu projeto Supabase (schema.sql + Edge Functions incluídas no ZIP)"
          badge="Avançado"
        >
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Supabase Project URL</label>
                <Input value={sbUrl} onChange={(e) => setSbUrl(e.target.value)} placeholder="https://xxxxx.supabase.co" className="font-mono text-xs" />
              </div>
              <div>
                <label className="text-[10px] uppercase text-zinc-400 font-semibold block mb-1">Anon Public Key</label>
                <Input type="password" value={sbKey} onChange={(e) => setSbKey(e.target.value)} placeholder="eyJhbGciOi..." className="font-mono text-xs" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={handleSaveSupabase}>Guardar</Button>
              <Button size="sm" variant="outline" onClick={handleTestSupabase} disabled={testing}>
                {testing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : 'Testar Ligação'}
              </Button>
            </div>
            {testResult && (
              <div className={`flex items-center gap-2 rounded-lg p-2.5 text-xs ${testResult.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-rose-500/10 text-rose-300'}`}>
                {testResult.ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="border-t border-white/8 pt-4 space-y-3">
              {auth && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> {auth.email}
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {auth.provider === 'supabase' ? 'Supabase Auth' : 'Sessão Local'}
                      {state.lastSyncedAt && ` · Sync ${new Date(state.lastSyncedAt).toLocaleTimeString('pt-PT')}`}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => { onUpdateAuth(null); toast.info('Sessão terminada.'); }}>
                    <LogOut className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}

              <form onSubmit={handleAuth} className="grid sm:grid-cols-2 gap-2.5">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teu@email.com" className="h-9 text-xs" />
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Palavra-passe" className="h-9 text-xs" />
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                  <Button type="submit" size="sm" disabled={authLoading}>
                    {authLoading ? 'A autenticar...' : authMode === 'login' ? 'Entrar' : 'Criar conta'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setAuthMode((m) => (m === 'login' ? 'signup' : 'login'))}
                    className="text-xs text-zinc-400 hover:text-white cursor-pointer px-2"
                  >
                    {authMode === 'login' ? 'Criar nova conta' : 'Já tenho conta'}
                  </button>
                  {auth?.provider === 'supabase' && (
                    <Button type="button" size="sm" variant="emerald" onClick={handleSyncNow} disabled={syncing} className="ml-auto">
                      <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} /> Sincronizar Agora
                    </Button>
                  )}
                </div>
              </form>
            </div>

            <div className="border-t border-white/6 pt-3 flex items-center justify-between text-xs text-zinc-500">
              <span>Repor dados iniciais do perfil</span>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  if (!window.confirm('Repor os dados locais? Exporta primeiro o backup para preservar o histórico.')) return;
                  onResetDemoData();
                  toast.info('Dados iniciais repostos.');
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Repor
              </Button>
            </div>
          </div>
        </CollapsiblePanel>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5 max-w-4xl"
    >
      {/* Profile Identity */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-[#FF4655]" /> Perfil Competitivo
          </CardTitle>
          {onOpenSetup && (
            <Button size="sm" variant="outline" onClick={onOpenSetup}>
              <SlidersHorizontal className="h-3.5 w-3.5" /> Assistente rápido
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Nick</label>
              <Input value={profile.displayName} onChange={(e) => onUpdateProfile({ displayName: e.target.value })} />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Riot ID</label>
              <Input value={profile.riotId} onChange={(e) => onUpdateProfile({ riotId: e.target.value })} className="font-mono" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Região</label>
              <SelectField value={profile.region} onChange={(e) => onUpdateProfile({ region: e.target.value as PlayerProfile['region'] })}>
                {['EU', 'NA', 'BR', 'AP', 'KR'].map((r) => <option key={r}>{r}</option>)}
              </SelectField>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Rank Atual</label>
              <SelectField value={profile.currentRank} onChange={(e) => onUpdateProfile({ currentRank: e.target.value })}>
                {!VALORANT_RANKS.includes(profile.currentRank) && <option value={profile.currentRank}>{profile.currentRank}</option>}
                {VALORANT_RANKS.map((r) => <option key={r}>{r}</option>)}
              </SelectField>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">RR Atual</label>
              <Input type="number" value={profile.currentRr} onChange={(e) => onUpdateProfile({ currentRr: Number(e.target.value) || 0 })} className="font-mono" />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Objetivo</label>
              <SelectField value={profile.targetRank} onChange={(e) => onUpdateProfile({ targetRank: e.target.value })}>
                {VALORANT_RANKS.map((r) => <option key={r}>{r}</option>)}
              </SelectField>
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Agente Principal</label>
              <SelectField
                value={profile.mainAgent}
                onChange={(e) => {
                  const ag = VALORANT_AGENTS.find((a) => a.name === e.target.value);
                  onUpdateProfile({ mainAgent: e.target.value, role: ag?.role || profile.role });
                }}
              >
                {VALORANT_AGENTS.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
              </SelectField>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Objetivo principal da semana</label>
            <Input value={profile.weeklyGoalTitle} onChange={(e) => onUpdateProfile({ weeklyGoalTitle: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      {/* Sensitivity & Crosshair */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crosshair className="h-4 w-4 text-[#FF4655]" /> Sensibilidade & Mira
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Sensibilidade</label>
              <Input
                type="number"
                step="0.005"
                value={profile.sensitivity}
                onChange={(e) => onUpdateProfile({ sensitivity: parseFloat(e.target.value) || 0.1 })}
                className="font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">DPI</label>
              <Input
                type="number"
                step="50"
                value={profile.dpi}
                onChange={(e) => onUpdateProfile({ dpi: parseInt(e.target.value, 10) || 1600 })}
                className="font-mono"
              />
            </div>
            <div className="rounded-lg border border-white/8 bg-black/30 px-3 py-1.5 flex flex-col justify-center">
              <span className="text-[9px] uppercase text-zinc-500">eDPI</span>
              <span className="font-mono text-base font-bold text-[#FF4655] tabular-nums">{edpi}</span>
            </div>
            <div className="rounded-lg border border-white/8 bg-black/30 px-3 py-1.5 flex flex-col justify-center">
              <span className="text-[9px] uppercase text-zinc-500">cm / 360°</span>
              <span className="font-mono text-base font-bold text-white tabular-nums">{realCm360}</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Resolução</label>
              <Input value={profile.resolution} onChange={(e) => onUpdateProfile({ resolution: e.target.value })} />
            </div>
            <div>
              <label className="text-[10px] font-semibold uppercase text-zinc-500 block mb-1">Crosshair Code</label>
              <div className="flex gap-2">
                <Input value={profile.crosshairCode} onChange={(e) => onUpdateProfile({ crosshairCode: e.target.value })} className="font-mono text-xs" />
                <Button variant="secondary" size="icon" onClick={handleCopyCrosshair} title="Copiar mira">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Peripherals + Sens History in clean collapsible panels */}
      <CollapsiblePanel
        title="Periféricos & hardware"
        subtitle="Configuração guardada no teu backup privado"
      >
        <div className="grid sm:grid-cols-2 gap-2.5">
          {((state.personalReference?.PERIPHERALS_GEAR || PERIPHERALS_GEAR) as typeof PERIPHERALS_GEAR).map((g) => (
            <div key={g.label} className="flex items-center justify-between gap-3 rounded-lg border border-white/7 bg-black/25 px-3.5 py-2.5 text-xs">
              <div>
                <span className="text-[10px] uppercase text-zinc-500 block">{g.label}</span>
                <span className="font-semibold text-white">{g.value}</span>
              </div>
              <span className="text-[11px] text-zinc-400 text-right">{g.detail}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-zinc-400">
          Nota: Logitech G840 XL sentido mais estável no tracking; manter consistência na adaptação ao <strong>Artisan Zero Soft XL</strong>.
        </p>
      </CollapsiblePanel>

      <CollapsiblePanel
        title="Histórico de sensibilidades"
        subtitle="Histórico importado do backup privado"
        badge="160 eDPI"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {((state.personalReference?.SENS_HISTORY || SENS_HISTORY) as typeof SENS_HISTORY).map((s) => {
            const isCurrent = s.status.includes('ATUAL');
            return (
              <div
                key={`${s.dpi}_${s.sens}`}
                className={cn(
                  'rounded-lg border p-2.5 text-center tabular-nums',
                  isCurrent ? 'border-[#FF4655] bg-[#FF4655]/12' : 'border-white/7 bg-black/25'
                )}
              >
                <div className="font-mono text-xs font-bold text-white">{s.dpi} / {s.sens}</div>
                <div className={cn('font-mono text-[11px] mt-0.5', isCurrent ? 'text-[#FF4655]' : 'text-zinc-400')}>
                  {s.edpi} eDPI
                </div>
                <div className="text-[9px] uppercase text-zinc-500 mt-0.5">{s.status}</div>
              </div>
            );
          })}
        </div>
      </CollapsiblePanel>
    </motion.div>
  );
}
