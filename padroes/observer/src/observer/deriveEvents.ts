import type { RehResponse } from "../domain/schema.js";
import type { DecisionKind, HandoffSolicitado, RehEvent } from "./events.js";

const FALLBACK_LEVEL: Partial<Record<DecisionKind, 1 | 2 | 3>> = {
  fallback_l1: 1,
  fallback_l2: 2,
  fallback_l3: 3,
};

const HANDOFF_REASON: Partial<Record<DecisionKind, HandoffSolicitado["motivo"]>> = {
  handoff_explicito: "explicito",
  handoff_estresse: "estresse",
  fallback_l3: "fallback_l3",
};

/**
 * Traduz o resultado de uma decisão nos eventos de domínio correspondentes.
 * Fica fora do motor para que o fluxo de decisão não ganhe ramificações
 * (complexidade ciclomática) por causa de efeitos colaterais.
 */
export function deriveEvents(params: {
  sessionId: string;
  texto: string;
  tipo: DecisionKind;
  resposta: RehResponse;
  latenciaMs: number;
  em?: string;
}): RehEvent[] {
  const { sessionId, texto, tipo, resposta, latenciaMs } = params;
  const em = params.em ?? new Date().toISOString();
  const events: RehEvent[] = [
    { type: "resposta.gerada", sessionId, em, tipo, resposta, latenciaMs },
  ];

  if (tipo === "jailbreak") {
    events.push({ type: "seguranca.jailbreak_bloqueado", sessionId, em, texto });
  }

  const nivel = FALLBACK_LEVEL[tipo];
  if (nivel) events.push({ type: "fallback.acionado", sessionId, em, nivel });

  if (resposta.requires_handoff) {
    events.push({
      type: "handoff.solicitado",
      sessionId,
      em,
      motivo: HANDOFF_REASON[tipo] ?? "llm",
    });
  }
  return events;
}
