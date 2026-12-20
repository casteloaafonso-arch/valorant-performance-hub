// Pure adapter shared by browser and scheduled Edge Function. No credentials or IO.
export function normalizeValorant(mmr: any, matches: any[], history: any[], riotId: string, fetchedAt = new Date().toISOString()) {
  const index = riotId.lastIndexOf('#'), name = riotId.slice(0, index).toLowerCase(), tag = riotId.slice(index + 1).toLowerCase();
  const current = mmr?.current || mmr?.current_data, peak = mmr?.peak || mmr?.highest_rank;
  const rank = current?.tier?.name || current?.currenttierpatched, rr = current?.rr ?? current?.ranking_in_tier;
  if (typeof rank !== 'string' || typeof rr !== 'number' || !Number.isFinite(rr)) throw new Error('Rank/RR indisponível.');
  const deltas = new Map(history.filter(r => r?.match_id && typeof r.mmr_change_to_last_game === 'number').map(r => [r.match_id, r.mmr_change_to_last_game]));
  let totalHs = 0, totalShots = 0;
  const lastMatches: import('../../../src/types/index.ts').RealMatchRecord[] = [];
  for (const match of matches) {
    const meta = match?.metadata, me = match?.players?.all_players?.find((p: any) => p?.name?.toLowerCase() === name && p?.tag?.toLowerCase() === tag);
    if (!meta?.matchid || !Number.isFinite(meta.game_start) || !me?.stats) continue;
    const team = String(me.team).toLowerCase(), mine = match?.teams?.[team], other = match?.teams?.[team === 'red' ? 'blue' : 'red'];
    const rounds = Number(meta.rounds_played), s = me.stats;
    if (!mine || !other || !Number.isFinite(mine.rounds_won) || !Number.isFinite(other.rounds_won) || !(rounds > 0) || ![s.kills, s.deaths, s.assists, s.score, s.headshots, s.bodyshots, s.legshots].every(Number.isFinite)) continue;
    const shots = s.headshots + s.bodyshots + s.legshots; totalHs += s.headshots; totalShots += shots;
    const startedAt = new Date(meta.game_start * 1000).toISOString();
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(startedAt));
    const result = mine.has_won ? 'W' as const : mine.rounds_won === other.rounds_won ? 'D' as const : 'L' as const;
    lastMatches.push({ matchId: meta.matchid, date, startedAt, map: meta.map || 'N/D', agent: me.character || 'N/D', result,
      score: `${mine.rounds_won}-${other.rounds_won}`, kills: s.kills, deaths: s.deaths, assists: s.assists,
      hsPct: shots ? +(s.headshots / shots * 100).toFixed(1) : 0, acs: Math.round(s.score / rounds),
      adr: Number.isFinite(me.damage_made) ? +(me.damage_made / rounds).toFixed(1) : undefined,
      rrDelta: deltas.get(meta.matchid) ?? 0, rrAvailable: deltas.has(meta.matchid), source: 'henrikdev' as const,
      durationSeconds: Number.isFinite(meta.game_length) ? meta.game_length : undefined, mode: meta.mode || 'Competitive' });
  }
  const total = (key: 'kills' | 'deaths' | 'acs') => lastMatches.reduce((sum, m) => sum + m[key], 0);
  const agents = new Map<string, number>(); for (const m of lastMatches) agents.set(m.agent, (agents.get(m.agent) || 0) + 1);
  return { currentRank: rank, currentRr: rr, peakRank: peak?.tier?.name || peak?.patched_tier || 'N/D', elo: current.elo || 0,
    lastRrDelta: typeof current.last_change === 'number' ? current.last_change : typeof current.mmr_change_to_last_game === 'number' ? current.mmr_change_to_last_game : null,
    lastMatches, winRatePct: lastMatches.length ? Math.round(lastMatches.filter(m => m.result === 'W').length / lastMatches.length * 100) : 0,
    kdRatio: +(total('kills') / Math.max(1, total('deaths'))).toFixed(2), hsPct: totalShots ? +(totalHs / totalShots * 100).toFixed(1) : 0,
    avgAcs: lastMatches.length ? Math.round(total('acs') / lastMatches.length) : 0, topAgent: [...agents].sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/D', fetchedAt,
    rankIconUrl: current.images?.small };
}
