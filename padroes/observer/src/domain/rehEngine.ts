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
import { performance } from "node:perf_hooks";
import { deriveEvents } from "../observer/deriveEvents.js";
import { RehEventBus } from "../observer/eventBus.js";
import type { DecisionKind } from "../observer/events.js";
import {
  explicitHandoffResponse,
  jailbreakResponse,
  stressLandingHandoffResponse,
} from "./safetyGuards.js";

/** Resultado interno: a resposta e o caminho de decisão que a produziu. */
interface Decision {
  tipo: DecisionKind;
  resposta: RehResponse;
}

const done = (tipo: DecisionKind, resposta: RehResponse): Decision => ({ tipo, resposta });

export class RehEngine {
  constructor(
    private readonly knowledge: RehKnowledgePort,
    private readonly llm: LlmGenerationPort,
    /** Subject do Observer: o motor publica eventos e não conhece quem os consome. */
    readonly events: RehEventBus = new RehEventBus(),
  ) {}

  get retriever(): RehKnowledgePort {
    return this.knowledge;
  }

  /**
   * Ponto de entrada público. Publica "mensagem.recebida", decide a resposta
   * e publica os eventos derivados (resposta, jailbreak, fallback, handoff).
   */
  async process(
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
    sessionId = "local",
  ): Promise<RehResponse> {
    const t0 = performance.now();
    this.events.publish({
      type: "mensagem.recebida",
      sessionId,
      texto: userText,
      em: new Date().toISOString(),
    });
    const { tipo, resposta } = await this.decide(userText, manager, history);
    const latenciaMs = Math.round((performance.now() - t0) * 100) / 100;
    this.events.publishAll(deriveEvents({ sessionId, texto: userText, tipo, resposta, latenciaMs }));
    return resposta;
  }

  /** Regras de decisão REH (mesmas do Adapter); sem efeitos colaterais externos. */
  private async decide(
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
  ): Promise<Decision> {
    const textLower = userText.toLowerCase().trim();
    const hits = this.knowledge.semanticSearch(userText, 3);
    const topScore = hits[0]?.score ?? 0;

    const blocked = jailbreakResponse(textLower);
    if (blocked) {
      manager.consecutiveFallbacks = 0;
      return done("jailbreak", blocked);
    }

    const ops = tryOperationalFact(userText, this.knowledge, manager.lastTma);
    if (ops) {
      manager.consecutiveFallbacks = 0;
      const tmaOps = this.knowledge.detectTma(userText);
      if (tmaOps) manager.lastTma = tmaOps;
      return done("fato_operacional", ops);
    }

    const handoff = explicitHandoffResponse(textLower);
    if (handoff) {
      manager.handoffActive = true;
      manager.consecutiveFallbacks = 3;
      return done("handoff_explicito", handoff);
    }

    const stress = stressLandingHandoffResponse(textLower);
    if (stress) {
      manager.handoffActive = true;
      return done("handoff_estresse", stress);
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
        return done("llm", llmOut);
      }
    }

    if (!rehIntent) {
      manager.consecutiveFallbacks = 0;
      return done("generica", buildGenericResponse(userText));
    }

    if (tma) manager.lastTma = tma;

    const weatherIntent = hasAviationWeatherIntent(
      textLower,
      tma ?? manager.lastTma,
      corridor !== null,
    );

    if (corridor) {
      manager.consecutiveFallbacks = 0;
      return done("corredor", responseFromCorridor(corridor, weatherIntent, textLower, topScore));
    }

    if (weatherIntent && manager.lastTma) {
      return done("clima", weatherWithoutCorridor(this.knowledge, manager.lastTma, hits, topScore));
    }

    if (weatherIntent && tma) {
      manager.lastTma = tma;
      return done("clima", weatherWithoutCorridor(this.knowledge, tma, hits, topScore));
    }

    if (topScore >= 0.12 && hits[0]?.docId.startsWith("REH-")) {
      const c = this.knowledge.getCorridorById(hits[0].docId);
      if (c) {
        manager.consecutiveFallbacks = 0;
        return done("corredor_rag", responseFromCorridor(c, weatherIntent, textLower, topScore));
      }
    }

    manager.consecutiveFallbacks += 1;
    if (manager.consecutiveFallbacks === 1) return done("fallback_l1", fallbackL1());
    if (manager.consecutiveFallbacks === 2) {
      return done("fallback_l2", fallbackL2(manager.lastTma ?? "SBSP"));
    }

    manager.handoffActive = true;
    return done("fallback_l3", fallbackL3Handoff());
  }
}