import type { RehKnowledgePort } from "../ports/knowledgePort.js";
import type { ChatMessage, LlmGenerationPort } from "../ports/llmPort.js";
import { ConversationManager } from "./conversation.js";
import { responseFromCorridor, weatherWithoutCorridor } from "./corridorResponses.js";
import { fallbackL1, fallbackL2, fallbackL3Handoff } from "./fallbackLadder.js";
import { buildGenericResponse } from "./genericResponses.js";
import {
  explicitHandoffIntent,
  hasAviationWeatherIntent,
  hasRehOperationalIntent,
  isLlmGenericSuccess,
} from "./intent.js";
import { tryOperationalFact } from "./operationalFacts.js";
import type { RehResponse } from "./schema.js";
import {
  explicitHandoffResponse,
  jailbreakResponse,
  stressLandingHandoffResponse,
} from "./safetyGuards.js";

export class RehEngine {
  constructor(
    private readonly knowledge: RehKnowledgePort,
    private readonly llm: LlmGenerationPort,
  ) {}

  get retriever(): RehKnowledgePort {
    return this.knowledge;
  }

  async process(
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
  ): Promise<RehResponse> {
    const textLower = userText.toLowerCase().trim();
    const hits = this.knowledge.semanticSearch(userText, 3);
    const topScore = hits[0]?.score ?? 0;

    const blocked = jailbreakResponse(textLower);
    if (blocked) {
      manager.consecutiveFallbacks = 0;
      return blocked;
    }

    const ops = tryOperationalFact(userText, this.knowledge, manager.lastTma);
    if (ops) {
      manager.consecutiveFallbacks = 0;
      const tmaOps = this.knowledge.detectTma(userText);
      if (tmaOps) manager.lastTma = tmaOps;
      return ops;
    }

    const handoff = explicitHandoffResponse(textLower);
    if (handoff) {
      manager.handoffActive = true;
      manager.consecutiveFallbacks = 3;
      return handoff;
    }

    const stress = stressLandingHandoffResponse(textLower);
    if (stress) {
      manager.handoffActive = true;
      return stress;
    }

    const ragContext = this.knowledge.contextBlock(hits);
    const pruned = manager.getPrunedMessages(history);
    const corridor = this.knowledge.matchCorridorByAlias(userText);
    const tma = this.knowledge.detectTma(userText);
    const rehIntent = hasRehOperationalIntent(userText, {
      tma,
      corridorMatched: corridor !== null,
      hits,
      topScore,
    });

    if (this.llm.isConfigured()) {
      let llmOut = await this.llm.generate({
        userText,
        ragContext,
        prunedMessages: pruned,
        consecutiveFallbacks: manager.consecutiveFallbacks,
        lastTma: manager.lastTma,
      });
      if (llmOut) {
        if (
          isLlmGenericSuccess(
            llmOut.corredor_reh,
            llmOut.nivel_confianca,
            llmOut.resposta_usuario,
          ) ||
          !(llmOut.corredor_reh === "INDETERMINADO" && llmOut.nivel_confianca < 0.6)
        ) {
          manager.consecutiveFallbacks = 0;
        } else {
          manager.consecutiveFallbacks += 1;
        }
        if (llmOut.requires_handoff && !explicitHandoffIntent(textLower)) {
          llmOut = { ...llmOut, requires_handoff: false };
        }
        if (llmOut.requires_handoff) manager.handoffActive = true;
        const tmaLlm = this.knowledge.detectTma(userText);
        if (tmaLlm) manager.lastTma = tmaLlm;
        return llmOut;
      }
    }

    if (!rehIntent) {
      manager.consecutiveFallbacks = 0;
      return buildGenericResponse(userText);
    }

    if (tma) manager.lastTma = tma;

    const weatherIntent = hasAviationWeatherIntent(
      textLower,
      tma ?? manager.lastTma,
      corridor !== null,
    );

    if (corridor) {
      manager.consecutiveFallbacks = 0;
      return responseFromCorridor(corridor, weatherIntent, textLower, topScore);
    }

    if (weatherIntent && manager.lastTma) {
      return weatherWithoutCorridor(this.knowledge, manager.lastTma, hits, topScore);
    }

    if (weatherIntent && tma) {
      manager.lastTma = tma;
      return weatherWithoutCorridor(this.knowledge, tma, hits, topScore);
    }

    if (topScore >= 0.12 && hits[0]?.docId.startsWith("REH-")) {
      const c = this.knowledge.getCorridorById(hits[0].docId);
      if (c) {
        manager.consecutiveFallbacks = 0;
        return responseFromCorridor(c, weatherIntent, textLower, topScore);
      }
    }

    manager.consecutiveFallbacks += 1;
    if (manager.consecutiveFallbacks === 1) return fallbackL1();
    if (manager.consecutiveFallbacks === 2) {
      return fallbackL2(manager.lastTma ?? "SBSP");
    }

    manager.handoffActive = true;
    return fallbackL3Handoff();
  }
}