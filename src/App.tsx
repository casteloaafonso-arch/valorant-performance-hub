import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import type {
  AppState,
  AuthSession,
  CompeteSubTab,
  IntegrationsConfig,
  JournalEntry,
  KovaaksBenchmark,
  KovaaksRunRecord,
  LiveValorantStats,
  NavPage,
  PlayerProfile,
  PraccRecord,
  ProgressSubTab,
  RankedSessionState,
  SessionCategory,
  SettingsSubTab,
  SkillSnapshot,
  SupabaseConfig,
  TrainingSession,
  TrainSubTab,
  VodReview,
  WarmupPreset,
} from '@/types';
import { createCleanLiveState, createInitialState, INITIAL_RANKED_SESSION } from '@/data/seed';
import { supabasePushProfile, isSupabaseConfigured, loadLocalState, saveLocalState } from '@/lib/supabase';
import { calculateStreak, formatISODate, generateId, VALORANT_AGENTS } from '@/lib/utils';
import { useWarmupTimer } from '@/lib/useWarmupTimer';
import type { ProPlaylist } from '@/data/proPlaylists';
import { Sidebar, Header, MobileBottomNav } from '@/components/layout/Shell';
import { OnboardingModal } from '@/components/layout/OnboardingModal';
import { SubTabs } from '@/components/ui/layout';
import { CalendarSection } from '@/components/compete/SmartCalendar';
import { TeamSection } from '@/components/compete/TeamSection';
import { MatchHistoryPage } from '@/pages/MatchHistoryPage';
import { KovaaksDashboard } from '@/pages/KovaaksDashboard';
import { PersonalReferencePage } from '@/pages/PersonalReferencePage';
import { HomePage } from '@/pages/DailyHome';
import { WarmupPage } from '@/pages/WarmupPage';
import { PlaylistsPage } from '@/pages/PlaylistsPage';
import { TrainingPage } from '@/pages/TrainingPage';
import { PraccsPage } from '@/pages/PraccsPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { VodsPage } from '@/pages/VodsPage';
import { JournalPage } from '@/pages/JournalPage';
import { IntegrationsPage } from '@/pages/IntegrationsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { restoreBackup } from '@/lib/backup';
import { integrationHeaders } from '@/lib/integrationTransport';
import { usePraccNotifications } from '@/lib/usePraccNotifications';
import { pullCloud, pushHistory } from '@/lib/cloud';
import { applyTrainingEvidence, reconcilePraccCalendar } from '@/lib/calendar';
import { fetchValorantLiveData } from '@/lib/integrations';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, SelectField, Textarea } from '@/components/ui/controls';
import { Button } from '@/components/ui/button';

function hydrateState(): AppState {
  const base = createInitialState();
  const saved = loadLocalState();
  if (!saved) return base;
  return {
    ...base,
    ...saved,
    profile: { ...base.profile, ...(saved.profile || {}) },
    supabaseConfig: { ...base.supabaseConfig, ...(saved.supabaseConfig || {}) },
    integrations: { ...base.integrations, ...(saved.integrations || {}) },
    praccs: Array.isArray(saved.praccs) ? saved.praccs : base.praccs,
    rankedSession: saved.rankedSession ? { ...INITIAL_RANKED_SESSION, ...saved.rankedSession } : base.rankedSession,
    journalEntries: Array.isArray(saved.journalEntries) ? saved.journalEntries : base.journalEntries,
    roadmapChecked: saved.roadmapChecked && typeof saved.roadmapChecked === 'object' ? saved.roadmapChecked : base.roadmapChecked,
    fadeExperimentGames: typeof saved.fadeExperimentGames === 'number' ? saved.fadeExperimentGames : base.fadeExperimentGames,
    kovaaksRuns: Array.isArray(saved.kovaaksRuns) ? saved.kovaaksRuns : [],
    favoritePlaylists: Array.isArray(saved.favoritePlaylists) ? saved.favoritePlaylists : base.favoritePlaylists,
    liveValorant: saved.liveValorant ?? null,
  };
}

export function App() {
  const [state, setState] = useState<AppState>(() => hydrateState());
  usePraccNotifications(state.sessions, !!state.integrations.notificationsEnabled);
  const latestState = useRef(state); latestState.current = state;
  const [activePage, setActivePage] = useState<NavPage>(() => ['home','train','compete','progress','settings'].includes(location.hash.split('/')[1]) ? location.hash.split('/')[1] as NavPage : 'home');
  const [trainTab, setTrainTab] = useState<TrainSubTab>(() => location.hash.includes('/train/') && ['warmup','playlists','history','kovaaks'].includes(location.hash.split('/')[2]) ? location.hash.split('/')[2] as TrainSubTab : 'warmup');
  const [competeTab, setCompeteTab] = useState<CompeteSubTab>(() => location.hash.includes('/compete/') && ['praccs','calendar','team','ranked'].includes(location.hash.split('/')[2]) ? location.hash.split('/')[2] as CompeteSubTab : 'praccs');
  const [progressTab, setProgressTab] = useState<ProgressSubTab>(() => location.hash.includes('/progress/') && ['charts','vods','journal','reference'].includes(location.hash.split('/')[2]) ? location.hash.split('/')[2] as ProgressSubTab : 'charts');
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>(() => location.hash.includes('/settings/') && ['profile','data','cloud'].includes(location.hash.split('/')[2]) ? location.hash.split('/')[2] as SettingsSubTab : 'profile');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);

  useEffect(() => {
    const refresh = (event: Event) => setState(p => ({ ...p, auth: (event as CustomEvent).detail }));
    window.addEventListener('hub-auth-refreshed', refresh);
    return () => window.removeEventListener('hub-auth-refreshed', refresh);
  }, []);

  useEffect(() => {
    const sub = activePage === 'train' ? trainTab : activePage === 'compete' ? competeTab : activePage === 'progress' ? progressTab : activePage === 'settings' ? settingsTab : '';
    history.replaceState(null, '', '#/' + activePage + (sub ? '/' + sub : ''));
  }, [activePage, trainTab, competeTab, progressTab, settingsTab]);

  // Quick Add Session Modal
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [sTitle, setSTitle] = useState('');
  const [sCat, setSCat] = useState<SessionCategory>('aim');
  const [sDate, setSDate] = useState(formatISODate(new Date()));
  const [sTime, setSTime] = useState('19:00');
  const [sMin, setSMin] = useState('30');
  const [sNotes, setSNotes] = useState('');

  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleCompleteWarmup = useCallback((preset: WarmupPreset, elapsedMinutes: number) => {
    const newSession: TrainingSession = {
      id: generateId('wu'),
      title: `${preset.name} (${elapsedMinutes}m)`,
      category: 'warmup',
      date: formatISODate(new Date()),
      time: new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
      durationMinutes: elapsedMinutes,
      completed: true,
      notes: `Warmup concluído automaticamente (${preset.exercises.length} exercícios).`,
    };
    setState((prev) => ({ ...prev, sessions: [newSession, ...prev.sessions] }));
  }, []);

  const timer = useWarmupTimer({
    warmups: state.warmups,
    profile: state.profile,
    onCompletePreset: handleCompleteWarmup,
  });

  const streak = useMemo(() => calculateStreak(state.sessions), [state.sessions]);
  const todayIso = formatISODate(new Date());

  const updateProfile = useCallback((patch: Partial<PlayerProfile>) => {
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  }, []);

  const toggleSession = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
    }));
  }, []);

  const deleteSession = useCallback((id: string) => {
    setState((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s.id !== id) }));
  }, []);

  const toggleGoalItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        weeklyGoalChecklist: prev.profile.weeklyGoalChecklist.map((g) =>
          g.id === id ? { ...g, done: !g.done } : g
        ),
      },
    }));
  }, []);

  const addGoalItem = useCallback((label: string) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        weeklyGoalChecklist: [...prev.profile.weeklyGoalChecklist, { id: generateId('wg'), label, done: false }],
      },
    }));
    toast.success('Objetivo adicionado!');
  }, []);

  const updateWarmup = useCallback((preset: WarmupPreset) => {
    setState((prev) => ({
      ...prev,
      warmups: prev.warmups.map((w) => (w.id === preset.id ? preset : w)),
    }));
  }, []);

  const openNewSession = useCallback(
    (date?: string, preset?: { title: string; category: SessionCategory; durationMinutes: number; notes: string }) => {
      setSDate(date || todayIso);
      setSTitle(preset?.title || '');
      setSCat(preset?.category || 'aim');
      setSMin(String(preset?.durationMinutes || 30));
      setSNotes(preset?.notes || '');
      setSessionModalOpen(true);
    },
    [todayIso]
  );

  const handleSaveNewSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sTitle.trim()) {
      toast.error('Dá um nome à sessão.');
      return;
    }
    const created: TrainingSession = {
      id: generateId('ses'),
      title: sTitle.trim(),
      category: sCat,
      date: sDate,
      time: sTime,
      durationMinutes: Math.max(5, Number(sMin) || 30),
      completed: false,
      notes: sNotes.trim() || undefined,
    };
    setState((prev) => ({ ...prev, sessions: [created, ...prev.sessions] }));
    setSessionModalOpen(false);
    toast.success('Sessão agendada!');
  };

  const addVod = useCallback((vod: VodReview) => {
    setState((prev) => ({
      ...prev,
      vods: [vod, ...prev.vods],
      profile: prev.profile,
    }));
  }, []);

  const deleteVod = useCallback((id: string) => {
    setState((prev) => ({ ...prev, vods: prev.vods.filter((v) => v.id !== id) }));
  }, []);

  const updateBenchmark = useCallback((id: string, newScore: number) => {
    setState((prev) => ({
      ...prev,
      benchmarks: prev.benchmarks.map((b) =>
        b.id === id ? { ...b, currentScore: newScore, updatedAt: formatISODate(new Date()) } : b
      ),
    }));
  }, []);

  const addSnapshot = useCallback((snap: SkillSnapshot) => {
    setState((prev) => ({ ...prev, snapshots: [...prev.snapshots, snap] }));
  }, []);

  const handleUpdateIntegrations = useCallback((patch: Partial<IntegrationsConfig>) => {
    setState((prev) => ({ ...prev, integrations: { ...prev.integrations, ...patch } }));
  }, []);

  const handleApplyValorantStats = useCallback((stats: LiveValorantStats) => {
    setState((prev) => {
      
      return {
        ...prev,
        matchHistory: [...new Map([...(prev.matchHistory || []), ...stats.lastMatches].map(m => [m.matchId, m])).values()],
        rrHistory: [...(prev.rrHistory || []), { fetchedAt: stats.fetchedAt, rank: stats.currentRank, rr: stats.currentRr }],
        liveValorant: stats,
        profile: {
          ...prev.profile,
          currentRank: stats.currentRank,
          currentRr: stats.currentRr,
          
        },
        snapshots: prev.snapshots,
        integrations: {
          ...prev.integrations,
          lastValorantSync: stats.fetchedAt,
          dataMode: 'live',
        },
      };
    });
  }, []);

  useEffect(() => {
    if (!state.integrations.autoSyncOnLoad || !state.integrations.proxyUrl || state.auth?.provider !== 'supabase') return;
    let cancelled = false;
    const sync = async () => {
      const result = await fetchValorantLiveData(state.profile.riotId, state.profile.region, state.integrations);
      if (cancelled) return;
      if (result.stats) handleApplyValorantStats(result.stats);
      setState(p => ({ ...p, integrations: { ...p.integrations, lastError: result.error || null } }));
    };
    void sync();
    const interval = window.setInterval(sync, Math.max(5, state.integrations.syncIntervalMinutes || 15) * 60000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [state.integrations.autoSyncOnLoad, state.integrations.proxyUrl, state.integrations.syncIntervalMinutes, state.profile.riotId, state.profile.region, state.auth?.userId, handleApplyValorantStats]);

  useEffect(() => {
    if (state.auth?.provider !== 'supabase') return;
    let cancelled = false;
    const receive = async () => {
      try {
        const initial = latestState.current;
        const cloud = await pullCloud(initial.supabaseConfig, initial.auth!, initial, false);
        if (cancelled) return;
        setState(current => {
          if (current.auth?.userId !== initial.auth?.userId) return current;
          const runs = [...new Map([...current.kovaaksRuns, ...cloud.kovaaksRuns].map(r => [r.id, r])).values()];
          const imported = cloud.sessions.filter(s => s.id.startsWith('pracc_'));
          const sessions = applyTrainingEvidence([...new Map([...current.sessions, ...imported].map(s => [s.id, s])).values()], runs);
          const newer = cloud.liveValorant && (!current.liveValorant || cloud.liveValorant.fetchedAt > current.liveValorant.fetchedAt);
          return { ...current, sessions, kovaaksRuns: runs, benchmarks: cloud.benchmarks,
            matchHistory: [...new Map([...(current.matchHistory || []), ...(cloud.matchHistory || [])].map(m => [m.matchId, m])).values()],
            rrHistory: [...new Map([...(current.rrHistory || []), ...(cloud.rrHistory || [])].map(r => [r.fetchedAt, r])).values()],
            praccs: [...new Map([...current.praccs, ...cloud.praccs.filter(p => p.id.startsWith('external_'))].map(p => [p.id, p])).values()],
            liveValorant: newer ? cloud.liveValorant : current.liveValorant, profile: newer ? { ...current.profile, currentRank: cloud.liveValorant!.currentRank, currentRr: cloud.liveValorant!.currentRr } : current.profile };
        });
      } catch (e) { if (!cancelled) setState(p => ({ ...p, integrations: { ...p.integrations, lastError: (e as Error).message } })); }
    };
    void receive();
    const timer = window.setInterval(receive, 5 * 60000);
    window.addEventListener('online', receive);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener('online', receive); };
  }, [state.auth?.userId, state.supabaseConfig.url]);

  useEffect(() => {
    if (state.auth?.provider !== 'supabase' || !state.liveValorant) return;
    void pushHistory(state.supabaseConfig, state.auth, state).catch(error => setState(p => ({ ...p, integrations: { ...p.integrations, lastError: error.message } })));
  }, [state.liveValorant?.fetchedAt, state.auth?.userId]);

  useEffect(() => {
    if (state.auth?.provider !== 'supabase') return;
    const refresh = () => { void integrationHeaders().catch(() => {}); };
    refresh(); const timer = window.setInterval(refresh, 60000); return () => window.clearInterval(timer);
  }, [state.auth?.userId]);

  useEffect(() => {
    if (!state.integrations.autoSaveCloud || state.auth?.provider !== 'supabase') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const result = await supabasePushProfile(state.supabaseConfig, state.auth!, state);
      if (!cancelled) setState(p => ({ ...p, lastSyncedAt: result.ok ? new Date().toISOString() : p.lastSyncedAt, integrations: { ...p.integrations, lastError: result.ok ? null : result.error || 'Falha ao guardar cloud.' } }));
    }, 3000);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [state.integrations.autoSaveCloud, state.auth?.userId, state.profile, state.sessions, state.kovaaksRuns, state.praccs, state.vods, state.journalEntries, state.warmups, state.favoritePlaylists, state.benchmarks, state.roadmapChecked, state.fadeExperimentGames]);

  const changeAuth = (auth: AuthSession | null) => setState(previous => {
    saveLocalState(previous);
    if (!auth) return { ...createInitialState(), supabaseConfig: previous.supabaseConfig, auth: null };
    if (localStorage.getItem('vphub_user_' + auth.userId) || previous.auth?.provider === 'supabase' && previous.auth.userId !== auth.userId) {
      try {
        const saved = localStorage.getItem('vphub_user_' + auth.userId);
        return { ...createInitialState(), ...(saved ? JSON.parse(saved) : {}), supabaseConfig: previous.supabaseConfig, auth };
      } catch { return { ...createInitialState(), supabaseConfig: previous.supabaseConfig, auth }; }
    }
    return { ...previous, auth };
  });

  const handleApplyKovaaksImport = useCallback((benchmarks: KovaaksBenchmark[], runs: KovaaksRunRecord[]) => {
    setState((prev) => ({ ...prev, benchmarks, kovaaksRuns: runs, sessions: applyTrainingEvidence(prev.sessions, runs) }));
  }, []);

  const handleImportMatchToVod = useCallback((vod: VodReview) => {
    setState((prev) => {
      if (prev.vods.some((v) => v.id === vod.id)) return prev;
      return { ...prev, vods: [vod, ...prev.vods] };
    });
    setActivePage('progress');
    setProgressTab('vods');
  }, []);

  const handleClearDemoData = useCallback(() => {
    setState((prev) => createCleanLiveState(prev));
  }, []);

  const handleToggleFavoritePlaylist = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      favoritePlaylists: prev.favoritePlaylists.includes(id)
        ? prev.favoritePlaylists.filter((x) => x !== id)
        : [...prev.favoritePlaylists, id],
    }));
  }, []);

  const handleAddPlaylistToWarmup = useCallback((pl: ProPlaylist) => {
    const newEx = {
      id: generateId('plx'),
      title: `KovaaK’s — ${pl.name}`,
      durationSec: pl.category === 'warmup' ? 300 : 480,
      category: pl.category === 'micro' ? ('static' as const) : pl.category === 'flicks' ? ('dynamic' as const) : ('custom' as const),
      tool: 'KovaaK’s',
      playlistLabel: `${pl.name} (${pl.sens} @ ${pl.dpi})`,
      shareCode: pl.code,
      focusTip: `Pro: ${pl.sens} sens · ${pl.dpi} DPI (${pl.edpi} eDPI). Cola o Share Code em Online Playlists.`,
    };
    setState((prev) => ({
      ...prev,
      warmups: prev.warmups.map((w) => (w.mode === 'custom' ? { ...w, exercises: [...w.exercises, newEx] } : w)),
    }));
    toast.success(`"${pl.name}" adicionada ao teu Custom Warmup!`);
  }, []);

  const handleLogPlaylistDone = useCallback((pl: ProPlaylist, minutes: number) => {
    const ses: TrainingSession = {
      id: generateId('pls'),
      title: `KovaaK’s: ${pl.name}`,
      category: pl.category === 'warmup' ? 'warmup' : 'aim',
      date: formatISODate(new Date()),
      time: new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
      durationMinutes: minutes,
      completed: true,
      notes: `Share Code: ${pl.code} · Sens pro: ${pl.sens} / ${pl.dpi} DPI (${pl.edpi} eDPI)`,
    };
    setState((prev) => ({ ...prev, sessions: [ses, ...prev.sessions] }));
    toast.success(`"${pl.name}" registada hoje (+${minutes} min)!`);
  }, []);

  const handleAddPracc = useCallback((pracc: PraccRecord) => {
    setState(prev => {
      const existing = prev.praccs.find(p => p.id === pracc.id || !!pracc.externalId && p.externalId === pracc.externalId);
      const linkedSessionId = existing?.linkedSessionId || 'session_' + pracc.id;
      const durationMinutes = pracc.durationMinutes || (pracc.format === 'Bo1' ? 45 : pracc.format === 'Bo2' ? 90 : 135);
      const session: TrainingSession = { id: linkedSessionId, title: 'Pracc vs ' + pracc.opponent, date: pracc.date, time: pracc.time, durationMinutes, completed: pracc.status === 'Concluída', cancelled: pracc.status === 'Cancelada', category: 'scrim', notes: pracc.teamGoal, externalId: pracc.externalId };
      return { ...prev, praccs: [...prev.praccs.filter(p => p.id !== existing?.id), { ...existing, ...pracc, linkedSessionId }], sessions: [...prev.sessions.filter(s => s.id !== linkedSessionId), session] };
    });
  }, []);

  const handleUpdatePracc = useCallback((pracc: PraccRecord) => {
    const durMin = pracc.durationMinutes || (pracc.format === 'Bo1' ? 45 : pracc.format === 'Bo2' ? 90 : 135);
    setState((prev) => ({
      ...prev,
      praccs: prev.praccs.map((p) => (p.id === pracc.id ? pracc : p)),
      sessions: pracc.linkedSessionId
        ? prev.sessions.map((s) =>
            s.id === pracc.linkedSessionId
              ? {
                  ...s,
                  title: `Pracc vs ${pracc.opponent} (${pracc.format})`,
                  date: pracc.date,
                  time: pracc.time,
                  durationMinutes: durMin,
                  completed: pracc.status === 'Concluída',
                  cancelled: pracc.status === 'Cancelada',
                  notes: pracc.teamGoal,
                }
              : s
          )
        : prev.sessions,
    }));
  }, []);

  const handleDeletePracc = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.praccs.find((p) => p.id === id);
      return {
        ...prev,
        praccs: prev.praccs.filter((p) => p.id !== id),
        sessions: target?.linkedSessionId
          ? prev.sessions.filter((s) => s.id !== target.linkedSessionId)
          : prev.sessions,
      };
    });
  }, []);

  const handleUpdateRankedSession = useCallback((next: RankedSessionState) => {
    setState((prev) => ({ ...prev, rankedSession: next }));
  }, []);

  const startWarmupMode = useCallback(
    (mode?: 'ranked' | 'scrim' | 'tournament' | 'custom') => {
      if (mode) {
        const preset = state.warmups.find((w) => w.mode === mode);
        if (preset) timer.selectPreset(preset.id);
      }
      setActivePage('train');
      setTrainTab('warmup');
    },
    [state.warmups, timer]
  );

  const handleTriggerInstall = async () => {
    const promptEv = installPrompt as unknown as { prompt: () => Promise<void> } | null;
    if (!promptEv?.prompt) return;
    await promptEv.prompt();
    setInstallPrompt(null);
  };

  const supabaseActive = isSupabaseConfigured(state.supabaseConfig) && state.auth?.provider === 'supabase';

  return (
    <div className="min-h-screen text-zinc-100">
      <Toaster theme="dark" position="top-right" richColors closeButton />

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(v => !v)}
        activePage={activePage}
        onNavigate={setActivePage}
        profile={state.profile}
        streak={streak}
        supabaseActive={supabaseActive}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className={`${sidebarCollapsed ? "lg:pl-20" : "lg:pl-56"} flex flex-col min-h-screen`}>
        <Header
          activePage={activePage}
          profile={state.profile}
          onToggleSound={() => updateProfile({ soundEnabled: !state.profile.soundEnabled })}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenTimer={() => startWarmupMode()}
          activeTimerBadge={timer.activeBadge}
        />

        <main className="flex-1 px-4 sm:px-8 py-6 pb-24 lg:pb-12 max-w-[1280px] w-full mx-auto space-y-6">
          {/* 1. INÍCIO */}
          {activePage === 'home' && (
            <div className="space-y-4"><div className="flex flex-wrap gap-3 items-center"><Button variant="outline" onClick={() => { setActivePage('compete'); setCompeteTab('calendar'); }}>Abrir calendário</Button><span className="text-xs text-zinc-400">HenrikDev: {state.integrations.lastValorantSync || 'por configurar'} · KovaaK’s: {state.integrations.lastKovaaksSync || 'por configurar'} · PRACC: importação · Supabase: {supabaseActive ? 'autenticado' : 'local'}</span>{state.integrations.lastError && <p role="alert" className="text-sm text-amber-400">{state.integrations.lastError}</p>}</div><HomePage
              profile={state.profile}
              sessions={state.sessions}
              praccs={state.praccs}
              rankedSession={state.rankedSession}
              snapshots={state.snapshots}
              liveValorant={state.liveValorant}
              streak={streak}
              onStartWarmup={() => startWarmupMode()}
              onOpenActivity={(type) => {
                if (type === 'pracc' || type === 'ranked') {
                  setActivePage('compete');
                  setCompeteTab('praccs');
                } else if (type === 'playlists') {
                  setActivePage('train');
                  setTrainTab('playlists');
                } else {
                  startWarmupMode();
                }
              }}
              onToggleSession={toggleSession}
              onToggleGoalItem={toggleGoalItem}
              onAddGoalItem={addGoalItem}
            /></div>
          )}

          {/* 2. TREINAR */}
          {activePage === 'train' && (
            <div className="space-y-6">
              <SubTabs<TrainSubTab>
                value={trainTab}
                onChange={setTrainTab}
                items={[
                  { id: 'kovaaks', label: 'KovaaK’s' },
                  { id: 'warmup', label: 'Warmup & Timer' },
                  { id: 'playlists', label: 'Playlists Pros', count: 102 },
                  { id: 'history', label: 'Histórico & Drills', count: state.sessions.length },
                ]}
              />
              {trainTab === 'kovaaks' && <KovaaksDashboard runs={state.kovaaksRuns} onConfigure={() => { setActivePage('settings'); setSettingsTab('data'); }} />}
              {trainTab === 'warmup' && (
                <WarmupPage
                  warmups={state.warmups}
                  profile={state.profile}
                  timer={timer}
                  onUpdateProfile={updateProfile}
                  onUpdateWarmup={updateWarmup}
                />
              )}
              {trainTab === 'playlists' && (
                <PlaylistsPage
                  profile={state.profile}
                  favorites={state.favoritePlaylists}
                  onToggleFavorite={handleToggleFavoritePlaylist}
                  onAddToCustomWarmup={handleAddPlaylistToWarmup}
                  onLogPlaylistDone={handleLogPlaylistDone}
                />
              )}
              {trainTab === 'history' && (
                <TrainingPage
                  sessions={state.sessions}
                  onToggleSession={toggleSession}
                  onDeleteSession={deleteSession}
                  onOpenNewSession={openNewSession}
                />
              )}
            </div>
          )}

          {/* 3. COMPETITIVO */}
          {activePage === 'compete' && (
            <div className="space-y-6">
              <SubTabs<CompeteSubTab>
                value={competeTab}
                onChange={setCompeteTab}
                items={[
                  { id: 'ranked', label: 'Ranked' },
                  { id: 'praccs', label: 'Praccs & Ranked' },
                  { id: 'calendar', label: 'Calendário' },
                  { id: 'team', label: 'Krypto Gaming' },
                ]}
              />
              {competeTab === 'ranked' && <MatchHistoryPage matches={state.matchHistory || state.liveValorant?.lastMatches || []} onImport={handleImportMatchToVod} />}
              {competeTab === 'praccs' && (
                <PraccsPage
                  praccs={state.praccs}
                  rankedSession={state.rankedSession}
                  mainAgent={state.profile.mainAgent}
                  onAddPracc={handleAddPracc}
                  onUpdatePracc={handleUpdatePracc}
                  onDeletePracc={handleDeletePracc}
                  onUpdateRankedSession={handleUpdateRankedSession}
                  onStartScrimWarmup={() => startWarmupMode('scrim')}
                  onStartRankedWarmup={() => startWarmupMode('ranked')}
                />
              )}
              {competeTab === 'calendar' && (
                <CalendarSection
                  onChangeSessions={(sessions) => setState(p => ({ ...p, sessions, praccs: reconcilePraccCalendar(p.praccs, p.sessions, sessions) }))}
                  sessions={state.sessions}
                  onToggleSession={toggleSession}
                  onQuickAddSession={(date) => openNewSession(date)}
                />
              )}
              {competeTab === 'team' && <TeamSection personalReference={state.personalReference} />}
            </div>
          )}

          {/* 4. EVOLUÇÃO */}
          {activePage === 'progress' && (
            <div className="space-y-6">
              <SubTabs<ProgressSubTab>
                value={progressTab}
                onChange={setProgressTab}
                items={[
                  { id: 'reference', label: 'Referência histórica' },
                  { id: 'charts', label: 'Gráficos & Benchmarks' },
                  { id: 'vods', label: 'VOD & Erros', count: state.vods.length },
                  { id: 'journal', label: 'Diário & Plano', count: state.journalEntries.length },
                ]}
              />
              {progressTab === 'reference' && <PersonalReferencePage reference={state.personalReference} />}
              {progressTab === 'charts' && (
                <AnalyticsPage
                  snapshots={state.snapshots}
                  benchmarks={state.benchmarks}
                  vods={state.vods}
                  sessions={state.sessions}
                  onUpdateBenchmark={updateBenchmark}
                  onAddSnapshot={addSnapshot}
                />
              )}
              {progressTab === 'vods' && (
                <VodsPage
                  vods={state.vods}
                  mainAgent={state.profile.mainAgent}
                  onAddVod={addVod}
                  onDeleteVod={deleteVod}
                />
              )}
              {progressTab === 'journal' && (
                <JournalPage
                  entries={state.journalEntries}
                  roadmapChecked={state.roadmapChecked}
                  fadeExperimentGames={state.fadeExperimentGames}
                  onAddEntry={(entry: JournalEntry) =>
                    setState((prev) => ({ ...prev, journalEntries: [entry, ...prev.journalEntries] }))
                  }
                  onDeleteEntry={(id: string) =>
                    setState((prev) => ({ ...prev, journalEntries: prev.journalEntries.filter((e) => e.id !== id) }))
                  }
                  onToggleRoadmap={(id: string) =>
                    setState((prev) => ({
                      ...prev,
                      roadmapChecked: { ...prev.roadmapChecked, [id]: !prev.roadmapChecked[id] },
                    }))
                  }
                  onAdjustFadeGames={(delta: number) =>
                    setState((prev) => ({
                      ...prev,
                      fadeExperimentGames: Math.max(0, prev.fadeExperimentGames + delta),
                    }))
                  }
                />
              )}
            </div>
          )}

          {/* 5. DEFINIÇÕES */}
          {activePage === 'settings' && (
            <div className="space-y-6">
              <SubTabs<SettingsSubTab>
                value={settingsTab}
                onChange={setSettingsTab}
                items={[
                  { id: 'profile', label: 'Perfil & Mira' },
                  { id: 'data', label: 'Dados Reais' },
                  { id: 'cloud', label: 'Supabase & Backup' },
                ]}
              />
              {settingsTab === 'profile' && (
                <SettingsPage
                  section="profile"
                  state={state}
                  onUpdateProfile={updateProfile}
                  onUpdateSupabaseConfig={(cfg: SupabaseConfig) => setState((p) => ({ ...p, supabaseConfig: cfg }))}
                  onUpdateAuth={changeAuth}
                  onSyncTimestamp={(iso) => setState((p) => ({ ...p, lastSyncedAt: iso }))}
                  onImportState={(next) => setState(restoreBackup(next, state))}
                  onResetDemoData={() => setState(createInitialState())}
                  onOpenSetup={() => setSetupOpen(true)}
                  installPrompt={installPrompt}
                  onTriggerInstall={handleTriggerInstall}
                />
              )}
              {settingsTab === 'data' && (
                <IntegrationsPage
                  profile={state.profile}
                  integrations={state.integrations}
                  liveValorant={state.liveValorant}
                  benchmarks={state.benchmarks}
                  kovaaksRuns={state.kovaaksRuns}
                  onUpdateProfile={updateProfile}
                  onUpdateIntegrations={handleUpdateIntegrations}
                  onApplyValorantStats={handleApplyValorantStats}
                  onApplyKovaaksImport={handleApplyKovaaksImport}
                  onImportMatchToVod={handleImportMatchToVod}
                  onClearDemoData={handleClearDemoData}
                />
              )}
              {settingsTab === 'cloud' && (
                <SettingsPage
                  section="cloud"
                  state={state}
                  onUpdateProfile={updateProfile}
                  onUpdateSupabaseConfig={(cfg: SupabaseConfig) => setState((p) => ({ ...p, supabaseConfig: cfg }))}
                  onUpdateAuth={changeAuth}
                  onSyncTimestamp={(iso) => setState((p) => ({ ...p, lastSyncedAt: iso }))}
                  onImportState={(next) => setState(restoreBackup(next, state))}
                  onResetDemoData={() => setState(createInitialState())}
                  installPrompt={installPrompt}
                  onTriggerInstall={handleTriggerInstall}
                />
              )}
            </div>
          )}
        </main>
      </div>

      <MobileBottomNav activePage={activePage} onNavigate={setActivePage} />

      <OnboardingModal
        open={setupOpen}
        onOpenChange={setSetupOpen}
        profile={state.profile}
        integrations={state.integrations}
        rankedSession={state.rankedSession}
        onSave={({ profilePatch, integrationsPatch, rankedLimits, clearDemo }) => {
          setState((prev) => {
            const base = clearDemo ? createCleanLiveState(prev) : prev;
            return {
              ...base,
              profile: { ...base.profile, ...profilePatch },
              integrations: { ...base.integrations, ...integrationsPatch },
              rankedSession: {
                ...base.rankedSession,
                maxGames: rankedLimits.maxGames,
                maxConsecutiveLosses: rankedLimits.maxConsecutiveLosses,
              },
            };
          });
          if (clearDemo) {
            setActivePage('settings');
            setSettingsTab('data');
          }
        }}
      />

      {/* Quick Add Training Session Modal */}
      <Dialog open={sessionModalOpen} onOpenChange={setSessionModalOpen}>
        <DialogContent title="Agendar Sessão" description="Adiciona um novo bloco ao calendário.">
          <form onSubmit={handleSaveNewSession} className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Título *</label>
              <Input value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="Ex: KovaaK’s Rotina 30m" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Categoria</label>
                <SelectField value={sCat} onChange={(e) => setSCat(e.target.value as SessionCategory)}>
                  <option value="warmup">Warmup</option>
                  <option value="aim">Aim / KovaaK’s</option>
                  <option value="deathmatch">Deathmatch</option>
                  <option value="vod">VOD Review</option>
                  <option value="movement">Movimento</option>
                  <option value="utility">Utilidade</option>
                  <option value="scrim">Pracc / Scrim</option>
                  <option value="ranked">Ranked</option>
                </SelectField>
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Duração (min)</label>
                <Input type="number" min={5} value={sMin} onChange={(e) => setSMin(e.target.value)} className="font-mono" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Data</label>
                <Input type="date" value={sDate} onChange={(e) => setSDate(e.target.value)} />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Hora</label>
                <Input type="time" value={sTime} onChange={(e) => setSTime(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase text-zinc-400 block mb-1">Notas (opcional)</label>
              <Textarea value={sNotes} onChange={(e) => setSNotes(e.target.value)} placeholder="Objetivo desta sessão..." />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setSessionModalOpen(false)}>Cancelar</Button>
              <Button type="submit">Agendar</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default App;
