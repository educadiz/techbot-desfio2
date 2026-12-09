import type { RehResponse } from "../domain/schema.js";

/** Caminho de decisão que o motor percorreu para produzir a resposta. */
export type DecisionKind =
  | "jailbreak"
  | "fato_operacional"
  | "handoff_explicito"
  | "handoff_estresse"
  | "llm"
  | "generica"
  | "corredor"
  | "clima"
  | "corredor_rag"
  | "fallback_l1"
  | "fallback_l2"
  | "fallback_l3";

interface BaseEvent {
  sessionId: string;
  em: string; // ISO-8601
}

export interface MensagemRecebida extends BaseEvent {
  type: "mensagem.recebida";
  texto: string;
}

export interface RespostaGerada extends BaseEvent {
  type: "resposta.gerada";
  tipo: DecisionKind;
  resposta: RehResponse;
  latenciaMs: number;
}

export interface JailbreakBloqueado extends BaseEvent {
  type: "seguranca.jailbreak_bloqueado";
  texto: string;
}

export interface FallbackAcionado extends BaseEvent {
  type: "fallback.acionado";
  nivel: 1 | 2 | 3;
}

export interface HandoffSolicitado extends BaseEvent {
  type: "handoff.solicitado";
  motivo: "explicito" | "estresse" | "fallback_l3" | "llm";
}

/** Todos os eventos de domínio publicados pelo motor REH. */
export type RehEvent =
  | MensagemRecebida
  | RespostaGerada
  | JailbreakBloqueado
  | FallbackAcionado
  | HandoffSolicitado;

export type RehEventType = RehEvent["type"];
