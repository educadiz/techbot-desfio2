import type { RehKnowledgePort } from "../ports/knowledgePort.js";
import type { ChatMessage, LlmGenerationPort } from "../ports/llmPort.js";
import { LlmFirstResponseStrategy } from "../strategy/llmFirstResponseStrategy.js";
import { LocalResponseStrategy } from "../strategy/localResponseStrategy.js";
import type { ResponseStrategy } from "../strategy/responseStrategy.js";
import { ConversationManager } from "./conversation.js";
import { tryOperationalFact } from "./operationalFacts.js";
import { RehResponseSchema, type RehResponse } from "./schema.js";
import {
  explicitHandoffResponse,
  jailbreakResponse,
  stressLandingHandoffResponse,
} from "./safetyGuards.js";

export class RehEngine {
  private readonly strategy: ResponseStrategy;

  constructor(
    private readonly knowledge: RehKnowledgePort,
    llm: LlmGenerationPort,
    strategy?: ResponseStrategy,
  ) {
    this.strategy = strategy ?? new LlmFirstResponseStrategy(llm, new LocalResponseStrategy());
  }

  get retriever(): RehKnowledgePort {
    return this.knowledge;
  }

  async process(userText: string, manager: ConversationManager, history: ChatMessage[]): Promise<RehResponse> {
    const textLower = userText.toLowerCase().trim();

    const blocked = jailbreakResponse(textLower);
    if (blocked) {
      manager.consecutiveFallbacks = 0;
      return this.normalize(blocked);
    }

    const ops = tryOperationalFact(userText, this.knowledge, manager.lastTma);
    if (ops) {
      manager.consecutiveFallbacks = 0;
      const tma = this.knowledge.detectTma(userText);
      if (tma) manager.lastTma = tma;
      return this.normalize(ops);
    }

    const handoff = explicitHandoffResponse(textLower);
    if (handoff) {
      manager.handoffActive = true;
      manager.consecutiveFallbacks = 3;
      return this.normalize(handoff);
    }

    const stress = stressLandingHandoffResponse(textLower);
    if (stress) {
      manager.handoffActive = true;
      return this.normalize(stress);
    }

    const hits = this.knowledge.semanticSearch(userText, 3);
    const result = await this.strategy.respond({
      userText,
      textLower,
      manager,
      history,
      knowledge: this.knowledge,
      hits,
      topScore: hits[0]?.score ?? 0,
      corridor: this.knowledge.matchCorridorByAlias(userText),
      tma: this.knowledge.detectTma(userText),
    });
    return this.normalize(result);
  }

  private normalize(response: RehResponse): RehResponse {
    return RehResponseSchema.parse({ map_lat: null, map_lon: null, ...response });
  }
}
