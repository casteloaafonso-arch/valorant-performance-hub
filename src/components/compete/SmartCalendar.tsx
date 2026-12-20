import { useState } from 'react';
import type { TrainingSession } from '@/types';
import { addDays, conflicts, exportIcs, importIcs, lisbonInstant, lisbonParts, mergeEvents, repeatSession } from '@/lib/calendar';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
const labels = { aim: 'KovaaK’s', deathmatch: 'Deathmatch', warmup: 'Warmup', ranked: 'Ranked', scrim: 'Pracc', vod: 'VOD Review', utility: 'Utilidade', movement: 'Movimento', work: 'Trabalho', rest: 'Descanso', tournament: 'Torneio', premier: 'Premier', custom: 'Personalizado' };
const colors: Record<string, string> = { aim: '#a78bfa', deathmatch: '#60a5fa', ranked: '#ff4655', scrim: '#fb923c', tournament: '#facc15', vod: '#4ade80', work: '#9299a6', rest: '#64748b' };
interface Props { sessions: TrainingSession[]; onToggleSession: (id: string) => void; onQuickAddSession: (date: string) => void; onChangeSessions: (sessions: TrainingSession[]) => void }
export function CalendarSection({ sessions, onToggleSession, onChangeSessions }: Props) {
  const today = lisbonParts(new Date()).date;
  const [day, setDay] = useState(today), [view, setView] = useState<'today' | 'week' | 'month'>('week');
  const [editing, setEditing] = useState<TrainingSession | null>(null);
  const [frequency, setFrequency] = useState<'none' | 'daily' | 'weekly'>('none'), [count, setCount] = useState(4);
  const [routineDays, setRoutineDays] = useState([1, 2, 3, 4, 5]);
  const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start = view === 'week' ? addDays(day, -weekday) : view === 'month' ? `${day.slice(0, 7)}-01` : day;
  const length = view === 'today' ? 1 : view === 'week' ? 7 : new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0).getDate();
  const days = Array.from({ length }, (_, i) => addDays(start, i));
  const save = () => {
    if (!editing) return;
    try {
      lisbonInstant(editing.date, editing.time);
      if (!editing.title.trim() || !Number.isFinite(editing.durationMinutes) || editing.durationMinutes <= 0 || editing.durationMinutes > 1440) throw new Error('Preenche o nome e uma duração entre 1 e 1440 minutos.');
      const created = repeatSession(editing, frequency, count), existing = sessions.filter(s => s.id !== editing.id);
      if (created.some(s => conflicts(existing, s).length) && !window.confirm('Existem conflitos. Guardar sem alterar os compromissos existentes?')) return;
      onChangeSessions([...existing, ...created]); setEditing(null); toast.success('Calendário atualizado.');
    } catch (e) { toast.error((e as Error).message); }
  };
  const move = (id: string, date: string) => {
    const source = sessions.find(s => s.id === id); if (!source || source.source === 'ics') return;
    const moved = { ...source, date };
    try { if (conflicts(sessions, moved).length && !window.confirm('Existe um conflito neste dia. Mover mesmo assim?')) return;
      onChangeSessions(sessions.map(s => s.id === id ? moved : s));
    } catch (e) { toast.error((e as Error).message); }
  };
  const routine = () => {
    const blocks = [['09:00', 540, 'Trabalho', 'work'], ['18:00', 60, 'Descanso e alimentação', 'rest'], ['19:00', 30, 'KovaaK’s', 'aim'], ['19:30', 15, 'Deathmatch', 'deathmatch'], ['20:30', 30, 'Preparação para pracc', 'warmup'], ['23:00', 60, 'Descanso', 'rest']] as const;
    const incoming: TrainingSession[] = [];
    for (let i = 0; i < 28; i++) {
      const date = addDays(day, i); if (!routineDays.includes(new Date(`${date}T12:00:00Z`).getUTCDay())) continue;
      for (const [time, durationMinutes, title, type] of blocks) {
        const event: TrainingSession = { id: `routine_${date}_${time}`, title, date, time, durationMinutes, category: type === 'work' || type === 'rest' ? 'warmup' : type, kind: type === 'work' || type === 'rest' ? type : undefined, completed: false, source: 'routine' };
        if (!sessions.some(s => s.id === event.id) && !conflicts(sessions, event).length) incoming.push(event);
      }
    }
    onChangeSessions([...sessions, ...incoming]); toast.success(`${incoming.length} atividades adicionadas. Adiciona praccs apenas quando confirmadas.`);
  };
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3"><h2 className="text-xl font-semibold mr-auto">Calendário · Europe/Lisbon</h2>
      <input aria-label="Data do calendário" type="date" value={day} onChange={e => setDay(e.target.value || today)} className="bg-[#171B22] rounded-lg p-2" />
      {(['today', 'week', 'month'] as const).map(v => <Button key={v} variant={view === v ? 'default' : 'outline'} onClick={() => { setView(v); if (v === 'today') setDay(today); }}>{v === 'today' ? 'Hoje' : v === 'week' ? 'Semana' : 'Mês'}</Button>)}
      <Button onClick={() => { setFrequency('none'); setEditing({ id: crypto.randomUUID(), title: '', date: day, time: '19:00', durationMinutes: 30, category: 'aim', completed: false, source: 'manual' }); }}>Criar evento</Button>
    </div>
    <div className="flex flex-wrap gap-3 items-center text-sm">
      <label className="cursor-pointer rounded-lg border border-[#252A33] p-2">Importar ICS<input type="file" accept=".ics,text/calendar" className="sr-only" onChange={async e => { try { const file = e.target.files?.[0]; if (file) { const incoming = importIcs(await file.text()); onChangeSessions(mergeEvents(sessions, incoming)); toast.success(`${incoming.length} eventos processados por UID.`); } } catch (err) { toast.error((err as Error).message); } e.target.value = ''; }} /></label>
      <Button variant="outline" onClick={() => { const url = URL.createObjectURL(new Blob([exportIcs(sessions)], { type: 'text/calendar' })); const a = document.createElement('a'); a.href = url; a.download = 'vphub.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}>Exportar ICS</Button>
      <span className="text-zinc-400">Arrasta para adiar. Edita para alterar horário ou duração.</span>
    </div>
    <details className="rounded-xl border border-[#252A33] p-4 text-sm"><summary className="cursor-pointer">Rotina base e dias de descanso</summary>
      <p className="my-3 text-zinc-400">Adicionar 4 semanas nos dias selecionados. Dias desmarcados ficam livres. Compromissos existentes são preservados.</p>
      <div className="flex flex-wrap gap-4 mb-3">{['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((label, index) => <label key={label}><input type="checkbox" checked={routineDays.includes(index)} onChange={e => setRoutineDays(e.target.checked ? [...routineDays, index] : routineDays.filter(d => d !== index))} /> {label}</label>)}<Button variant="outline" onClick={routine}>Adicionar rotina</Button></div>
    </details>
    <div className={`grid gap-3 ${view === 'today' ? '' : view === 'week' ? 'md:grid-cols-7' : 'grid-cols-2 md:grid-cols-7'}`}>
      {days.map(date => <section key={date} className="min-w-0 rounded-xl bg-[#111419] border border-[#252A33] p-2 min-h-32" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); move(e.dataTransfer.getData('text/plain'), date); }}>
        <h3 className={`text-sm font-semibold p-1 mb-2 ${date === today ? 'text-[#FF4655]' : ''}`}>{new Date(`${date}T12:00Z`).toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', timeZone: 'Europe/Lisbon' })}</h3>
        {sessions.filter(s => s.date === date).sort((a, b) => a.time.localeCompare(b.time)).map(s => {
          let overlapping = false; try { overlapping = conflicts(sessions, s).length > 0; } catch { /* Invalid legacy date remains editable. */ }
          return <article key={s.id} draggable={s.source !== 'ics'} onDragStart={e => e.dataTransfer.setData('text/plain', s.id)} style={{ borderLeftColor: colors[s.kind || s.category] || '#9299a6' }} className={`border-l-4 bg-[#171B22] rounded-lg p-2 mb-2 text-sm ${s.cancelled ? 'opacity-50' : ''}`}>
            <p className="text-zinc-400 text-xs">{s.time} · {s.durationMinutes} min</p><p className={s.completed || s.cancelled ? 'line-through' : ''}>{s.title}</p>
            {s.actualMinutes !== undefined && <p className="text-xs text-zinc-400">Real: {Math.round(s.actualMinutes)} min</p>}
            {overlapping && !s.cancelled && <p className="text-amber-400 text-xs">Conflito de horário</p>}
            <div className="flex gap-2 flex-wrap mt-2"><button className="text-xs underline" disabled={s.cancelled} onClick={() => onToggleSession(s.id)}>{s.completed ? 'Reabrir' : 'Concluir'}</button><button className="text-xs underline" onClick={() => { setFrequency('none'); setEditing(s); }}>Editar</button></div>
            {(s.category === 'scrim' || s.kind === 'tournament') && !s.cancelled && <button className="text-xs text-orange-300 mt-2 underline" onClick={() => { const p = lisbonParts(new Date(+lisbonInstant(s.date, s.time) - 30 * 60000)); setFrequency('none'); setEditing({ id: crypto.randomUUID(), title: `Warmup: ${s.title}`, date: p.date, time: p.time, durationMinutes: 30, category: 'warmup', completed: false }); }}>Sugerir warmup</button>}
          </article>;
        })}</section>)}
    </div>
    {editing && <form className="rounded-xl border border-[#252A33] bg-[#171B22] p-5 space-y-4" onSubmit={e => { e.preventDefault(); save(); }}><h3 className="font-semibold">Editar atividade</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <label>Nome<input required aria-label="Nome do evento" className="block w-full bg-[#111419] p-2 rounded" value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} /></label>
        <label>Tipo<select aria-label="Tipo do evento" className="block w-full bg-[#111419] p-2 rounded" value={editing.kind || editing.category} onChange={e => { const v = e.target.value, special = ['work', 'rest', 'tournament', 'premier', 'custom'].includes(v); setEditing({ ...editing, kind: special ? v as TrainingSession['kind'] : undefined, category: special ? 'warmup' : v as TrainingSession['category'] }); }}>{Object.entries(labels).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        <label>Data<input required aria-label="Data do evento" type="date" className="block bg-[#111419] p-2 rounded" value={editing.date} onChange={e => setEditing({ ...editing, date: e.target.value })} /></label>
        <label>Hora<input required aria-label="Hora do evento" type="time" className="block bg-[#111419] p-2 rounded" value={editing.time} onChange={e => setEditing({ ...editing, time: e.target.value })} /></label>
        <label>Duração prevista (min)<input required type="number" min="1" max="1440" className="block bg-[#111419] p-2 rounded w-full" value={editing.durationMinutes} onChange={e => setEditing({ ...editing, durationMinutes: +e.target.value })} /></label>
        <label>Duração real (min)<input type="number" min="0" className="block bg-[#111419] p-2 rounded w-full" value={editing.actualMinutes ?? ''} onChange={e => setEditing({ ...editing, actualMinutes: e.target.value ? Math.max(0, +e.target.value) : undefined })} /></label>
        <label>Repetir<select className="block bg-[#111419] p-2 rounded" value={frequency} onChange={e => setFrequency(e.target.value as typeof frequency)}><option value="none">Só esta ocorrência</option><option value="daily">Diariamente</option><option value="weekly">Semanalmente</option></select></label>
        {frequency !== 'none' && <label>Ocorrências<input required type="number" min="1" max="104" value={count} className="block bg-[#111419] p-2 rounded" onChange={e => setCount(+e.target.value)} /></label>}
      </div><label className="block">Notas<textarea className="block w-full bg-[#111419] p-2 rounded" value={editing.notes || ''} onChange={e => setEditing({ ...editing, notes: e.target.value })} /></label>
      <div className="flex flex-wrap gap-3"><Button type="submit">Guardar</Button><Button type="button" variant="outline" onClick={() => setEditing(null)}>Fechar</Button><Button type="button" variant="destructive" onClick={() => { if (window.confirm('Eliminar esta ocorrência?')) { onChangeSessions(sessions.filter(s => s.id !== editing.id)); setEditing(null); } }}>Eliminar ocorrência</Button></div>
    </form>}
  </div>;
}
