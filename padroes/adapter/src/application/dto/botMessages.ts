import type { RehResponse } from "../../domain/schema.js";

/** Contrato explícito de entrada (caso de uso / API). */
export interface BotRequest {
  sessionId: string;
  userId: string;
  content: string;
}

/** Contrato explícito de saída — inclui payload REH para a interface web. */
export interface BotResponse {
  reply: string;
  handlerUsed: string;
  confidence: number;
  payload: RehResponse;
}

export function toBotResponse(payload: RehResponse, handlerUsed: string): BotResponse {
  return {
    reply: payload.resposta_usuario,
    handlerUsed,
    confidence: payload.nivel_confianca,
    payload,
  };
}