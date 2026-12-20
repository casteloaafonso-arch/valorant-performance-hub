import type { KovaaksRunRecord } from '@/types';
import { addDays, lisbonParts } from '@/lib/calendar';
function day(run: KovaaksRunRecord) { return /Z$|[+-]\d\d:\d\d$/.test(run.playedAt) ? lisbonParts(new Date(run.playedAt)).date : run.playedAt.slice(0, 10); }
export function summarizeRuns(runs: KovaaksRunRecord[], now = new Date()) {
  const today = lisbonParts(now).date, week = addDays(today, -6), month = addDays(today, -29);
  const groups = new Map<string, KovaaksRunRecord[]>();
  for (const r of runs) groups.set(r.scenario, [...(groups.get(r.scenario) || []), r]);
  const scenarios = [...groups].map(([scenario, rows]) => {
    const mean = (a: KovaaksRunRecord[]) => a.length ? a.reduce((s, r) => s + r.score, 0) / a.length : null;
    const recent = mean(rows.filter(r => day(r) >= week)), previous = mean(rows.filter(r => day(r) >= addDays(week, -7) && day(r) < week));
    const recentMonth = mean(rows.filter(r => day(r) >= month)), previousMonth = mean(rows.filter(r => day(r) >= addDays(month, -30) && day(r) < month));
    const change = (a: number | null, b: number | null) => a !== null && b !== null && b > 0 ? (a - b) / b * 100 : null;
    return { scenario, best: Math.max(...rows.map(r => r.score)), attempts: rows.length, recent, weekly: change(recent, previous), monthly: change(recentMonth, previousMonth) };
  }).sort((a, b) => (b.weekly ?? -Infinity) - (a.weekly ?? -Infinity));
  const todays = runs.filter(r => day(r) === today);
  return { scenarios, todays, minutes: todays.some(r => r.durationSeconds) ? todays.reduce((sum, r) => sum + (r.durationSeconds || 0), 0) / 60 : null, missingDurations: todays.filter(r => !r.durationSeconds).length };
}
export function KovaaksDashboard({ runs, onConfigure }: { runs: KovaaksRunRecord[]; onConfigure: () => void }) {
  const data = summarizeRuns(runs), pct = (n: number | null) => n === null ? 'N/D' : `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;
  return <section className="space-y-5"><div className="flex justify-between gap-3"><h2 className="text-xl font-semibold">KovaaK’s · treino real</h2><button className="text-sm underline" onClick={onConfigure}>Importar / sincronizar</button></div><div className="grid sm:grid-cols-3 gap-3">{[['Tentativas hoje', data.todays.length], ['Minutos confirmados hoje', data.minutes === null ? 'N/D' : Math.round(data.minutes)], ['Cenários treinados hoje', new Set(data.todays.map(r => r.scenario)).size]].map(([label, value]) => <div key={label} className="bg-[#171B22] border border-[#252A33] rounded-xl p-5"><p className="text-sm text-zinc-400">{label}</p><p className="text-2xl mt-2">{value}</p></div>)}</div>{data.missingDurations > 0 && <p className="text-sm text-zinc-400">{data.missingDurations} tentativas sem duração não contribuem para os minutos nem concluem atividades automaticamente.</p>}<p className="text-sm text-zinc-400">Evolução: média dos últimos 7/30 dias comparada com os 7/30 dias anteriores. Sem dados comparáveis: N/D.</p><div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr>{['Cenário', 'Recorde', 'Tentativas', 'Média recente', 'Semanal', 'Mensal'].map(h => <th key={h} className="p-3 text-zinc-400">{h}</th>)}</tr></thead><tbody>{data.scenarios.map(s => <tr key={s.scenario} className="border-t border-[#252A33]"><td className="p-3">{s.scenario}</td><td className="p-3">{s.best}</td><td className="p-3">{s.attempts}</td><td className="p-3">{s.recent?.toFixed(1) ?? 'N/D'}</td><td className={`p-3 ${s.weekly !== null && s.weekly < 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{pct(s.weekly)}</td><td className="p-3">{pct(s.monthly)}</td></tr>)}</tbody></table></div><h3 className="font-semibold">Últimos resultados</h3>{[...runs].sort((a, b) => b.playedAt.localeCompare(a.playedAt)).slice(0, 10).map(r => <div key={r.id} className="flex gap-4 justify-between border-b border-[#252A33] py-2 text-sm"><span>{r.scenario}</span><span>{r.score} pts · {r.playedAt} · {r.source.toUpperCase()}</span></div>)}</section>;
}
