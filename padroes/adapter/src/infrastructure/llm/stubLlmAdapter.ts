import type { RehResponse } from "../../domain/schema.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";

/** Adaptador nulo — testes e execução local sem chave de API. */
export class StubLlmAdapter implements LlmGenerationPort {
  isConfigured(): boolean {
    return false;
  }

  providerLabel(): string {
    return "OFF (stub)";
  }

  async generate(): Promise<RehResponse | null> {
    return null;
  }
}