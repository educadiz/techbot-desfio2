# C4 — Contexto

```mermaid
flowchart LR
  Pilot[Piloto / Operador] --> Web[REH Assistant Web/CLI]
  Web --> REH[TechBot REH Core]
  REH --> KB[(Base JSON REH / RAG)]
  REH --> LLM[Groq / OpenAI APIs]
```

O sistema responde consultas sobre Rotas Especiais de Helicóptero (SBSP/SBRJ e helipontos), opcionalmente enriquecidas por LLM.