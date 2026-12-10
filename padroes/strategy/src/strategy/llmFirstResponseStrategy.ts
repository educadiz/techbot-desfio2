import { explicitHandoffIntent, isLlmGenericSuccess } from "../domain/intent.js";
import type { RehResponse } from "../domain/schema.js";
import type { LlmGenerationPort } from "../ports/llmPort.js";
import type { ResponseContext, ResponseStrategy } from "./responseStrategy.js";

export class LlmFirstResponseStrategy implements ResponseStrategy {
  constructor(
    private readonly llm: LlmGenerationPort,
    private readonly local: ResponseStrategy,
  ) {}

  async respond(context: ResponseContext): Promise<RehResponse> {
    const { userText, textLower, manager, history, knowledge, hits } = context;
    if (this.llm.isConfigured()) {
      let output = await this.llm.generate({
        userText,
        ragContext: knowledge.contextBlock(hits),
        prunedMessages: manager.getPrunedMessages(history),
        consecutiveFallbacks: manager.consecutiveFallbacks,
        lastTma: manager.lastTma,
      });
      if (output) {
        if (
          isLlmGenericSuccess(output.corredor_reh, output.nivel_confianca, output.resposta_usuario) ||
          !(output.corredor_reh === "INDETERMINADO" && output.nivel_confianca < 0.6)
        ) {
          manager.consecutiveFallbacks = 0;
        } else {
          manager.consecutiveFallbacks += 1;
        }
        if (output.requires_handoff && !explicitHandoffIntent(textLower)) {
          output = { ...output, requires_handoff: false };
        }
        if (output.requires_handoff) manager.handoffActive = true;
        const tma = knowledge.detectTma(userText);
        if (tma) manager.lastTma = tma;
        return output;
      }
    }
    return this.local.respond(context);
  }
}
