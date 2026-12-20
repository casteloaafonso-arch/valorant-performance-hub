import React from 'react';
import { Users, AlertTriangle, Shield, Brain } from 'lucide-react';
import {
  IGL_DEVELOPMENT_PILLARS,
  KRYPTO_FINAL_ISSUES,
  KRYPTO_IMPROVEMENTS,
  KRYPTO_ROSTER,
  KRYPTO_TOURNAMENTS,
} from '@/data/personalProfile';
import { Card, CardContent, CardHeader, CardTitle, Badge } from '@/components/ui/card';
import { CollapsiblePanel } from '@/components/ui/layout';
import { cn } from '@/lib/utils';

export function TeamSection({ personalReference }: { personalReference?: Record<string, any> }) {
  const roster: typeof KRYPTO_ROSTER = personalReference?.KRYPTO_ROSTER || KRYPTO_ROSTER;
  const tournaments: string[] = personalReference?.KRYPTO_TOURNAMENTS || KRYPTO_TOURNAMENTS;
  const issues: string[] = personalReference?.KRYPTO_FINAL_ISSUES || KRYPTO_FINAL_ISSUES;
  const improvements: string[] = personalReference?.KRYPTO_IMPROVEMENTS || KRYPTO_IMPROVEMENTS;
  return (
    <div className="space-y-5">
      {/* Clean Roster Card */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#FF6B77]">
              Europa · Premier Contender
            </span>
            <CardTitle className="flex items-center gap-2 mt-0.5 text-2xl">
              <Users className="h-5 w-5 text-[#FF4655]" /> Krypto Gaming (#KRYP)
            </CardTitle>
          </div>
          <Badge variant="neutral">{roster.length} membros · confirmar titulares</Badge>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {roster.map((m) => (
              <div
                key={m.name}
                className={cn(
                  'rounded-xl border p-3.5 transition-colors',
                  /\(Tu\)/i.test(m.note)
                    ? 'border-[#FF4655]/45 bg-[#FF4655]/10'
                    : 'border-white/7 bg-black/25'
                )}
              >
                <div className="text-sm font-bold text-white">{m.name}</div>
                <div className="mt-0.5 text-[11px] text-zinc-400">{m.note}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-white/6 pt-4">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Torneios & Qualificadores
            </div>
            <div className="flex flex-wrap gap-2">
              {tournaments.map((t) => (
                <Badge key={t} variant="neutral">{t}</Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Post-mortem & Protocols (expanded by default only for key action items, calm layout) */}
      <CollapsiblePanel
        title={personalReference?.TEAM_REVIEW_TITLE || 'Review da equipa'}
        subtitle={personalReference?.TEAM_REVIEW_SUBTITLE || 'Importa o backup privado para recuperar notas anteriores.'}
        badge="Review"
        defaultOpen
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-rose-500/20 bg-rose-950/10 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" /> Problemas identificados
            </div>
            <ul className="space-y-1.5 text-xs text-zinc-300 list-disc pl-4">
              {issues.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-300">
              <Shield className="h-3.5 w-3.5" /> Protocolos & melhorias
            </div>
            <ul className="space-y-1.5 text-xs text-zinc-200 list-disc pl-4">
              {improvements.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </div>
        </div>
      </CollapsiblePanel>

      {/* IGL Development inside clean collapsible */}
      <CollapsiblePanel
        title="Desenvolvimento como IGL"
        subtitle="Leitura de jogo, comunicação, gestão de rotações e liderança"
        badge="4 pilares"
      >
        <div className="grid sm:grid-cols-2 gap-3.5">
          {IGL_DEVELOPMENT_PILLARS.map((pillar) => (
            <div key={pillar.title} className="rounded-xl border border-white/7 bg-black/25 p-4 space-y-2">
              <div className="flex items-center gap-2 font-display text-lg font-bold uppercase text-white">
                <Brain className="h-4 w-4 text-[#FF4655]" />
                {pillar.title}
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-300">
                {pillar.items.map((it) => (
                  <li key={it} className="flex items-start gap-2">
                    <span className="text-[#FF4655] font-bold">›</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </CollapsiblePanel>
    </div>
  );
}
