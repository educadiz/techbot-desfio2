# ADR-003 — Eventos de domínio para auditoria assíncrona

## Status

Aceito (versão didática) — Dezembro/2025

## Contexto

Métricas e auditoria não devem bloquear a resposta ao piloto. Em produção usaria Outbox + broker (RabbitMQ/Kafka).

## Decisão

Publicar `InteractionCompletedEvent` após cada mensagem processada via `EventBusPort`, com implementação **`InMemoryEventBus`** na composition root.

Ative log estruturado com `LOG_DOMAIN_EVENTS=1` no `.env`.

## Consequências

- Contrato pronto para substituir o bus in-memory por adapter Kafka sem mudar o caso de uso.
- Sem persistência analítica nesta entrega (escopo Desafio 2 / Adapter).