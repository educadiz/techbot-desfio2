import type { ConversationManager } from "../domain/conversation.js";
import type { RehResponse } from "../domain/schema.js";
import type { ChatMessage } from "../application/ports/output/llmGatewayPort.js";
import type { RehKnowledgePort } from "../application/ports/output/knowledgeGatewayPort.js";
import type { LlmGenerationPort } from "../application/ports/output/llmGatewayPort.js";
import { GenerativeAIStrategy } from "./strategies/generativeAiStrategy.js";
import type { IntentHandlerStrategy } from "./strategies/intentHandlerStrategy.js";
import { ProcessingContext } from "./strategies/processingContext.js";
import { RehRoutingStrategy } from "./strategies/rehRoutingStrategy.js";
import { SafetyGuardStrategy } from "./strategies/safetyGuardStrategy.js";

export interface OrchestratorResult {
  response: RehResponse;
  handlerUsed: string;
}

/** Orquestrador desacoplado — Strategy + Chain of Responsibility. */
export class RehOrchestrator {
  private readonly strategies: IntentHandlerStrategy[];

  constructor(knowledge: RehKnowledgePort, llm: LlmGenerationPort) {
    this.strategies = [
      new SafetyGuardStrategy(),
      new GenerativeAIStrategy(llm),
      new RehRoutingStrategy(),
    ];
  }

  async execute(
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
    knowledge: RehKnowledgePort,
  ): Promise<OrchestratorResult> {
    const ctx = new ProcessingContext(knowledge, userText, manager, history);

    for (const strategy of this.strategies) {
      if (!strategy.canHandle(ctx)) continue;
      const out = await strategy.handle(ctx);
      if (out) {
        return { response: out, handlerUsed: strategy.name };
      }
    }

    throw new Error("Nenhuma estratégia apta a processar a requisição.");
  }
}