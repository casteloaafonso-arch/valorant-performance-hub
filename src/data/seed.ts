import type {
  AppState,
  JournalEntry,
  KovaaksBenchmark,
  PlayerProfile,
  PraccRecord,
  RankedSessionState,
  SkillSnapshot,
  TrainingSession,
  VodReview,
  WarmupPreset,
} from '@/types';
import { addDays, formatISODate } from '@/lib/utils';
import { getEnvSupabaseConfig } from '@/lib/supabase';

const today = new Date();
const d = (offset: number) => formatISODate(addDays(today, offset));

export const INITIAL_PROFILE: PlayerProfile = {
  displayName: 'Jogador',
  riotId: 'Jogador#EU',
  region: 'EU',
  currentRank: 'N/D',
  currentRr: 0,
  targetRank: 'Radiant',
  targetRr: 550,
  mainAgent: 'Fade',
  role: 'Iniciador',
  secondaryAgents: ['Sova', 'Clove'],
  teamName: 'Krypto Gaming',
  praccSchedule: '21:00–23:00 (EU)',
  weeklyTargetMinutes: 900,
  weeklyGoalTitle: 'Consistência, preparação e descanso',
  weeklyGoalChecklist: [
    { id: 'wg1', label: 'Manter sensibilidade fixa em 1600 DPI / 0,1 (160 eDPI) sem alterar após derrotas', done: true },
    { id: 'wg2', label: 'Cumprir rotina KovaaK’s 30 min (19:00–19:30) 5–6 dias esta semana', done: false },
    { id: 'wg3', label: 'Fazer 10–15 min Deathmatch (19:30–19:45) para transferir mira antes da pracc', done: false },
    { id: 'wg4', label: 'Jogar Fade sempre que mapa/comp permitirem (alvo: 30–40 jogos comparativos)', done: false },
    { id: 'wg5', label: 'Definir protocolos anti-rush & retake com a Krypto Gaming (21:00–23:00)', done: false },
  ],
  sensitivity: 0.1,
  dpi: 1600,
  resolution: '1920x1080 (HP 144 Hz)',
  crosshairCode: '0;P;c;5;h;0;f;0;0l;4;0o;2;0a;1;0f;0;1b;0',
  soundEnabled: true,
  soundVolume: 0.7,
  countdownBeeps: true,
};

export const INITIAL_WARMUPS: WarmupPreset[] = [
  {
    id: 'warmup_ranked',
    name: 'Ranked Warmup',
    mode: 'ranked',
    tagline: '15 MIN · ATIVAÇÃO RÁPIDA',
    description: 'Ativação limpa antes de fila Ranked com foco em Fade/Sova, precisão e zero fadiga (1600 DPI / 0,1).',
    isDefault: true,
    exercises: [
      {
        id: 'rk_1',
        title: 'Mobilidade de pulsos e mãos',
        durationSec: 60,
        category: 'mobility',
        tool: 'Off-PC',
        focusTip: 'Rotações suaves, soltar tensão nos ombros e pega relaxada no Viper V4 Pro.',
      },
      {
        id: 'rk_2',
        title: 'KovaaK’s — Precisão (160 eDPI)',
        durationSec: 180,
        category: 'static',
        tool: 'KovaaK’s',
        playlistLabel: 'Sato warm up 1 (0.1 @ 1600)',
        shareCode: 'KovaaKsBottingCornflowerStart',
        focusTip: 'Prioriza precisão acima de velocidade. Evita flicks descontrolados.',
      },
      {
        id: 'rk_3',
        title: 'KovaaK’s — Microajustes (160 eDPI)',
        durationSec: 180,
        category: 'static',
        tool: 'KovaaK’s',
        playlistLabel: 'Sato 4 (Microajustes) (0.1 @ 1600)',
        shareCode: 'KovaaKsTrollingVermilionIdentity',
        focusTip: 'Microajustes suaves com o Artisan Zero para ganhar consistência fina.',
      },
      {
        id: 'rk_4',
        title: 'Valorant Range — Strafer & Counter-Strafe',
        durationSec: 240,
        category: 'range',
        tool: 'Valorant Range',
        focusTip: 'Dispara só quando parado. Confirma sempre altura da cabeça.',
      },
      {
        id: 'rk_5',
        title: 'Deathmatch focado em Crosshair Placement',
        durationSec: 240,
        category: 'deathmatch',
        tool: 'Deathmatch',
        focusTip: 'Não olhes para o scoreboard. Transfere a mira do KovaaK’s para duelos reais.',
      },
    ],
  },
  {
    id: 'warmup_scrim',
    name: 'Pracc / Scrim Warmup',
    mode: 'scrim',
    tagline: '25 MIN · PRÉ-PRACC KRYPTO',
    description: 'Preparação antes das praccs das 21:00–23:00 com a Krypto Gaming — evita fadiga excessiva.',
    isDefault: true,
    exercises: [
      {
        id: 'sc_1',
        title: 'Mobilidade de mãos, pulsos e pescoço',
        durationSec: 120,
        category: 'mobility',
        tool: 'Off-PC',
        focusTip: 'Prepara a postura para 2h de pracc e calls como IGL.',
      },
      {
        id: 'sc_2',
        title: 'KovaaK’s — Tracking & Smoothness',
        durationSec: 240,
        category: 'tracking',
        tool: 'KovaaK’s',
        playlistLabel: 'Sato 2 (0.1 @ 1600)',
        shareCode: 'KovaaKsBloomingSmoothDrop',
        focusTip: 'Acompanha de forma suave no Artisan Zero sem tensar o pulso.',
      },
      {
        id: 'sc_3',
        title: 'KovaaK’s — Warmup Static',
        durationSec: 180,
        category: 'static',
        tool: 'KovaaK’s',
        playlistLabel: 'Sato warm up 2 (0.1 @ 1600)',
        shareCode: 'KovaaKsAdsingCamouflagedBuystation',
        focusTip: 'Movimentos limpos e paragens nítidas em cada alvo.',
      },
      {
        id: 'sc_4',
        title: 'KovaaK’s — Flicks & Dinâmica',
        durationSec: 180,
        category: 'dynamic',
        tool: 'KovaaK’s',
        playlistLabel: 'Sato 3 (Flicks) (0.1 @ 1600)',
        shareCode: 'KovaaKsTrackingTwitchySentinel',
        focusTip: 'Lê o movimento antes de clicar; prepara timing contra swings rápidos.',
      },
      {
        id: 'sc_5',
        title: 'Valorant Range — Medium/Hard Bots & Util Fade',
        durationSec: 300,
        category: 'range',
        tool: 'Valorant Range',
        focusTip: 'Ativa sensação da 160 eDPI e revê 2 execuções/retakes mentais.',
      },
      {
        id: 'sc_6',
        title: 'Deathmatch competitivo (10m)',
        durationSec: 480,
        category: 'deathmatch',
        tool: 'Deathmatch',
        focusTip: 'A/D limpo, sem repeeks forçados, foco em duelos de Initiator.',
      },
    ],
  },
  {
    id: 'warmup_tournament',
    name: 'Tournament Warmup',
    mode: 'tournament',
    tagline: '30 MIN · PADRÃO PRO',
    description: 'Sequência completa para dias de Premier Contender, Qualifiers e torneios oficiais.',
    isDefault: true,
    exercises: [
      {
        id: 'tr_1',
        title: 'Mobilidade de mãos e pulsos',
        durationSec: 120,
        category: 'mobility',
        tool: 'Off-PC',
        focusTip: 'Rotações, abertura de dedos e alongamento ligeiro de antebraços.',
      },
      {
        id: 'tr_2',
        title: 'KovaaK’s Smooth Tracking',
        durationSec: 240,
        category: 'tracking',
        tool: 'KovaaK’s',
        playlistLabel: 'Sato 2 (0.1 @ 1600)',
        shareCode: 'KovaaKsBloomingSmoothDrop',
        focusTip: 'Ativa suavidade do braço e leitura visual contínua.',
      },
      {
        id: 'tr_3',
        title: 'KovaaK’s Static Clicking',
        durationSec: 240,
        category: 'static',
        tool: 'KovaaK’s',
        playlistLabel: 'Kaajak warm up (0.1 @ 1600)',
        shareCode: 'KovaaKsRevolvingFlyDoor',
        focusTip: 'Foco em primeiro disparo preciso e estável.',
      },
      {
        id: 'tr_4',
        title: 'KovaaK’s Dynamic Clicking',
        durationSec: 240,
        category: 'dynamic',
        tool: 'KovaaK’s',
        playlistLabel: 'Sato 3 (Flicks) (0.1 @ 1600)',
        shareCode: 'KovaaKsTrackingTwitchySentinel',
        focusTip: 'Combina leitura de trajetória com clique calmo.',
      },
      {
        id: 'tr_5',
        title: 'Valorant Range',
        durationSec: 300,
        category: 'range',
        tool: 'Valorant Range',
        focusTip: 'Hard Bots + Elim 100 com strafe + Ghost one-taps.',
      },
      {
        id: 'tr_6',
        title: 'Deathmatch',
        durationSec: 600,
        category: 'deathmatch',
        tool: 'Deathmatch',
        focusTip: 'Foco em calma, ângulos limpos e confiança.',
      },
      {
        id: 'tr_7',
        title: 'Respiração tática & Foco pré-jogo',
        durationSec: 60,
        category: 'mental',
        tool: 'Off-PC',
        focusTip: 'Box breathing (4-4-4-4). Confiança vem da preparação!',
      },
    ],
  },
  {
    id: 'warmup_custom',
    name: 'Minha Rotina KovaaK’s (30m)',
    mode: 'custom',
    tagline: '30 MIN · ROTINA PESSOAL',
    description: 'A tua rotina exata de 30 minutos (19:00–19:30, 5–6 dias/semana). Confirma os nomes exatos dos cenários no KovaaK’s.',
    isDefault: false,
    exercises: [
      {
        id: 'cu_1',
        title: '1wall6targets small',
        durationSec: 300,
        category: 'static',
        tool: 'KovaaK’s',
        focusTip: 'Precisão e flicks — priorizar precisão acima de velocidade.',
      },
      {
        id: 'cu_2',
        title: 'Pokeball Frenzy Auto Small',
        durationSec: 300,
        category: 'static',
        tool: 'KovaaK’s',
        focusTip: 'Microajustes finos e consistentes (1600 DPI / 0,1).',
      },
      {
        id: 'cu_3',
        title: '1wall5targets_pasu',
        durationSec: 300,
        category: 'dynamic',
        tool: 'KovaaK’s',
        focusTip: 'Alvos em movimento — leitura limpa antes de disparar.',
      },
      {
        id: 'cu_4',
        title: 'Close Long Strafes Invincible',
        durationSec: 300,
        category: 'tracking',
        tool: 'KovaaK’s',
        focusTip: 'Tracking suave para adaptação contínua ao Artisan Zero Soft XL.',
      },
      {
        id: 'cu_5',
        title: 'patTargetSwitch',
        durationSec: 300,
        category: 'dynamic',
        tool: 'KovaaK’s',
        focusTip: 'Target switching controlado — evitar flicks descontrolados.',
      },
      {
        id: 'cu_6',
        title: '1wall6targets small (Precisão final)',
        durationSec: 300,
        category: 'static',
        tool: 'KovaaK’s',
        focusTip: 'Consolidar precisão e calma antes do Deathmatch (19:30–19:45).',
      },
    ],
  },
];

export const INITIAL_SESSIONS: TrainingSession[] = [];

export const INITIAL_PRACCS: PraccRecord[] = [];

export const INITIAL_RANKED_SESSION: RankedSessionState = {
  active: false,
  wins: 0,
  losses: 0,
  rrDelta: 0,
  maxGames: 3,
  maxConsecutiveLosses: 2,
  consecutiveLosses: 0,
  games: [],
};

// Grounded ONLY on the player's actual verified V26: A6 Tracker snapshot (no invented past weeks!)
export const INITIAL_SNAPSHOTS: SkillSnapshot[] = [];

export const INITIAL_VODS: VodReview[] = [];

export const INITIAL_BENCHMARKS: KovaaksBenchmark[] = [
  { id: 'b1', scenario: '1wall6targets small', category: 'Static', currentScore: 0, targetScore: 1000, unit: 'pts', updatedAt: 'Por atualizar', source: 'manual' },
  { id: 'b2', scenario: 'Pokeball Frenzy Auto Small', category: 'Static', currentScore: 0, targetScore: 100, unit: 'pts', updatedAt: 'Por atualizar', source: 'manual' },
  { id: 'b3', scenario: '1wall5targets_pasu', category: 'Dynamic', currentScore: 0, targetScore: 100, unit: 'pts', updatedAt: 'Por atualizar', source: 'manual' },
  { id: 'b4', scenario: 'Close Long Strafes Invincible', category: 'Tracking', currentScore: 0, targetScore: 10000, unit: 'pts', updatedAt: 'Por atualizar', source: 'manual' },
  { id: 'b5', scenario: 'patTargetSwitch', category: 'Switching', currentScore: 0, targetScore: 100, unit: 'pts', updatedAt: 'Por atualizar', source: 'manual' },
];

export const INITIAL_JOURNAL: JournalEntry[] = [];

export function createInitialState(): AppState {
  return {
    profile: INITIAL_PROFILE,
    warmups: INITIAL_WARMUPS,
    sessions: INITIAL_SESSIONS,
    praccs: INITIAL_PRACCS,
    rankedSession: INITIAL_RANKED_SESSION,
    snapshots: INITIAL_SNAPSHOTS,
    vods: INITIAL_VODS,
    journalEntries: INITIAL_JOURNAL,
    roadmapChecked: { gs1: true },
    fadeExperimentGames: 0,
    benchmarks: INITIAL_BENCHMARKS,
    kovaaksRuns: [],
    // Pre-star the exact 160 eDPI pro routines from user's PDF (Sato warm ups, Sato 15 Domingo, Kaajak warm up)
    favoritePlaylists: ['pl_001', 'pl_002', 'pl_017', 'pl_036'],
    liveValorant: null,
    integrations: {
      henrikApiKey: '',
      proxyUrl: '',
      kovaaksUsername: '',
      autoSyncOnLoad: true,
      lastValorantSync: null,
      lastKovaaksSync: null,
      dataMode: 'live',
    },
    auth: {
      userId: 'local-fearless',
      email: '',
      displayName: 'Jogador',
      provider: 'local',
    },
    supabaseConfig: getEnvSupabaseConfig(),
    lastSyncedAt: null,
  };
}

export function createCleanLiveState(prev: AppState): AppState {
  return {
    ...prev,
    sessions: [],
    praccs: [],
    rankedSession: INITIAL_RANKED_SESSION,
    snapshots: [],
    vods: [],
    journalEntries: [],
    benchmarks: prev.benchmarks.map((b) => ({
      ...b,
      currentScore: 0,
      source: 'manual',
      accuracyPct: undefined,
      runsCount: 0,
    })),
    kovaaksRuns: [],
    liveValorant: null,
    integrations: {
      ...prev.integrations,
      dataMode: 'live',
      lastValorantSync: null,
      lastKovaaksSync: null,
    },
  };
}
