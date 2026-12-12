import type { ConversationManager } from "../domain/conversation.js";
import type { RehResponse } from "../domain/schema.js";
import type { ChatMessage, LlmGenerationPort } from "../application/ports/output/llmGatewayPort.js";
import type { RehKnowledgePort } from "../application/ports/output/knowledgeGatewayPort.js";
import type { EventBusPort } from "./ports/output/eventBusPort.js";
import { ProcessMessageUseCase, type RequestContext } from "./use_cases/processMessageUseCase.js";

/**
 * Fachada de aplicação para CLI, testes e servidor HTTP (Driving Adapters).
 */
export class RehEngine {
  private readonly useCase: ProcessMessageUseCase;

  constructor(
    private readonly knowledge: RehKnowledgePort,
    llm: LlmGenerationPort,
    events?: EventBusPort | null,
  ) {
    this.useCase = new ProcessMessageUseCase(knowledge, llm, events ?? null);
  }

  get retriever(): RehKnowledgePort {
    return this.knowledge;
  }

  async process(
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
    ctx?: RequestContext,
  ): Promise<RehResponse> {
    const bot = await this.useCase.executeFromSession(userText, manager, history, ctx);
    return bot.payload;
  }
}