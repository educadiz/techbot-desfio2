# ADR-001 — Adoção de Arquitetura Hexagonal (Ports & Adapters)

## Status

Aceito — Dezembro/2025

## Contexto

O assistente REH integra base JSON (RAG), múltiplos provedores de LLM (Groq/OpenAI) e interface web/CLI. O código original Python acoplava orquestração e SDKs no mesmo módulo.

## Decisão

Adotar **Arquitetura Hexagonal** em TypeScript:

- **Domínio** (`src/domain/`): regras REH, validação Zod, guards e respostas determinísticas.
- **Aplicação** (`src/application/`): DTOs (`BotRequest`/`BotResponse`), casos de uso, **Strategy** de intenções e orquestrador.
- **Portas** (`src/application/ports/output/`): contratos de LLM, conhecimento e eventos.
- **Infraestrutura** (`src/infrastructure/llm`, `src/infrastructure/knowledge`, messaging): adaptadores concretos e leitura de `data/`.
- **Domínio** sem I/O: corredores/aeródromos expostos via `RehKnowledgePort`; fatos operacionais em `application/services/`.
- **Interfaces** (`src/server.ts`, `src/cli.ts`, `public/`): driving adapters HTTP/CLI.

A **composition root** fica em `src/composition/buildRehEngine.ts`.

## Consequências

- Troca de provedor de IA sem alterar o núcleo conversacional.
- Testes com `StubLlmAdapter` sem chaves reais.
- Mais arquivos, porém responsabilidades explícitas e fitness function em `tests/architecture.test.ts`.