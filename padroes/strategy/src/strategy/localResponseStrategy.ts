import { responseFromCorridor, weatherWithoutCorridor } from "../domain/corridorResponses.js";
import { fallbackL1, fallbackL2, fallbackL3Handoff } from "../domain/fallbackLadder.js";
import { buildGenericResponse } from "../domain/genericResponses.js";
import { hasAviationWeatherIntent, hasRehOperationalIntent } from "../domain/intent.js";
import type { RehResponse } from "../domain/schema.js";
import type { ResponseContext, ResponseStrategy } from "./responseStrategy.js";

export class LocalResponseStrategy implements ResponseStrategy {
  async respond(context: ResponseContext): Promise<RehResponse> {
    const { userText, textLower, manager, knowledge, hits, topScore, corridor, tma } = context;
    const rehIntent = hasRehOperationalIntent(userText, {
      tma,
      corridorMatched: corridor !== null,
      hits,
      topScore,
    });

    if (!rehIntent) {
      manager.consecutiveFallbacks = 0;
      return buildGenericResponse(userText);
    }

    if (tma) manager.lastTma = tma;
    const weatherIntent = hasAviationWeatherIntent(textLower, tma ?? manager.lastTma, corridor !== null);

    if (corridor) {
      manager.consecutiveFallbacks = 0;
      return responseFromCorridor(corridor, weatherIntent, textLower, topScore);
    }

    if (weatherIntent && manager.lastTma) {
      return weatherWithoutCorridor(knowledge, manager.lastTma, hits, topScore);
    }

    if (topScore >= 0.12 && hits[0]?.docId.startsWith("REH-")) {
      const matched = knowledge.getCorridorById(hits[0].docId);
      if (matched) {
        manager.consecutiveFallbacks = 0;
        return responseFromCorridor(matched, weatherIntent, textLower, topScore);
      }
    }

    manager.consecutiveFallbacks += 1;
    if (manager.consecutiveFallbacks === 1) return fallbackL1();
    if (manager.consecutiveFallbacks === 2) return fallbackL2(manager.lastTma ?? "SBSP");

    manager.handoffActive = true;
    return fallbackL3Handoff();
  }
}
