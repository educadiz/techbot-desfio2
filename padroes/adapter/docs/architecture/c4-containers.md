# C4 — Contêineres

| Contêiner | Tecnologia | Responsabilidade |
| --- | --- | --- |
| **HTTP/CLI** | Node `server.ts`, `cli.ts` | Entrada do usuário, sessões em memória |
| **Aplicação** | `application/` | Casos de uso, orquestrador, Strategy |
| **Domínio** | `domain/` | Guards, fallbacks L1–L3, schema Zod |
| **Adaptadores LLM** | `adapters/`, `infrastructure/llm/` | Groq, OpenAI, stub, resiliência |
| **Adaptador Conhecimento** | `JsonKnowledgeAdapter` + `rag/` | Indexação TF-IDF e facilities |
| **Event Bus** | `InMemoryEventBus` | `InteractionCompleted` (auditoria) |