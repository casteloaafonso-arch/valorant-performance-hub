# APIs verificadas em 20 de dezembro de 2026

| Fonte | Verificação | Decisão |
|---|---|---|
| [Riot FAQ](https://developer.riotgames.com/docs/faqs) e [VALORANT](https://developer.riotgames.com/docs/valorant) | Sem personal keys VALORANT; produção/RSO e opt-in necessários. | Não simular autenticação Riot nem usar credenciais pessoais. |
| [Tracker Network FAQ](https://trackernetwork.freshdesk.com/support/solutions/articles/19000152565-developer-apis-faqs) | VALORANT não consta das APIs públicas autorizadas. | Apenas link para o perfil; sem scraping. |
| [HenrikDev repositório](https://github.com/Henrik-3/unofficial-valorant-api) e [OpenAPI](https://api.henrikdev.xyz/openapi.json) | OpenAPI 4.6.0 obtida por HTTPS; endpoints MMR v3, mmr-history v1 e matches v3 confirmados. | Adaptador partilhado browser/Cron, chave só no servidor. Não houve consulta autenticada do jogador. |
| [KovaaK’s FAQ](https://kovaaks.com/kovaaks/faq) | Sem documentação formal; exploração dos endpoints do website permitida no FAQ. | Manter backend público e alternativas CSV/watcher. |
| [KovaaK’s last-scores](https://kovaaks.com/webapp-backend/user/scenario/last-scores/by-name?username=MattyOW&scenarioName=VT%20Pasu%20Intermediate%20S5) | HTTP 200 application/json de uma conta pública. `attributes.epoch` era uma string em ms; precisão/duração não constavam da resposta observada. | Corrigir timestamp, não inferir métricas ausentes. Não valida o nome de conta do utilizador. |
| [PRACC VALORANT](https://pracc.com/valorant) e [overview oficial](https://blog.pracc.com/a-general-overview-for-pracc-com/) | Funcionalidades de equipa/scrims confirmadas. Não foi encontrada documentação pública suficiente de API/webhook/feed para a integração pedida. | Importar mensagens e ICS autorizados. Webhook da aplicação só funciona com um remetente externo configurado. |

A especificação HenrikDev não demonstra acesso autorizado de uma conta concreta nem disponibilidade futura. As integrações permanecem sujeitas aos termos, consentimento e limites dos fornecedores. Não houve scraping de páginas privadas nem contorno de autenticação.
