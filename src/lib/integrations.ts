import { lisbonInstant } from './calendar';
import { normalizeValorant } from '../../supabase/functions/_shared/valorant';
import type {
  IntegrationsConfig,
  KovaaksBenchmark,
  KovaaksRunRecord,
  LiveValorantStats,
  RealMatchRecord,
} from '@/types';
import { integrationHeaders, cachedIntegrationFetch as fetch } from '@/lib/integrationTransport';
import { formatISODate, generateId } from '@/lib/utils';

export function parseRiotId(riotId: string): { name: string; tag: string } | null {
  const cleaned = riotId.trim();
  const idx = cleaned.lastIndexOf('#');
  if (idx <= 0 || idx === cleaned.length - 1) return null;
  return {
    name: cleaned.slice(0, idx).trim(),
    tag: cleaned.slice(idx + 1).trim(),
  };
}

export function getTrackerGgUrl(riotId: string): string {
  const parsed = parseRiotId(riotId);
  if (!parsed) return 'https://tracker.gg/valorant';
  const encoded = encodeURIComponent(`${parsed.name}#${parsed.tag}`);
  return `https://tracker.gg/valorant/profile/riot/${encoded}/overview`;
}

function normalizeRegion(region: string): string {
  const r = region.toLowerCase();
  if (r === 'eu' || r === 'na' || r === 'br' || r === 'ap' || r === 'kr' || r === 'latam') return r;
  return 'eu';
}

function inferScenarioCategory(scenarioName: string): KovaaksBenchmark['category'] {
  const n = scenarioName.toLowerCase();
  if (/track|smooth|control|air|reactive|preciseorb|ground/.test(n)) return 'Tracking';
  if (/ts|switch|target|vox|kin|psalm/.test(n)) return 'Switching';
  if (/pasu|b180|bounce|float|dynamic|popcorn|strafe/.test(n)) return 'Dynamic';
  return 'Static';
}

export interface ValorantSyncResult {
  stats?: LiveValorantStats;
  error?: string;
  usedFallback?: boolean;
}

/**
 * Fetches REAL Valorant RR, Peak Rank, MMR History and Competitive Match Stats
 * via HenrikDev API (api.henrikdev.xyz) or optional user CORS/Supabase Edge Function proxy.
 */
export async function fetchValorantLiveData(
  riotId: string,
  region: string,
  cfg: IntegrationsConfig
): Promise<ValorantSyncResult> {
  const parsed = parseRiotId(riotId);
  if (!parsed) {
    return { error: 'Riot ID inválido. Usa o formato Nome#TAG (ex.: Jogador#EUW).' };
  }

  if (!cfg.proxyUrl.trim().startsWith('https://')) return { error: 'Configura a Edge Function HTTPS e inicia sessão Supabase. A chave HenrikDev fica apenas no servidor.' };
  const headers: Record<string, string> = await integrationHeaders(cfg.proxyUrl).catch(() => ({}));
  if (!headers.Authorization) return { error: 'Inicia sessão Supabase antes de sincronizar.' };
  const reg = normalizeRegion(region), encName = encodeURIComponent(parsed.name), encTag = encodeURIComponent(parsed.tag);
  const makeUrl = (apiPath: string) => cfg.proxyUrl.trim().replace(/\/$/, '') + '?target=' + encodeURIComponent('https://api.henrikdev.xyz' + apiPath);

  try {
    const request = async (path: string) => {
      const res = await fetch(makeUrl(path), { headers });
      if (!res.ok) throw new Error(res.status === 429 ? 'Limite de pedidos atingido. Aguarda pelo menos um minuto.' : 'HenrikDev HTTP ' + res.status + '. Confirma a configuração da Edge Function.');
      const body = await res.json(); if (!body?.data) throw new Error('Resposta vazia da origem.'); return body.data;
    };
    const mmr = await request('/valorant/v3/mmr/' + reg + '/pc/' + encName + '/' + encTag);
    const history = await request('/valorant/v1/mmr-history/' + reg + '/' + encName + '/' + encTag);
    const matches = await request('/valorant/v3/matches/' + reg + '/' + encName + '/' + encTag + '?mode=competitive&size=10');
    if (!Array.isArray(history) || !Array.isArray(matches)) throw new Error('Contrato de dados inválido.');
    return { stats: normalizeValorant(mmr, matches, history, riotId) };
  } catch (error) { return { error: error instanceof Error ? error.message : 'Falha ao sincronizar.' }; }
}

/**
 * Parses a single KovaaK's Stats.csv file written to:
 * Steam\steamapps\common\FPSAimTrainer\FPSAimTrainer\stats\
 */
export function parseKovaaksCsvText(fileName: string, content: string): KovaaksRunRecord | null {
  const lines = content.split(/\r?\n/);
  const kv: Record<string, string> = {};

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(/^([^:,]+):\s*,?\s*(.*)$/);
    if (match) {
      const key = match[1].trim().toLowerCase();
      const val = match[2].replace(/^"|"$/g, '').trim();
      kv[key] = val;
    }
  }

  // Fallback scenario name from filename: "<Scenario Name> - Challenge - YYYY.MM.DD-HH.MM.SS Stats.csv"
  const fnMatch = fileName.match(/^(.*?)\s*-\s*Challenge\s*-\s*(\d{4})\.(\d{2})\.(\d{2})-(\d{2})\.(\d{2})\.(\d{2})/i);
  const scenario = (kv['scenario'] || fnMatch?.[1] || '').trim();
  const score = parseFloat((kv['score'] || '').replace(',', '.'));

  if (!scenario || !Number.isFinite(score) || score < 0) return null;

  const hits = parseInt(kv['hit count'] || kv['hits'] || '0', 10) || 0;
  const misses = parseInt(kv['miss count'] || kv['misses'] || '0', 10) || 0;
  const kills = parseInt(kv['kills'] || '0', 10) || 0;
  const damageDone = parseFloat(kv['damage done'] || '0') || 0;
  const damagePossible = parseFloat(kv['damage possible'] || '0') || 0;

  let accuracyPct = 0;
  if (hits + misses > 0) {
    accuracyPct = Number(((hits / (hits + misses)) * 100).toFixed(1));
  } else if (damagePossible > 0) {
    accuracyPct = Number(((damageDone / damagePossible) * 100).toFixed(1));
  }

  const avgTtkRaw = parseFloat(kv['avg ttk'] || '');
  const avgTtk = Number.isFinite(avgTtkRaw) ? Number(avgTtkRaw.toFixed(3)) : null;

  let playedAt = '';
  if (fnMatch) {
    playedAt = `${fnMatch[2]}-${fnMatch[3]}-${fnMatch[4]} ${fnMatch[5]}:${fnMatch[6]}:${fnMatch[7]}`;
  } else if (kv['challenge start']) {
    playedAt = kv['challenge start'].slice(0, 16);
  }

  if (!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(playedAt)) return null;
  try { lisbonInstant(playedAt.slice(0, 10), playedAt.slice(11, 16)); } catch { return null; }
  if (![hits, misses, kills, damageDone, damagePossible].every(n => Number.isFinite(n) && n >= 0)) return null;
  return {
    id: `kv_${scenario}_${playedAt}_${score}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    scenario,
    score,
    accuracyAvailable: hits + misses > 0 || damagePossible > 0,
    durationSeconds: Number(kv['challenge duration'] || kv['duration']) > 0 ? Number(kv['challenge duration'] || kv['duration']) : undefined,
    accuracyPct,
    hits,
    misses,
    kills,
    avgTtk,
    playedAt,
    source: 'csv',
  };
}

export function mergeKovaaksRunsIntoBenchmarks(
  existingBenchmarks: KovaaksBenchmark[],
  existingRuns: KovaaksRunRecord[],
  newRuns: KovaaksRunRecord[]
): { benchmarks: KovaaksBenchmark[]; runs: KovaaksRunRecord[]; addedRuns: number; updatedBenchmarks: number } {
  const seen = new Set(existingRuns.map((r) => r.id));
  const uniqueNew = newRuns.filter((r) => { const legacyId = `kv_${r.scenario}_${r.playedAt.slice(0, 16)}_${Math.round(r.score * 10)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    if (seen.has(r.id) || r.source === 'csv' && seen.has(legacyId)) return false; seen.add(r.id); return true; });
  const allRuns = [...existingRuns, ...uniqueNew].sort((a, b) => b.playedAt.localeCompare(a.playedAt));

  // Aggregate best score + accuracy + count per scenario
  const statsByScenario: Record<string, { best: number; accSum: number; accCnt: number; count: number; lastDate: string; displayName: string }> = {};
  for (const r of allRuns) {
    const key = r.scenario.toLowerCase();
    if (!statsByScenario[key]) {
      statsByScenario[key] = {
        best: r.score,
        accSum: 0,
        accCnt: 0,
        count: 0,
        lastDate: r.playedAt.slice(0, 10),
        displayName: r.scenario,
      };
    }
    const s = statsByScenario[key];
    if (r.score > s.best) s.best = r.score;
    if (r.accuracyPct > 0) {
      s.accSum += r.accuracyPct;
      s.accCnt += 1;
    }
    s.count += 1;
    if (r.playedAt.slice(0, 10) > s.lastDate) s.lastDate = r.playedAt.slice(0, 10);
  }

  let updatedBenchmarks = 0;
  const nextBenchmarks = existingBenchmarks.map((b) => {
    const k = b.scenario.toLowerCase();
    // Exact or fuzzy containment match
    const matchEntry = statsByScenario[k];
    if (!matchEntry) return b;
    updatedBenchmarks += 1;
    return {
      ...b,
      currentScore: b.source === 'demo' ? matchEntry.best : Math.max(b.currentScore, matchEntry.best),
      updatedAt: matchEntry.lastDate,
      source: 'csv' as const,
      accuracyPct: matchEntry.accCnt ? Number((matchEntry.accSum / matchEntry.accCnt).toFixed(1)) : b.accuracyPct,
      runsCount: matchEntry.count,
    };
  });

  // Add top newly discovered scenarios that weren't in the list yet (up to 12 new ones)
  const existingNames = new Set(nextBenchmarks.map((b) => b.scenario.toLowerCase()));
  const newScenarios = Object.values(statsByScenario)
    .filter((s) => {
      const k = s.displayName.toLowerCase();
      if (existingNames.has(k)) return false;

      return true;
    })
    .sort((a, b) => b.count - a.count)
;

  for (const s of newScenarios) {
    updatedBenchmarks += 1;
    nextBenchmarks.push({
      id: generateId('kb'),
      scenario: s.displayName,
      category: inferScenarioCategory(s.displayName),
      currentScore: s.best,
      targetScore: Math.round(s.best * 1.12),
      unit: 'pts',
      updatedAt: s.lastDate,
      source: 'csv',
      accuracyPct: s.accCnt ? Number((s.accSum / s.accCnt).toFixed(1)) : undefined,
      runsCount: s.count,
    });
  }

  return {
    benchmarks: nextBenchmarks,
    runs: allRuns,
    addedRuns: uniqueNew.length,
    updatedBenchmarks,
  };
}

/**
 * Fetches last 10 runs per scenario from KovaaK's public web backend:
 * https://kovaaks.com/webapp-backend/user/scenario/last-scores/by-name?username=...&scenarioName=...
 */
export async function fetchKovaaksOnlineScores(
  username: string,
  scenarios: string[],
  proxyUrl?: string
): Promise<{ runs: KovaaksRunRecord[]; errors: string[] }> {
  const cleanUser = username.trim();
  if (!cleanUser) {
    return { runs: [], errors: ['Indica o teu nome de utilizador KovaaK’s.'] };
  }

  const runs: KovaaksRunRecord[] = [];
  const errors: string[] = [];

  for (const scenarioName of scenarios.slice(0, 8)) {
    const apiUrl = `https://kovaaks.com/webapp-backend/user/scenario/last-scores/by-name?username=${encodeURIComponent(cleanUser)}&scenarioName=${encodeURIComponent(scenarioName)}`;
    const url =
      proxyUrl && proxyUrl.trim().startsWith('http')
        ? `${proxyUrl.trim().replace(/\/$/, '')}?target=${encodeURIComponent(apiUrl)}`
        : apiUrl;
    try {
      const res = await fetch(url, { headers: proxyUrl ? await integrationHeaders(proxyUrl) : {} });
      if (!res.ok) {
        errors.push(`${scenarioName}: HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      const arr = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
      for (const item of arr) {
        const sc = Number(item?.score ?? item?.attributes?.score ?? 0);
        if (!Number.isFinite(sc) || sc <= 0) continue;
        const rawEpoch = item?.attributes?.epoch ?? item?.epoch ?? item?.createdAt ?? item?.date;
        const epoch = typeof rawEpoch === 'string' && /^\d+$/.test(rawEpoch) ? Number(rawEpoch) : rawEpoch;
        if (!epoch) continue;
        let playedAt = formatISODate(new Date());
        if (typeof epoch === 'number') {
          if (!Number.isFinite(epoch)) continue;
          playedAt = new Date(epoch > 1e12 ? epoch : epoch * 1000).toISOString();
        } else if (typeof epoch === 'string') {
          playedAt = epoch.slice(0, 16).replace('T', ' ');
        }
        runs.push({
          id: `kvapi_${scenarioName}_${playedAt}_${Math.round(sc * 10)}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
          scenario: scenarioName,
          score: Number(sc.toFixed(1)),
          accuracyPct: Number(item?.accuracy ?? item?.attributes?.accuracy ?? 0),
          accuracyAvailable: typeof item?.accuracy === 'number' || typeof item?.attributes?.accuracy === 'number',
          hits: Number(item?.hits ?? 0),
          misses: Number(item?.misses ?? 0),
          kills: Number(item?.attributes?.kills ?? item?.kills ?? 0),
          avgTtk: Number(item?.attributes?.avgTtk) || null,
          playedAt,
          source: 'api',
        });
      }
    } catch (err) {
      errors.push(
        `${scenarioName}: ${err instanceof Error ? err.message : 'bloqueado por CORS'} (usa a importação CSV ou o proxy)`
      );
      break; // If CORS blocks one, stop spamming
    }
  }

  return { runs, errors };
}
