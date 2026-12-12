# C4 — Componentes (núcleo)

```mermaid
flowchart TB
  subgraph Driving
    API[server.ts /api/chat]
    OBSAPI[GET /api/observabilidade]
  end
  subgraph Application
    UC[ProcessMessageUseCase]
    ORCH[RehOrchestrator]
    S1[SafetyGuardStrategy]
    S2[GenerativeAIStrategy]
    S3[RehRoutingStrategy]
  end
  subgraph Ports
    LLMP[LlmGenerationPort]
    KNOW[RehKnowledgePort]
    BUS[EventBusPort]
  end
  subgraph Driven
    GROQ[GroqLlmAdapter]
    OAI[OpenAiLlmAdapter]
    JSON[JsonKnowledgeAdapter]
    MEM[InMemoryEventBus]
  end
  subgraph Observability["Observers (infrastructure/observability)"]
    MET[MetricsObserver]
    AUD[AuditLogObserver JSONL]
    HO[HandoffAlertObserver]
    LOG[StructuredLogger JSON]
  end
  API --> UC
  UC --> ORCH
  ORCH --> S1 --> S2 --> S3
  S2 --> LLMP
  S3 --> KNOW
  UC --> BUS
  LLMP --> GROQ
  LLMP --> OAI
  KNOW --> JSON
  BUS --> MEM
  MEM --> MET
  MEM --> AUD
  MEM --> HO
  HO --> LOG
  API --> LOG
  OBSAPI --> MET
  OBSAPI --> HO
```

**Padrões GoF evidenciados:** Adapter (LLM/knowledge), Strategy (intenções), Decorator (resiliência), Facade (`CompositeLlmAdapter`), Observer (observadores do `EventBusPort`).