import React, { useState } from 'react';
import { Crosshair, ShieldCheck, Radio, ArrowRight, ArrowLeft, CheckCircle2, Trash2 } from 'lucide-react';
import type { IntegrationsConfig, PlayerProfile, RankedSessionState } from '@/types';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, SelectField } from '@/components/ui/controls';
import { VALORANT_AGENTS, VALORANT_RANKS } from '@/lib/utils';
import { toast } from 'sonner';

interface OnboardingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: PlayerProfile;
  integrations: IntegrationsConfig;
  rankedSession: RankedSessionState;
  onSave: (payload: {
    profilePatch: Partial<PlayerProfile>;
    integrationsPatch: Partial<IntegrationsConfig>;
    rankedLimits: { maxGames: number; maxConsecutiveLosses: number };
    clearDemo: boolean;
  }) => void;
}

export function OnboardingModal({
  open,
  onOpenChange,
  profile,
  integrations,
  rankedSession,
  onSave,
}: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [riotId, setRiotId] = useState(profile.riotId);
  const [region, setRegion] = useState<PlayerProfile['region']>(profile.region);
  const [currentRank, setCurrentRank] = useState(profile.currentRank);
  const [currentRr, setCurrentRr] = useState(String(profile.currentRr));
  const [targetRank, setTargetRank] = useState(profile.targetRank);
  const [targetRr, setTargetRr] = useState(String(profile.targetRr));
  const [mainAgent, setMainAgent] = useState(profile.mainAgent);
  const [teamName, setTeamName] = useState(profile.teamName || '');
  const [praccSchedule, setPraccSchedule] = useState(profile.praccSchedule || '');

  const [sens, setSens] = useState(String(profile.sensitivity));
  const [dpi, setDpi] = useState(String(profile.dpi));
  const [resolution, setResolution] = useState(profile.resolution);
  const [crosshair, setCrosshair] = useState(profile.crosshairCode);
  const [weeklyHours, setWeeklyHours] = useState(String(Math.round(profile.weeklyTargetMinutes / 60)));
  const [maxGames, setMaxGames] = useState(String(rankedSession.maxGames));
  const [maxLosses, setMaxLosses] = useState(String(rankedSession.maxConsecutiveLosses));

  const [henrikKey, setHenrikKey] = useState(integrations.henrikApiKey);
  const [kvUser, setKvUser] = useState(integrations.kovaaksUsername);
  const [clearDemo, setClearDemo] = useState(true);

  const edpi = Math.round((parseFloat(sens) || 0) * (parseInt(dpi, 10) || 0));
  const cm360 = edpi > 0 ? ((360 / (0.07 * edpi)) * 2.54).toFixed(1) : '—';

  const handleFinish = () => {
    const ag = VALORANT_AGENTS.find((a) => a.name === mainAgent);
    onSave({
      profilePatch: {
        displayName: displayName.trim() || profile.displayName,
        riotId: riotId.trim() || profile.riotId,
        region,
        currentRank,
        currentRr: Number(currentRr) || 0,
        targetRank,
        targetRr: Number(targetRr) || 550,
        mainAgent,
        role: ag?.role || profile.role,
        teamName: teamName.trim() || undefined,
        praccSchedule: praccSchedule.trim() || undefined,
        sensitivity: parseFloat(sens) || profile.sensitivity,
        dpi: parseInt(dpi, 10) || profile.dpi,
        resolution: resolution.trim() || profile.resolution,
        crosshairCode: crosshair.trim() || profile.crosshairCode,
        weeklyTargetMinutes: Math.max(60, (parseFloat(weeklyHours) || 10) * 60),
      },
      integrationsPatch: {
        henrikApiKey: '',
        kovaaksUsername: kvUser.trim(),
        dataMode: clearDemo ? 'live' : integrations.dataMode,
      },
      rankedLimits: {
        maxGames: Math.max(1, parseInt(maxGames, 10) || 3),
        maxConsecutiveLosses: Math.max(1, parseInt(maxLosses, 10) || 2),
      },
      clearDemo,
    });
    onOpenChange(false);
    setStep(1);
    toast.success(
      clearDemo
        ? 'Perfil personalizado! Dados de exemplo limpos — vai a Dados Reais para sincronizar.'
        : 'Perfil personalizado guardado com sucesso!'
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-xl"
        title="Personalizar o Meu Hub"
        description={`Passo ${step} de 3 — configura o site 100% para ti, as tuas praccs e as tuas stats reais.`}
      >
        {/* Stepper pills */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { n: 1, label: 'Identidade & Equipa', icon: ShieldCheck },
            { n: 2, label: 'Mira & Ranked', icon: Crosshair },
            { n: 3, label: 'Dados Reais', icon: Radio },
          ].map((s) => {
            const Icon = s.icon;
            const active = step === s.n;
            const done = step > s.n;
            return (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n as 1 | 2 | 3)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#FF4655] bg-[#FF4655]/20 text-white'
                    : done
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-white/10 bg-black/30 text-zinc-400'
                }`}
              >
                {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        {step === 1 && (
          <div className="space-y-3">
            <div className="grid sm:grid-cols-3 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Nome / Nick</label>
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Riot ID</label>
                <Input value={riotId} onChange={(e) => setRiotId(e.target.value)} placeholder="Nome#EUW" className="font-mono" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Região</label>
                <SelectField value={region} onChange={(e) => setRegion(e.target.value as PlayerProfile['region'])}>
                  {['EU', 'NA', 'BR', 'AP', 'KR'].map((r) => <option key={r}>{r}</option>)}
                </SelectField>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Rank Atual</label>
                <SelectField value={currentRank} onChange={(e) => setCurrentRank(e.target.value)}>
                  {!VALORANT_RANKS.includes(currentRank) && <option value={currentRank}>{currentRank}</option>}
                  {VALORANT_RANKS.map((r) => <option key={r}>{r}</option>)}
                </SelectField>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">RR Atual</label>
                <Input type="number" value={currentRr} onChange={(e) => setCurrentRr(e.target.value)} className="font-mono" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Objetivo</label>
                <SelectField value={targetRank} onChange={(e) => setTargetRank(e.target.value)}>
                  {VALORANT_RANKS.map((r) => <option key={r}>{r}</option>)}
                </SelectField>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">RR Objetivo</label>
                <Input type="number" value={targetRr} onChange={(e) => setTargetRr(e.target.value)} className="font-mono" />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Agente Principal</label>
                <SelectField value={mainAgent} onChange={(e) => setMainAgent(e.target.value)}>
                  {VALORANT_AGENTS.map((a) => <option key={a.name} value={a.name}>{a.name} ({a.role})</option>)}
                </SelectField>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Nome da tua Equipa</label>
                <Input value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="Ex: Minha Equipa" />
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Horário habitual de Praccs</label>
              <Input value={praccSchedule} onChange={(e) => setPraccSchedule(e.target.value)} placeholder="Ex: Seg, Qua, Sex · 19:00–21:30" />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Sensibilidade</label>
                <Input type="number" step="0.005" value={sens} onChange={(e) => setSens(e.target.value)} className="font-mono" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">DPI</label>
                <Input type="number" step="50" value={dpi} onChange={(e) => setDpi(e.target.value)} className="font-mono" />
              </div>
              <div className="rounded-lg border border-white/10 bg-black/35 px-3 py-1.5 flex flex-col justify-center">
                <span className="text-[9px] uppercase text-zinc-500">eDPI</span>
                <span className="font-mono text-sm font-bold text-[#FF6B77]">{edpi}</span>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/35 px-3 py-1.5 flex flex-col justify-center">
                <span className="text-[9px] uppercase text-zinc-500">cm/360°</span>
                <span className="font-mono text-sm font-bold text-sky-400">{cm360}</span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Resolução</label>
                <Input value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="1920x1080 (16:9)" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Meta semanal treino (horas)</label>
                <Input type="number" min={1} value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} className="font-mono" />
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">Crosshair Code</label>
              <Input value={crosshair} onChange={(e) => setCrosshair(e.target.value)} className="font-mono text-xs" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-sky-400/20 bg-sky-400/[0.05] p-3">
              <div>
                <label className="text-[10px] uppercase font-semibold text-sky-300 block mb-1">Máx. jogos por sessão Ranked</label>
                <Input type="number" min={1} value={maxGames} onChange={(e) => setMaxGames(e.target.value)} className="font-mono" />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-rose-300 block mb-1">Stop Queue (derrotas seguidas)</label>
                <Input type="number" min={1} value={maxLosses} onChange={(e) => setMaxLosses(e.target.value)} className="font-mono" />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3.5">
            <div>
              <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">
                HenrikDev API Key (opcional — guardada só no teu browser)
              </label>
              <Input
                type="password"
                value="Configura HENRIK_API_KEY em Supabase Secrets" disabled
                onChange={(e) => setHenrikKey(e.target.value)}
                placeholder="HDEV-xxxxxxxx-xxxx-..."
                className="font-mono text-xs"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Podes gerar uma Basic Key gratuita em <strong>docs.henrikdev.xyz</strong> para puxar o teu RR e partidas reais.
              </p>
            </div>

            <div>
              <label className="text-[10px] uppercase font-semibold text-zinc-400 block mb-1">
                Username no KovaaK’s (opcional)
              </label>
              <Input
                value={kvUser}
                onChange={(e) => setKvUser(e.target.value)}
                placeholder="Teu username kovaaks.com"
              />
              <p className="mt-1 text-[11px] text-zinc-500">
                Para os dados completos sem API key, importa a pasta <code className="font-mono text-zinc-300">stats/*.csv</code> no separador <strong>Dados Reais</strong>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setClearDemo((v) => !v)}
              className={`w-full flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                clearDemo
                  ? 'border-[#FF4655]/50 bg-[#FF4655]/12 text-white'
                  : 'border-white/10 bg-black/30 text-zinc-300'
              }`}
            >
              <Trash2 className={`h-4 w-4 shrink-0 mt-0.5 ${clearDemo ? 'text-[#FF4655]' : 'text-zinc-500'}`} />
              <div className="text-xs">
                <div className="font-semibold">
                  {clearDemo ? '✓ Limpar dados de exemplo ao guardar' : 'Manter dados de exemplo por agora'}
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">
                  Remove partidas, VODs, praccs e benchmarks fictícios para ficares apenas com os teus dados reais e as 102 playlists dos pros do teu PDF.
                </div>
              </div>
            </button>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-white/8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (step > 1 ? setStep((step - 1) as 1 | 2 | 3) : onOpenChange(false))}
          >
            {step > 1 ? (
              <>
                <ArrowLeft className="h-4 w-4" /> Anterior
              </>
            ) : (
              'Cancelar'
            )}
          </Button>
          {step < 3 ? (
            <Button size="sm" onClick={() => setStep((step + 1) as 1 | 2 | 3)}>
              Seguinte <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="sm" onClick={handleFinish}>
              <CheckCircle2 className="h-4 w-4" /> Guardar o Meu Hub
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
