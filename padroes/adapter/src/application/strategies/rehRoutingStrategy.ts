import { responseFromCorridor, weatherWithoutCorridor } from "../../domain/corridorResponses.js";
import { fallbackL1, fallbackL2, fallbackL3Handoff } from "../../domain/fallbackLadder.js";
import { buildGenericResponse } from "../../domain/genericResponses.js";
import {
  hasAviationWeatherIntent,
  hasRehOperationalIntent,
} from "../../domain/intent.js";
import type { IntentHandlerStrategy } from "./intentHandlerStrategy.js";
import type { ProcessingContext } from "./processingContext.js";

/** Roteamento determinístico REH (RAG, corredor, meteo, escada L1–L3). */
export class RehRoutingStrategy implements IntentHandlerStrategy {
  readonly name = "RehRoutingStrategy";

  canHandle(): boolean {
    return true;
  }

  async handle(ctx: ProcessingContext) {
    const rehIntent = hasRehOperationalIntent(ctx.userText, {
      tma: ctx.tma,
      corridorMatched: ctx.corridor !== null,
      hits: ctx.hits,
      topScore: ctx.topScore,
    });

    if (!rehIntent) {
      ctx.manager.consecutiveFallbacks = 0;
      return buildGenericResponse(ctx.userText);
    }

    if (ctx.tma) ctx.manager.lastTma = ctx.tma;

    const weatherIntent = hasAviationWeatherIntent(
      ctx.textLower,
      ctx.tma ?? ctx.manager.lastTma,
      ctx.corridor !== null,
    );

    if (ctx.corridor) {
      ctx.manager.consecutiveFallbacks = 0;
      return responseFromCorridor(
        ctx.corridor,
        weatherIntent,
        ctx.textLower,
        ctx.topScore,
      );
    }

    if (weatherIntent && ctx.manager.lastTma) {
      return weatherWithoutCorridor(
        ctx.knowledge,
        ctx.manager.lastTma,
        ctx.hits,
        ctx.topScore,
      );
    }

    if (weatherIntent && ctx.tma) {
      ctx.manager.lastTma = ctx.tma;
      return weatherWithoutCorridor(ctx.knowledge, ctx.tma, ctx.hits, ctx.topScore);
    }

    if (ctx.topScore >= 0.12 && ctx.hits[0]?.docId.startsWith("REH-")) {
      const c = ctx.knowledge.getCorridorById(ctx.hits[0].docId);
      if (c) {
        ctx.manager.consecutiveFallbacks = 0;
        return responseFromCorridor(c, weatherIntent, ctx.textLower, ctx.topScore);
      }
    }

    ctx.manager.consecutiveFallbacks += 1;
    if (ctx.manager.consecutiveFallbacks === 1) return fallbackL1();
    if (ctx.manager.consecutiveFallbacks === 2) {
      return fallbackL2(
        ctx.manager.lastTma ?? "SBSP",
        ctx.knowledge.getCorridorIdsForTma(ctx.manager.lastTma ?? "SBSP"),
      );
    }

    ctx.manager.handoffActive = true;
    return fallbackL3Handoff();
  }
}