# VALORANT PERFORMANCE HUB

Aplicação pessoal React/TypeScript/Vite, em português de Portugal. Preserva warmups, playlists, favoritos, temporizadores, sessões, praccs, análises, VOD reviews e diário. Calendário em `Europe/Lisbon`, com funcionamento local e Supabase opcional.

## Começar

Requisitos: Node.js 24 e pnpm 11.25.0. O watcher requer Python 3.12 ou posterior.

```powershell
npm install -g pnpm@11.25.0
pnpm install --frozen-lockfile
Copy-Item .env.example .env.local
pnpm dev
```

Sem Supabase, os dados ficam no navegador. Isso não é uma conta autenticada. Não uses um computador partilhado para guardar notas privadas. Exporta backups regularmente.

**Dados originais:** o ficheiro `backup-original-PRIVADO.json` é entregue separadamente. NÃO o coloques no repositório, em `public/`, nem no build. Em Definições → Supabase & Backup, importa-o para recuperar perfil, sessões, notas, VODs e referência histórica. O localStorage anterior continua compatível (`valorant_performance_hub_fearless_v3`); não é limpo ao atualizar. A chave HenrikDev legada é removida da persistência.

O código distribuído começa com perfil neutro e sem partidas, notas de equipa ou estatísticas privadas. A referência importada fica acessível em Evolução → Referência histórica; notas da equipa em Competitivo → Krypto Gaming. Os warmups e as playlists profissionais continuam disponíveis.

## Verificações

```powershell
pnpm typecheck
pnpm lint
pnpm test
python -m unittest discover -s tools -p 'test_*.py'
pnpm build
```

O build gera `dist/` e a lista de ficheiros estáticos da PWA. Os testes usam respostas simuladas claramente identificadas como fixtures. Não substituem validação com uma conta Supabase e HenrikDev reais. Consulta `docs/VALIDACAO.md`.

## Supabase

1. Cria o teu projeto no plano adequado; não é necessário contratar serviços nesta entrega.
2. Numa base nova, executa `supabase/schema.sql` uma única vez no SQL Editor.
3. Executa as migrações em `supabase/migrations/` por ordem. Se já tens o schema antigo, aplica apenas as migrações. Não eliminam tabelas nem dados.
4. Ativa Auth por email/palavra-passe; configura Site URL e Redirect URLs com o teu endereço de Pages. Confirma o email quando solicitado.
5. Esta publicação usa os valores públicos em `.env.production`. Para outro projeto, altera esse ficheiro ou usa `.env.local`. Estes dois valores são públicos; a proteção é feita por Auth e RLS.
6. Em Definições → Supabase & Backup, guarda a configuração e inicia sessão. Usa Sincronizar para enviar o estado atual.
7. Num segundo dispositivo, restaura primeiro a cloud. Depois, se desejado, ativa **Guardar alterações automaticamente** em Dados reais. A gravação é feita após 3 segundos sem alterações. O modelo é pessoal: edições simultâneas de backups em vários dispositivos usam a última gravação, sem resolução colaborativa de conflitos.

As tabelas existentes são preservadas. O backup JSON privado guarda todas as áreas (incluindo preferências, objetivos e recorrências); partidas e RR têm tabelas próprias. CSVs do watcher e praccs recebidas por webhook são recolhidos ao iniciar sessão, a cada 5 minutos e ao recuperar internet. Falhas aparecem no estado da integração. Exclusões locais são refletidas no snapshot, sem apagar linhas históricas das tabelas normalizadas.

RLS restringe as tabelas ao UUID autenticado. Cache e rate limiting só têm acesso pelo servidor. A migração precisa de ser validada num ambiente Supabase de teste antes da produção.

## VALORANT / HenrikDev

O Tracker.gg é um link externo; não é a origem da sincronização. A API oficial Riot exige aprovação de produção/RSO e não oferece personal keys para VALORANT. A alternativa implementada é a HenrikDev, não oficial e sujeita aos termos e limites desse fornecedor. Só sincronizes contas com consentimento.

1. Obtém uma chave no dashboard HenrikDev.
2. Nos **Supabase Secrets**, define `HENRIK_API_KEY` e `ALLOWED_ORIGINS` (ex.: `https://TEU_UTILIZADOR.github.io,http://localhost:5173`). CORS usa a origem, sem o caminho do repositório.
3. Instala/configura a CLI Supabase, associa o projeto e executa:

```text
supabase functions deploy sync-proxy
```

4. Em Definições → Dados reais, configura `https://TEU_PROJETO.supabase.co/functions/v1/sync-proxy`, Riot ID e região. Inicia sessão Supabase antes de sincronizar.

A chave privada nunca é pedida ao utilizador no frontend nem enviada pelo navegador. O JWT de utilizador só segue para a origem do Supabase configurado. A Edge Function verifica esse JWT, limita rotas/parâmetros, não segue redirecionamentos e aplica cache de 5 minutos e rate limiting persistente. O frontend também aplica cache e espera após 429.

Endpoints confirmados na especificação pública OpenAPI 4.6.0:

```text
/valorant/v3/mmr/{affinity}/{platform}/{name}/{tag}
/valorant/v1/mmr-history/{affinity}/{name}/{tag}
/valorant/v3/matches/{affinity}/{name}/{tag}?mode=competitive&size=10
```

O histórico acumula partidas por match ID e amostras de RR por instante. A API devolve uma janela limitada de partidas: não há garantia de recuperar jogos perdidos entre sincronizações. ACS = score/rondas; ADR = dano/rondas; HS% = headshots/(headshots+bodyshots+legshots). KAST não é inferido a partir de K/D/A. RR por jogo em falta aparece como N/D. Não se estima o limite de Radiant com um valor fixo.

### Sincronização sem o site aberto

Opcional, preparada mas não ativada nesta entrega:

1. Guarda o perfil na cloud.
2. Nos Supabase Secrets, configura `TARGET_USER_ID` (o teu UUID), `CRON_SECRET` (segredo forte escolhido por ti), `BACKGROUND_SYNC_ENABLED=true` e a chave HenrikDev.
3. Publica `supabase functions deploy scheduled-sync`.
4. No Supabase Vault, cria `hub_sync_url` e `hub_cron_secret`, conforme `supabase/cron.example.sql`.
5. Revê e executa esse exemplo para agendar a cada 15 minutos. Não o executes duas vezes sem verificar `cron.job`. Para suspender: `select cron.unschedule('vphub-valorant-15m');`.

`verify_jwt=false` não torna as funções abertas: `sync-proxy` valida o utilizador dentro do handler; as outras exigem o respetivo segredo configurado e falham quando este falta. O Cron faz três pedidos por execução para uma única conta configurada. Verifica limites gratuitos e a quota do teu plano. Não usa GitHub Actions como servidor.

## KovaaK’s

**API pública:** o FAQ do fornecedor permite explorar endpoints do website e informa que não há documentação formal. O endpoint existente foi verificado com HTTP 200 para uma conta pública, mas não com a tua conta:

```text
https://kovaaks.com/webapp-backend/user/scenario/last-scores/by-name?username=...&scenarioName=...
```

A data observada vem de `attributes.epoch` (texto em milissegundos). Dados não fornecidos, como duração e precisão em algumas respostas, não são inferidos. Sem duração conhecida não há conclusão automática de treino. A sincronização API é manual, por até oito cenários dos benchmarks; não constitui um arquivo completo das tentativas. Se CORS impedir acesso direto, utiliza o proxy autenticado ou CSV.

**CSV:** arrasta vários ficheiros Stats.csv para Dados reais, seleciona ficheiros ou usa a seleção de pasta quando suportada. Conserva pontuação, segundos da data e duração quando existe. Ficheiros sem pontuação/cenário/data válida são rejeitados. Não se truncam históricos a 5000 registos. Benchmarks só agregam nomes exatos de cenário. Resultados antigos com identificadores por minuto são reconhecidos na importação; a precisão perdida nesses ficheiros antigos não pode ser recuperada.

**Watcher Windows:** vê `tools/README_SETUP.txt`. Usa fila SQLite persistente, espera pelo tamanho/data do ficheiro estabilizarem, valida números, envia lotes, repete com backoff e mantém logs rotativos. Usa sessão de utilizador e RLS; nunca service_role. O GitHub Pages não acede à tua pasta local. O browser lê os resultados posteriormente do Supabase.

Em Treinar → KovaaK’s encontras tentativas e minutos confirmados de hoje, recordes, médias e evolução semanal/mensal. Um evento aim só é concluído quando resultados com duração confirmada somam o tempo planeado dentro da atividade correspondente.

## PRACC.com

Não foi confirmada documentação pública suficiente de uma API, webhook oficial ou feed ICS para a conta do utilizador. Não foi inventado um endpoint nem automatizado o login privado.

- Importa mensagens/emails de confirmação no importador existente. Data e hora explícitas são obrigatórias; mapas não encontrados ficam vazios. O formato por defeito é uma proposta editável (Bo2), a confirmar na pré-visualização.
- Importa ficheiros ICS obtidos legitimamente. UID permite atualizar horários/cancelamentos sem duplicar. O importador central também apresenta praccs ICS no dashboard.
- Para automação externa autorizada, publica `pracc-webhook`. Este é um **adaptador da aplicação**, não um webhook oficial do PRACC. Define `WEBHOOK_SECRET` e `TARGET_USER_ID` apenas no servidor/remetente. Nunca no frontend.

O remetente envia POST com `x-webhook-secret` e JSON com `id` externo estável, `opponent`, `date` (`YYYY-MM-DD`), `time` (`HH:mm`, Lisboa), `format` (`Bo1/Bo2/Bo3`), `status` (`Agendada/Confirmada/Concluída/Cancelada`), `duration_minutes` e, opcionalmente, `maps`/`notes`. A função ignora qualquer UUID do corpo, exige o destino configurado e grava pracc+evento numa transação. Não inventa mapas/resultados. A ligação ao remetente real não foi configurada nem testada.

Se utilizares Discord, só um bot oficial autorizado no servidor. Não existe self-bot nem token pessoal nesta implementação.

## Calendário e notificações

- Hoje, semana e mês; criar, editar, eliminar ocorrência, concluir/reabrir, alterar duração e adiar por drag-and-drop no computador. No telemóvel usa o editor.
- Recorrências diárias/semanais finitas, até 104 ocorrências. Cada ocorrência é independente e editável; não há edição global de uma série infinita.
- Rotina base por dias escolhidos, em blocos de quatro semanas. Dias desmarcados ficam livres. Não cria praccs não confirmadas e não desloca compromissos existentes.
- Conflitos incluem eventos que atravessam a meia-noite. Sugestões de warmup abrem o editor para revisão. Mudanças que colidem com compromissos pedem confirmação na própria aplicação.
- ICS aceita eventos temporizados com UID/SUMMARY/DTSTART/DTEND em UTC ou Europe/Lisbon. Exporta em UTC, com escape e folding UTF-8. Rejeita atomicamente RRULE/RDATE/RECURRENCE-ID, eventos de dia inteiro e outros fusos: expande/converte na origem antes de importar. Isso evita interpretar recorrências de forma incorreta.
- Horas inexistentes na primavera são rejeitadas. Na hora repetida de outono, a entrada local sem offset escolhe a primeira ocorrência.
- Lembretes opcionais 15 minutos antes de praccs, com permissão do browser, **enquanto a aplicação está aberta**. Não foi implementado Web Push com o site fechado.
- Google Calendar: importação/exportação ICS disponível. OAuth bidirecional não foi implementado; não são pedidos tokens Google.

## GitHub Pages

1. Cria ou escolhe o repositório. Esta entrega não tinha remoto configurado e não publicou nada.
2. Usa o ZIP de **código público**, que não inclui o backup privado, `.env`, `node_modules`, `dist` ou o histórico privado de importação. O bundle Git entregue contém apenas commits preparados para distribuição pública.
3. Se precisares de iniciar Git a partir do ZIP:

```text
git init -b main
git add .
git commit -m "feat: valorant performance hub"
git remote add origin URL_DO_TEU_REPOSITORIO
git push -u origin main
```

4. Em Settings → Pages, escolhe **GitHub Actions**. O build lê a configuração pública Supabase de `.env.production`.
5. O workflow executa instalação com lockfile, TypeScript, lint, testes TypeScript/Python e build. Só publica se todos passarem. PRs são verificados sem deployment.
6. O `base` é calculado a partir do nome real do repositório. O URL final é devolvido pelo passo `deploy-pages` com o proprietário real; não foi assumido um username.

Rotas usam hash, por exemplo `#/compete/calendar`, e sobrevivem ao refresh sem uma regra de servidor. Assets, manifest e service worker usam o subdiretório. Para testar esse endereço localmente:

```powershell
$env:VITE_BASE_PATH='/valorant-performance-hub/'
pnpm build
pnpm preview
```

Usa o mesmo `VITE_BASE_PATH` no build e no preview. Para repositórios `USERNAME.github.io` ou domínio próprio na raiz, altera a variável de build do workflow para `/`.

A PWA guarda apenas a lista estática do build, nunca respostas API/Auth. Após a primeira visita online, o shell funciona offline. Uma nova versão apresenta uma ação Atualizar. Os dados privados continuam em localStorage/RLS e não no cache HTTP.

## Resolução de problemas

- **Página em branco:** confirma `VITE_BASE_PATH` e a URL dos assets. Limpa apenas o cache PWA desta aplicação se tiveres uma instalação antiga; exporta primeiro o backup local.
- **401:** sessão expirada, token inválido ou configuração Auth incorreta. Volta a iniciar sessão. A renovação automática depende do refresh token.
- **403/RLS:** confirma o UUID autenticado, a anon key e as políticas. Nunca substituas por service_role no browser ou watcher.
- **429:** espera antes de repetir. A cache mantém cinco minutos; o botão manual respeita-a.
- **Cloud não grava:** aplica a migração, guarda a configuração e testa login. Uma resposta HTTP de erro já não é apresentada como sucesso.
- **API KovaaK’s vazia:** confirma nome/cenário exatos e usa CSV/watcher. Nem todas as métricas estão no backend público.
- **Watcher offline:** mantém a pasta privada com a fila SQLite; não a apagues. A fila é reenviada quando a ligação regressar. Se a sessão for revogada, volta a executar o login.
- **Mudança de domínio/navegador:** localStorage pertence à origem. Exporta/importa o backup ou usa a cloud antes de mudar.
- **Backups:** contêm notas e dados pessoais. Guarda-os de forma privada; os tokens e a chave HenrikDev são excluídos da exportação.

Fontes e limites de verificação: `docs/APIS.md` e `docs/VALIDACAO.md`.
