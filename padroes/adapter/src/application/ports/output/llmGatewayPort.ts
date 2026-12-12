/**
 * Porta de saída para provedores de IA (Dependency Inversion).
 * Implementada pelos Driven Adapters em `src/adapters/` e `src/infrastructure/llm/`.
 */
export type {
  ChatMessage,
  LlmGenerationPort as LLMGatewayPort,
} from "../../../ports/llmPort.js";