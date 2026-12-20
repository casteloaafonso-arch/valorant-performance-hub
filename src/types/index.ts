export type NavPage = 'home' | 'train' | 'compete' | 'progress' | 'settings';
export type TrainSubTab = 'warmup' | 'playlists' | 'history' | 'kovaaks';
export type CompeteSubTab = 'praccs' | 'calendar' | 'team' | 'ranked';
export type ProgressSubTab = 'charts' | 'vods' | 'journal' | 'reference';
export type SettingsSubTab = 'profile' | 'data' | 'cloud';

export type WarmupMode = 'ranked' | 'scrim' | 'tournament' | 'custom';

export type ExerciseCategory =
  | 'mobility'
  | 'tracking'
  | 'static'
  | 'dynamic'
  | 'range'
  | 'deathmatch'
  | 'mental'
  | 'custom';

export type SessionCategory =
  | 'warmup'
  | 'aim'
  | 'deathmatch'
  | 'vod'
  | 'movement'
  | 'utility'
  | 'scrim'
  | 'ranked';

export interface WeeklyGoalItem {
  id: string;
  label: string;
  done: boolean;
}

export interface PlayerProfile {
  displayName: string;
  riotId: string;
  region: 'EU' | 'NA' | 'BR' | 'AP' | 'KR';
  currentRank: string;
  currentRr: number;
  targetRank: string;
  targetRr: number;
  mainAgent: string;
  role: 'Duelista' | 'Iniciador' | 'Controlador' | 'Sentinela';
  secondaryAgents: string[];
  teamName?: string;
  praccSchedule?: string;
  weeklyTargetMinutes: number;
  weeklyGoalTitle: string;
  weeklyGoalChecklist: WeeklyGoalItem[];
  sensitivity: number;
  dpi: number;
  resolution: string;
  crosshairCode: string;
  soundEnabled: boolean;
  soundVolume: number; // 0..1
  countdownBeeps: boolean;
}

export interface WarmupExercise {
  id: string;
  title: string;
  durationSec: number;
  category: ExerciseCategory;
  tool: string;
  focusTip: string;
  playlistLabel?: string;
  shareCode?: string;
}

export interface WarmupPreset {
  id: string;
  name: string;
  mode: WarmupMode;
  tagline: string;
  description: string;
  exercises: WarmupExercise[];
  isDefault?: boolean;
}

export interface TrainingSession {
  id: string;
  title: string;
  category: SessionCategory;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes: number;
  completed: boolean;
  kind?: 'work' | 'rest' | 'tournament' | 'premier' | 'custom';
  actualMinutes?: number;
  externalId?: string;
  cancelled?: boolean;
  seriesId?: string;
  source?: 'manual' | 'ics' | 'routine' | 'kovaaks';
  notes?: string;
  block?: 'Manhã' | 'Tarde' | 'Noite';
}

export interface SkillSnapshot {
  id: string;
  date: string;
  label: string;
  staticClicking: number;
  dynamicClicking: number;
  tracking: number;
  crosshairPlacement: number;
  movement: number;
  gameSense: number;
  utilityComms: number;
  rrTotal: number;
  hsPct: number;
  kdRatio: number;
  winRate: number;
}

export type MistakeCategory =
  | 'Overpeeking'
  | 'Posicionamento'
  | 'Economia'
  | 'Utilidade'
  | 'Comunicação'
  | 'Timing / Rotações'
  | 'Mental / Tilt'
  | 'Crosshair Placement';

export interface VodReview {
  id: string;
  matchDate: string;
  map: string;
  agent: string;
  result: 'W' | 'L' | 'D';
  score: string;
  kills: number;
  deaths: number;
  assists: number;
  hsPct: number;
  acs: number;
  rrDelta: number;
  mistakes: MistakeCategory[];
  notes: string;
  actionRule: string;
  vodUrl?: string;
}

export interface KovaaksBenchmark {
  id: string;
  scenario: string;
  category: 'Static' | 'Dynamic' | 'Tracking' | 'Switching';
  currentScore: number;
  targetScore: number;
  unit: string;
  updatedAt: string;
  source?: 'demo' | 'csv' | 'api' | 'manual';
  accuracyPct?: number;
  runsCount?: number;
}

export interface KovaaksRunRecord {
  id: string;
  scenario: string;
  score: number;
  accuracyPct: number;
  hits: number;
  misses: number;
  kills: number;
  avgTtk: number | null;
  playedAt: string; // ISO date or YYYY-MM-DD HH:mm
  source: 'csv' | 'api';
  durationSeconds?: number;
  accuracyAvailable?: boolean;
}

export interface RealMatchRecord {
  matchId: string;
  date: string; // YYYY-MM-DD
  map: string;
  agent: string;
  result: 'W' | 'L' | 'D';
  score: string;
  kills: number;
  deaths: number;
  assists: number;
  hsPct: number;
  acs: number;
  rrDelta: number;
  mode: string;
  startedAt?: string;
  durationSeconds?: number;
  adr?: number;
  kast?: number;
  rrAvailable?: boolean;
  source?: 'henrikdev';
}

export interface LiveValorantStats {
  currentRank: string;
  currentRr: number;
  peakRank: string;
  elo: number;
  lastRrDelta: number | null;
  lastMatches: RealMatchRecord[];
  winRatePct: number;
  kdRatio: number;
  hsPct: number;
  avgAcs: number;
  topAgent: string;
  fetchedAt: string;
  accountCardUrl?: string;
  rankIconUrl?: string;
}

export interface IntegrationsConfig {
  henrikApiKey: string;
  proxyUrl: string; // Optional CORS proxy / Supabase Edge Function URL
  kovaaksUsername: string;
  autoSyncOnLoad: boolean;
  lastValorantSync: string | null;
  lastKovaaksSync: string | null;
  dataMode: 'demo' | 'live';
  syncIntervalMinutes?: number;
  notificationsEnabled?: boolean;
  autoSaveCloud?: boolean;
  lastError?: string | null;
}

export interface AuthSession {
  userId: string;
  email: string;
  displayName: string;
  provider: 'local' | 'supabase';
  accessToken?: string;
  expiresAt?: string;
  refreshToken?: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export type PraccStatus = 'Agendada' | 'Confirmada' | 'Concluída' | 'Cancelada';

export interface PraccMapResult {
  map: string;
  agent: string;
  score: string; // ex: "13-9"
  result: 'W' | 'L' | 'D' | 'Pendente';
}

export interface PraccRecord {
  id: string;
  externalId?: string;
  durationMinutes?: number;
  opponent: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  format: 'Bo1' | 'Bo2' | 'Bo3';
  status: PraccStatus;
  maps: PraccMapResult[];
  teamGoal: string;
  contact?: string;
  server?: string;
  postNotes?: string;
  linkedSessionId?: string;
}

export interface RankedSessionState {
  active: boolean;
  wins: number;
  losses: number;
  rrDelta: number;
  maxGames: number;
  maxConsecutiveLosses: number;
  consecutiveLosses: number;
  games: { id: string; result: 'W' | 'L'; rr: number; note?: string; time: string }[];
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  sessionType: 'Ranked' | 'Pracc' | 'KovaaK’s' | 'Torneio' | 'VOD Review';
  didWell: string;
  biggestMistake: string;
  learned: string;
  tomorrowFocus: string;
  confidence: number; // 1..5
  focus: number; // 1..5
}

export interface AppState {
  personalReference?: Record<string, any>;
  matchHistory?: RealMatchRecord[];
  rrHistory?: { fetchedAt: string; rank: string; rr: number }[];
  profile: PlayerProfile;
  warmups: WarmupPreset[];
  sessions: TrainingSession[];
  praccs: PraccRecord[];
  rankedSession: RankedSessionState;
  snapshots: SkillSnapshot[];
  vods: VodReview[];
  journalEntries: JournalEntry[];
  roadmapChecked: Record<string, boolean>;
  fadeExperimentGames: number;
  benchmarks: KovaaksBenchmark[];
  kovaaksRuns: KovaaksRunRecord[];
  favoritePlaylists: string[];
  liveValorant: LiveValorantStats | null;
  integrations: IntegrationsConfig;
  auth: AuthSession | null;
  supabaseConfig: SupabaseConfig;
  lastSyncedAt: string | null;
}
