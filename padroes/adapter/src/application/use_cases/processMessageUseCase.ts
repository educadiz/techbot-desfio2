import type { ConversationManager } from "../../domain/conversation.js";
import type { ChatMessage } from "../../application/ports/output/llmGatewayPort.js";
import type { RehKnowledgePort } from "../../application/ports/output/knowledgeGatewayPort.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";
import type { EventBusPort, TechBotEvent } from "../ports/output/eventBusPort.js";
import { toBotResponse, type BotRequest, type BotResponse } from "../dto/botMessages.js";
import { RehOrchestrator } from "../rehOrchestrator.js";

const LLM_HANDLER = "GenerativeAIStrategy";
const SAFETY_HANDLER = "SafetyGuardStrategy";

/** Identifica a sessão e a requisição de origem (para logs e eventos). */
export interface RequestContext {
  sessionId: string;
  traceId?: string;
}

/** Caso de uso de entrada (Input Port) — processa uma mensagem do usuário. */
export class ProcessMessageUseCase {
  private readonly orchestrator: RehOrchestrator;

  constructor(
    private readonly knowledge: RehKnowledgePort,
    private readonly llm: LlmGenerationPort,
    private readonly events: EventBusPort | null = null,
  ) {
    this.orchestrator = new RehOrchestrator(knowledge, llm);
  }

  async executeFromSession(
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
    ctx: RequestContext | string = "local",
  ): Promise<BotResponse> {
    const { sessionId, traceId } = typeof ctx === "string" ? { sessionId: ctx, traceId: undefined } : ctx;
    const startedAt = Date.now();
    const { response, handlerUsed } = await this.orchestrator.execute(
      userText,
      manager,
      history,
      this.knowledge,
    );
    const bot = toBotResponse(response, handlerUsed);
    if (this.events) {
      const latencyMs = Date.now() - startedAt;
      for (const event of this.deriveEvents(bot, { sessionId, traceId }, latencyMs)) {
        await this.events.publish(event);
      }
    }
    return bot;
  }

  async execute(request: BotRequest, manager: ConversationManager, history: ChatMessage[]): Promise<BotResponse> {
    return this.executeFromSession(request.content, manager, history, { sessionId: request.sessionId });
  }

  /** Traduz o resultado em eventos de domínio, sem ramificar o fluxo de decisão. */
  private deriveEvents(bot: BotResponse, ctx: RequestContext, latencyMs: number): TechBotEvent[] {
    const base = { occurredAt: new Date().toISOString(), sessionId: ctx.sessionId, traceId: ctx.traceId };
    const events: TechBotEvent[] = [
      {
        ...base,
        type: "InteractionCompleted",
        handlerUsed: bot.handlerUsed,
        confidence: bot.confidence,
        latencyMs,
      },
    ];
    if (bot.payload.requires_handoff) {
      events.push({
        ...base,
        type: "HandoffRequested",
        handlerUsed: bot.handlerUsed,
        corridor: bot.payload.corredor_reh,
      });
    }
    const llmSkipped = bot.handlerUsed !== LLM_HANDLER && bot.handlerUsed !== SAFETY_HANDLER;
    if (llmSkipped && this.llm.isConfigured()) {
      events.push({ ...base, type: "LlmFallbackUsed", handlerUsed: bot.handlerUsed });
    }
    return events;
  }
}
