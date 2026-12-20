// Personal results and team notes belong in private backups / RLS, never in the public bundle.
export const FEARLESS_SNAPSHOT_META = {
  "actLabel": "N/D",
  "note": "N/D",
  "riotIdCurrent": "N/D",
  "riotIdPrevious": "N/D",
  "age": 0,
  "region": "N/D",
  "hoursRange": "N/D",
  "peakRank": "N/D",
  "peakRr": 0,
  "lastCaptureRank": "N/D",
  "reportedRr": 0,
  "targetRank": "N/D",
  "teamName": "N/D",
  "teamTag": "N/D",
  "premierDivision": "N/D",
  "roles": []
};
export const V26_A6_STATS = {
  "rank": "N/D",
  "peak": "N/D",
  "matches": 0,
  "wins": 0,
  "losses": 0,
  "winRatePct": 0,
  "kd": 0,
  "adr": 0,
  "acs": 0,
  "hsPct": 0,
  "kastPct": 0,
  "trackerScore": 0,
  "roundWinPct": 0,
  "kills": 0,
  "deaths": 0,
  "assists": 0,
  "firstBloods": 0,
  "aces": 0,
  "flawlessRounds": 0,
  "ddaPerRound": 0,
  "accountingNote": "N/D"
};
export const AGENT_STATS_V26: { agent: string; role: string; matches: number; winRate: number; kd: number; adr: number; acs: number; dda: number; hours: number; priority: string }[] = [];
export const FADE_SIMULATION = {
  "assumedWinRate": 0,
  "matches": 0,
  "projectedWins": 0,
  "projectedLosses": 0,
  "baseRr": 0,
  "hypotheticalRr": 0,
  "disclaimer": "N/D"
};
export const PERIPHERALS_GEAR: { label: string; value: string; detail: string }[] = [];
export const SENS_HISTORY: { dpi: number; sens: number; edpi: number; status: string }[] = [];
export const KRYPTO_ROSTER: { name: string; note: string }[] = [];
export const KRYPTO_TOURNAMENTS: string[] = [];
export const KRYPTO_FINAL_ISSUES: string[] = [];
export const KRYPTO_IMPROVEMENTS: string[] = [];
export const DAILY_ROUTINE_SCHEDULE = [
  {
    "time": "09:00–18:00",
    "title": "Trabalho",
    "category": "off",
    "tip": "Foco fora do jogo."
  },
  {
    "time": "18:00–19:00",
    "title": "Descanso & Alimentação",
    "category": "rest",
    "tip": "Recuperar energia antes de sentar no PC."
  },
  {
    "time": "19:00–19:30",
    "title": "KovaaK’s (Rotina 30m)",
    "category": "aim",
    "tip": "Precisão acima de velocidade; manter 1600 DPI / 0,1."
  },
  {
    "time": "19:30–19:45",
    "title": "VALORANT Deathmatch",
    "category": "dm",
    "tip": "Transferir a mira para duelos reais e crosshair placement."
  },
  {
    "time": "19:45–20:30",
    "title": "Tempo Livre / Preparação",
    "category": "free",
    "tip": "Sem fadiga excessiva antes da pracc."
  },
  {
    "time": "20:30–21:00",
    "title": "Preparação da Pracc",
    "category": "prep",
    "tip": "Rever objetivos táticos, calls e protocolos de mapa."
  },
  {
    "time": "21:00–23:00",
    "title": "Pracc — Krypto Gaming",
    "category": "pracc",
    "tip": "Foco coletivo, info limpa e notas pós-pracc."
  },
  {
    "time": "> 23:00",
    "title": "Descompressão & Sono",
    "category": "rest",
    "tip": "Proteger 6–7h+ de sono para consolidar evolução."
  }
];
export const IGL_DEVELOPMENT_PILLARS = [
  {
    "title": "Leitura de Jogo",
    "items": [
      "Reconhecer padrões adversários logo nas primeiras 4–5 rondas",
      "Distinguir pressão/default de execução real",
      "Antecipar adaptações defensivas e ofensivas",
      "Identificar pontos fracos nos setups inimigos"
    ]
  },
  {
    "title": "Comunicação",
    "items": [
      "Calls curtas, objetivas e com timing claro",
      "Comunicar apenas informação confirmada",
      "Definir prioridades em situações caóticas",
      "Evitar excesso de informação durante duelos"
    ]
  },
  {
    "title": "Gestão de Rotações",
    "items": [
      "Não abandonar posições com informação incompleta",
      "Coordenar rotações em conjunto com os anchors",
      "Garantir plano estruturado de retake antes de ceder site",
      "Decidir consoante a utilidade disponível da equipa"
    ]
  },
  {
    "title": "Liderança",
    "items": [
      "Promover feedback construtivo e sem culpa individual",
      "Não assumir sozinho todos os erros da equipa",
      "Criar cultura de responsabilidade coletiva",
      "Preparar estratégias com antecedência"
    ]
  }
];
export const MINDSET_PRINCIPLES: string[] = [
  "Uma derrota não define o teu valor como jogador.",
  "Uma partida excelente também não prova, isoladamente, superioridade.",
  "Avalia a tua evolução em blocos de várias semanas — não em 1 dia.",
  "Separa desempenho individual de resultados coletivos.",
  "Mantém ambição de pro sem transformar cada jogo num julgamento pessoal.",
  "Protege descanso, sono, saúde e relações pessoais.",
  "Confiança constrói-se com preparação, execução e consistência."
];
export const DEVELOPMENT_ROADMAP = {
  "short": {
    "title": "Curto prazo — 30 dias",
    "items": [
      {
        "id": "gs1",
        "label": "Manter sensibilidade estável (1600 DPI / 0,1 — 160 eDPI)",
        "done": true
      },
      {
        "id": "gs2",
        "label": "Treinar mira no KovaaK’s 5–6 dias/semana (30m)",
        "done": false
      },
      {
        "id": "gs3",
        "label": "Completar experiência de 30–40 jogos de Fade em Ranked",
        "done": false
      },
      {
        "id": "gs4",
        "label": "Rever partidas e registar principais erros controláveis",
        "done": false
      }
    ]
  },
  "medium": {
    "title": "Médio prazo — 3 meses",
    "items": [
      {
        "id": "gm1",
        "label": "Melhorar consistência contra lobbies Immortal 3 / Radiant",
        "done": false
      },
      {
        "id": "gm2",
        "label": "Consolidar protocolos anti-rush e retakes na Krypto Gaming",
        "done": false
      },
      {
        "id": "gm3",
        "label": "Participar regularmente em torneios (Premier / Qualifiers)",
        "done": false
      },
      {
        "id": "gm4",
        "label": "Melhorar tomada de decisão e calma sob pressão como IGL",
        "done": false
      }
    ]
  },
  "long": {
    "title": "Longo prazo — 6–12 meses",
    "items": [
      {
        "id": "gl1",
        "label": "Atingir Radiant em Ranked",
        "done": false
      },
      {
        "id": "gl2",
        "label": "Competir em torneios cada vez mais exigentes",
        "done": false
      },
      {
        "id": "gl3",
        "label": "Criar experiência em equipas estruturadas / oportunidades de tryouts",
        "done": false
      },
      {
        "id": "gl4",
        "label": "Avaliar com honestidade a evolução competitiva da Krypto Gaming",
        "done": false
      }
    ]
  }
};
