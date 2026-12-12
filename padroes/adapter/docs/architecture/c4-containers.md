# C4 — Contêineres

| Contêiner | Tecnologia | Responsabilidade |
| --- | --- | --- |
| **HTTP/CLI** | Node `server.ts`, `cli.ts` | Entrada do usuário, sessões em memória |
| **Aplicação** | `application/` | Casos de uso, orquestrador, Strategy |
| **Domínio** | `domain/` | Guards, fallbacks L1–L3, schema Zod |
| **Adaptadores LLM** | `infrastructure/llm/` | Groq, OpenAI, stub, resiliência |
| **Adaptador Conhecimento** | `infrastructure/knowledge/` | JsonKnowledgeAdapter, TF-IDF, facilities |
| **Event Bus** | `InMemoryEventBus` | `InteractionCompleted` (auditoria) |