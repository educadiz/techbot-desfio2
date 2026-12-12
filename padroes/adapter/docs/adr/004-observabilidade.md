# ADR-004 — Observabilidade: observadores de eventos, logs estruturados e endpoint de métricas

## Status

Aceito (versão didática) — Dezembro/2026

Complementa o [ADR-003](003-arquitetura-orientada-a-eventos.md), que introduziu o `EventBusPort` e o `InMemoryEventBus`.

## Contexto

O ADR-003 passou a publicar `InteractionCompleted` a cada mensagem, mas ninguém consumia esses eventos além de um `console.info` opcional. Para operar o TechBot precisamos responder perguntas como:

- Quantas interações houve, por qual estratégia foram resolvidas e com que confiança?
- Quantos pilotos pediram handoff para o controle (CTA/ATC) e em qual sessão?
- O LLM está respondendo ou o sistema está caindo na rota determinística (fallback)?
- Dada uma reclamação, como achar todos os registros daquela requisição?

Requisitos: nada disso pode bloquear ou derrubar a resposta ao piloto, e o domínio não pode conhecer log, arquivo ou HTTP.

## Decisão

1. **Mais eventos no `EventBusPort`.** Além de `InteractionCompleted` (agora com `latencyMs`), o caso de uso publica `HandoffRequested` e `LlmFallbackUsed`. Todo evento carrega `sessionId` e `traceId`. A derivação dos eventos fica num método à parte do `ProcessMessageUseCase`, para não ramificar o fluxo de decisão.
2. **`subscribe()` no port (padrão Observer).** O barramento aceita N observadores e isola falhas: se um observador lançar erro, os demais continuam e a falha vira log `error`.
3. **Observadores como adapters de infraestrutura** (`src/infrastructure/observability/`):
   - `MetricsObserver`: contadores em memória (interações, uso por handler, confiança e latência médias, handoffs, fallbacks do LLM, sessões).
   - `AuditLogObserver`: trilha de auditoria em JSON Lines (`AUDIT_LOG_PATH`, padrão `logs/auditoria.jsonl`).
   - `HandoffAlertObserver`: fila de alertas de handoff; hoje notifica via log `warn`, no futuro e-mail/push para o ATC.
4. **Logs estruturados em JSON** (`StructuredLogger`): uma linha por registro com `ts`, `level`, `msg`, `trace_id` e `session_id`. O `server.ts` aceita o cabeçalho `X-Trace-Id` (ou gera um UUID), devolve o mesmo cabeçalho na resposta e o propaga até os eventos de domínio.
5. **`GET /api/observabilidade`** (`src/interfaces/http/observabilityController.ts`): devolve o snapshot das métricas e os últimos handoffs pendentes.
6. **Ligação apenas na composition root** (`buildObservableRehEngine`). Domínio e aplicação não importam nada de observabilidade.

## Alternativas consideradas

| Alternativa | Por que não agora |
| --- | --- |
| Chamar métricas/log direto dentro das estratégias | Acopla regra de negócio a infraestrutura e aumenta a complexidade ciclomática do motor. |
| OpenTelemetry + Prometheus/Grafana | Padrão de mercado, mas exige coletor e infraestrutura extra; desproporcional para a entrega didática. Os nomes `trace_id`/`session_id` já seguem a convenção para facilitar a migração. |
| Broker real (RabbitMQ/Kafka) | Já previsto no ADR-003 como evolução; o contrato `EventBusPort` permite trocar o `InMemoryEventBus` sem mudar o caso de uso. |

## Consequências

**Positivas**
- Novos consumidores (ex.: painel, alerta por e-mail) entram só registrando outro observador, sem alterar o motor (OCP).
- Uma requisição pode ser seguida de ponta a ponta filtrando o `trace_id` nos logs e na auditoria.
- Testes unitários cobrem cada observador isoladamente, com `sink` injetado (sem I/O real).

**Negativas / limites**
- Métricas e alertas vivem em memória: reiniciar o servidor zera os contadores, e com várias instâncias cada uma tem os seus.
- A entrega é síncrona e no mesmo processo; um observador lento atrasa a resposta.
- O arquivo JSONL cresce sem rotação.

## Evolução futura (fora do escopo desta entrega)

- **Outbox + broker** (RabbitMQ/Kafka) para entrega assíncrona e garantida dos eventos.
- **CQRS**: projeções de leitura (painel de métricas) alimentadas pelos eventos, separadas do modelo de escrita.
- **OpenTelemetry** para traces distribuídos e exportação das métricas para Prometheus/Grafana.
- Persistência das métricas e rotação/retenção da trilha de auditoria.
