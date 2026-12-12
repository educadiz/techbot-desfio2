import type { RehResponse } from "../../domain/schema.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";
import { GroqLlmAdapter } from "./groqLlmAdapter.js";
import { llmConfigured, llmProviderLabel, providerOrder } from "./llmShared.js";
import { OpenAiLlmAdapter } from "./openAiLlmAdapter.js";
import { StubLlmAdapter } from "./stubLlmAdapter.js";

/**
 * Facade que encadeia adaptadores LLM conforme variáveis de ambiente (Groq → OpenAI).
 */
export class CompositeLlmAdapter implements LlmGenerationPort {
  private readonly chain: LlmGenerationPort[];

  constructor() {
    if (!llmConfigured()) {
      this.chain = [new StubLlmAdapter()];
      return;
    }
    const order = providerOrder();
    this.chain = order.map((p) => (p === "groq" ? new GroqLlmAdapter() : new OpenAiLlmAdapter()));
  }

  isConfigured(): boolean {
    return llmConfigured();
  }

  providerLabel(): string {
    return llmProviderLabel();
  }

  async generate(params: Parameters<LlmGenerationPort["generate"]>[0]): Promise<RehResponse | null> {
    for (const adapter of this.chain) {
      if (!adapter.isConfigured()) continue;
      try {
        const out = await adapter.generate(params);
        if (out) return out;
      } catch {
        continue;
      }
    }
    return null;
  }
}