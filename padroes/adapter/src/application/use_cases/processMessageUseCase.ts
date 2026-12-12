import type { ConversationManager } from "../../domain/conversation.js";
import type { ChatMessage } from "../../application/ports/output/llmGatewayPort.js";
import type { RehKnowledgePort } from "../../application/ports/output/knowledgeGatewayPort.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";
import type { EventBusPort, InteractionCompletedEvent } from "../ports/output/eventBusPort.js";
import { toBotResponse, type BotRequest, type BotResponse } from "../dto/botMessages.js";
import { RehOrchestrator } from "../rehOrchestrator.js";

/** Caso de uso de entrada (Input Port) — processa uma mensagem do usuário. */
export class ProcessMessageUseCase {
  private readonly orchestrator: RehOrchestrator;

  constructor(
    private readonly knowledge: RehKnowledgePort,
    llm: LlmGenerationPort,
    private readonly events: EventBusPort | null = null,
  ) {
    this.orchestrator = new RehOrchestrator(knowledge, llm);
  }

  async executeFromSession(
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
    sessionId = "local",
  ): Promise<BotResponse> {
    const { response, handlerUsed } = await this.orchestrator.execute(
      userText,
      manager,
      history,
      this.knowledge,
    );
    const bot = toBotResponse(response, handlerUsed);
    if (this.events) {
      const completed: InteractionCompletedEvent = {
        type: "InteractionCompleted",
        occurredAt: new Date().toISOString(),
        sessionId,
        handlerUsed,
        confidence: bot.confidence,
      };
      await this.events.publish(completed);
    }
    return bot;
  }

  async execute(request: BotRequest, manager: ConversationManager, history: ChatMessage[]): Promise<BotResponse> {
    return this.executeFromSession(request.content, manager, history);
  }
}