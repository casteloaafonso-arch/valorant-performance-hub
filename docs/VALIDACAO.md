# Validação e limites da entrega

Verificações realizadas em 20 de dezembro de 2026.

| Área | Resultado |
|---|---|
| TypeScript | `tsc --noEmit` e `tsc -b`: passaram. |
| Lint | ESLint: passou. A configuração verifica um conjunto conservador de erros; não impõe uma reescrita estilística do código existente. |
| Testes TypeScript | 41 testes, 7 ficheiros: passaram. |
| Watcher Python | 6 testes unittest: passaram. |
| Produção | `pnpm build` com `/valorant-performance-hub/`: passou. |
| Assets/privacidade | Verificador do build passou: base path, manifest relativo, ficheiros existentes e ausência de marcadores das notas privadas originais. |
| Browser | Arranque no subdiretório, criação de atividade de QA, edição de nome e duração, refresh/persistência, rota hash, sidebar recolhível e atualização PWA: verificados. |
| Offline no browser | Servidor local 4174 parado, página atualizada e navegação para calendário verificada, mantendo a atividade. Foi necessário corrigir correspondência de cache com `Vary: Origin` para assets estáticos. |
| KovaaK’s público | Endpoint existente devolveu HTTP 200 para uma conta pública, com JSON. Corrigida leitura de `attributes.epoch`. Não foi usada a conta do utilizador. |
| HenrikDev | Endpoints confirmados na OpenAPI pública 4.6.0; normalizador testado com fixtures. Não foi feita sincronização autenticada do jogador. |
| Auth/Supabase | Login, persistência de tokens de renovação e erros de escrita testados com respostas simuladas. Não houve sessão Supabase real. |
| Proxy/webhook | Gates de autenticação, allowlist de destinos, rate limit e UUID fixado pelo servidor testados com mocks. Não equivale a deploy Deno/Supabase. |

## Cobertura automatizada

- CSV: pontuação, precisão calculável, duração, segundos da data, rejeição de pontuações inválidas, duplicados no mesmo lote/entre lotes e agregação por cenário exato.
- ICS: importação/exportação, texto escapado, folding UTF-8, atualizações por UID, cancelamentos e rejeição de recorrências/fusos não suportados.
- Calendário: recorrência semanal através do DST, horas de inverno/verão, hora inexistente/repetida, mudança de ano, conflitos adjacentes e através da meia-noite, associação de evidência de treino sem presumir duração.
- Temporizador: avanço por tempo real, recuperação de atraso, transição entre exercícios e limite de tempo contabilizado.
- APIs: fixture HenrikDev sem RR por partida, métricas derivadas, contrato KovaaK’s com epoch em texto, cache e 429.
- Cloud/backup: login simulado, backup sem tokens, importação de formato antigo, rejeição de datas inválidas e erro HTTP numa escrita secundária não anunciado como sucesso.
- Watcher: CSV válido/inválido, números corrompidos, fila persistente após reiniciar e remover o CSV, duplicados, uso do UUID autenticado e rejeição de UUID divergente.
- Service worker simulado: shell offline e exclusão de endpoints privados do cache.

## Ainda requer configuração e validação reais

1. Criar/ligar repositório, ativar GitHub Pages e executar o workflow hospedado. Nenhum push/deploy foi feito.
2. Aplicar schema/migração num Supabase de teste e validar RLS com dois utilizadores reais. SQL e políticas não foram executados nesta sessão.
3. Configurar Supabase Auth e verificar login/logout, renovação de sessão, gravação/reposição e comportamento em mais de um dispositivo reais.
4. Publicar as Edge Functions, configurar origens/segredos e testar a chave HenrikDev com consentimento da conta.
5. Ativar Cron/Vault, verificar quotas e observar pelo menos uma execução com o site fechado.
6. Efetuar login do watcher, testar CSV real e a tarefa de arranque Windows. Nenhuma tarefa foi instalada nesta sessão.
7. Configurar um remetente legítimo para o adaptador PRACC; não existe uma ligação oficial confirmada do PRACC à aplicação.
8. Testar um dispositivo móvel físico e drag-and-drop em diferentes browsers. O CSS tem layouts responsivos e navegação inferior, mas essa verificação visual não foi realizada num viewport móvel.
9. Testar permissão/notificações num browser instalado. Não foi concedida permissão durante o QA.

## Limitações conhecidas

- Google Calendar OAuth bidirecional não implementado; usar ICS.
- ICS avançado (RRULE/RDATE/exceções/dia inteiro/outros fusos) é rejeitado. As recorrências criadas na aplicação são finitas e têm edição por ocorrência.
- Não existe garantia de backfill completo de partidas ou resultados KovaaK’s entre sincronizações. A API KovaaK’s não é formalmente documentada e não fornece todas as métricas desejadas na resposta observada.
- Não se calcula KAST sem dados suficientes. Rank/RR atual não substituído por estimativas. O limite de Radiant não é um alvo RR fixo garantido.
- Lembretes requerem a app aberta; Web Push com a app fechada não implementado.
- Backups cloud usam última gravação. Não existe merge colaborativo de edições simultâneas.
- IDs antigos de CSV tinham precisão por minuto; esse detalhe perdido não é recuperável. O watcher reconhece o registo antigo de ficheiros enviados.
- O build emite um aviso de chunk principal acima de 500 kB (cerca de 620 kB antes de gzip). Charts/motion foram separados. Não é erro de compilação; há margem para otimização posterior.

As capturas de QA contêm uma atividade explicitamente chamada “Teste QA”, criada apenas na origem localhost. Não é uma estatística nem uma sessão de treino real do utilizador e não entra nos ficheiros distribuídos.
