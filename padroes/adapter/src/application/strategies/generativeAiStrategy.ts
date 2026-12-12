import { explicitHandoffIntent, isLlmGenericSuccess } from "../../domain/intent.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";
import type { IntentHandlerStrategy } from "./intentHandlerStrategy.js";
import type { ProcessingContext } from "./processingContext.js";

export class GenerativeAIStrategy implements IntentHandlerStrategy {
  readonly name = "GenerativeAIStrategy";

  constructor(private readonly llm: LlmGenerationPort) {}

  canHandle(ctx: ProcessingContext): boolean {
    return this.llm.isConfigured();
  }

  async handle(ctx: ProcessingContext) {
    let llmOut = await this.llm.generate({
      userText: ctx.userText,
      ragContext: ctx.ragContext,
      prunedMessages: ctx.pruned,
      consecutiveFallbacks: ctx.manager.consecutiveFallbacks,
      lastTma: ctx.manager.lastTma,
    });
    if (!llmOut) return null;

    if (
      isLlmGenericSuccess(
        llmOut.corredor_reh,
        llmOut.nivel_confianca,
        llmOut.resposta_usuario,
      ) ||
      !(llmOut.corredor_reh === "INDETERMINADO" && llmOut.nivel_confianca < 0.6)
    ) {
      ctx.manager.consecutiveFallbacks = 0;
    } else {
      ctx.manager.consecutiveFallbacks += 1;
    }

    if (llmOut.requires_handoff && !explicitHandoffIntent(ctx.textLower)) {
      llmOut = { ...llmOut, requires_handoff: false };
    }
    if (llmOut.requires_handoff) ctx.manager.handoffActive = true;

    const tmaLlm = ctx.knowledge.detectTma(ctx.userText);
    if (tmaLlm) ctx.manager.lastTma = tmaLlm;

    return llmOut;
  }
}