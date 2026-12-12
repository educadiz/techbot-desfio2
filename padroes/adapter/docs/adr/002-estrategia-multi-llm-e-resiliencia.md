# ADR-002 — Multi-LLM com Adapter, Composite e Decorator resiliente

## Status

Aceito — Dezembro/2025

## Contexto

APIs de LLM sofrem latência, rate limit (HTTP 429) e indisponibilidade. O motor não pode travar a resposta REH local (RAG + fallbacks).

## Decisão

1. **Padrão Adapter** (`GroqLlmAdapter`, `OpenAiLlmAdapter`) implementando `LlmGenerationPort`.
2. **Composite** (`CompositeLlmAdapter`) encadeia provedores conforme `.env`.
3. **Decorator** (`ResilientLlmDecorator`): timeout 8s, retry exponencial com jitter, circuit breaker (5 falhas → 30s degraded).

Quando o circuito abre ou o LLM falha, a cadeia de estratégias continua no roteamento determinístico (`RehRoutingStrategy`).

## Consequências

- Alta disponibilidade percebida: respostas locais permanecem mesmo com LLM indisponível.
- `providerLabel()` indica modo resiliente/degraded para observabilidade.