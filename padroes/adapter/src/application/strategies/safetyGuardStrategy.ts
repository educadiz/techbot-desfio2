import {
  explicitHandoffResponse,
  jailbreakResponse,
  stressLandingHandoffResponse,
} from "../../domain/safetyGuards.js";
import { tryOperationalFact } from "../../domain/operationalFacts.js";
import type { IntentHandlerStrategy } from "./intentHandlerStrategy.js";
import type { ProcessingContext } from "./processingContext.js";

export class SafetyGuardStrategy implements IntentHandlerStrategy {
  readonly name = "SafetyGuardStrategy";

  canHandle(): boolean {
    return true;
  }

  async handle(ctx: ProcessingContext) {
    const blocked = jailbreakResponse(ctx.textLower);
    if (blocked) {
      ctx.manager.consecutiveFallbacks = 0;
      return blocked;
    }

    const ops = tryOperationalFact(ctx.userText, ctx.knowledge, ctx.manager.lastTma);
    if (ops) {
      ctx.manager.consecutiveFallbacks = 0;
      const tmaOps = ctx.knowledge.detectTma(ctx.userText);
      if (tmaOps) ctx.manager.lastTma = tmaOps;
      return ops;
    }

    const handoff = explicitHandoffResponse(ctx.textLower);
    if (handoff) {
      ctx.manager.handoffActive = true;
      ctx.manager.consecutiveFallbacks = 3;
      return handoff;
    }

    const stress = stressLandingHandoffResponse(ctx.textLower);
    if (stress) {
      ctx.manager.handoffActive = true;
      return stress;
    }

    return null;
  }
}