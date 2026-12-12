/** Evento de domínio publicado pela camada de aplicação. */
export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: string;
  readonly sessionId: string;
  /** Correlaciona o evento com a requisição HTTP/CLI que o originou. */
  readonly traceId?: string;
}

export interface InteractionCompletedEvent extends DomainEvent {
  readonly type: "InteractionCompleted";
  readonly handlerUsed: string;
  readonly confidence: number;
  readonly latencyMs?: number;
}

export interface HandoffRequestedEvent extends DomainEvent {
  readonly type: "HandoffRequested";
  readonly handlerUsed: string;
  readonly corridor: string;
}

/** O LLM estava configurado, mas a resposta veio da rota determinística (fallback). */
export interface LlmFallbackUsedEvent extends DomainEvent {
  readonly type: "LlmFallbackUsed";
  readonly handlerUsed: string;
}

export type TechBotEvent = InteractionCompletedEvent | HandoffRequestedEvent | LlmFallbackUsedEvent;

export type TechBotEventType = TechBotEvent["type"];

/** Assinante do barramento (Observer). */
export type EventHandler = (event: TechBotEvent) => void;

/** Porta de saída do barramento de eventos (Publish/Subscribe). */
export interface EventBusPort {
  publish(event: TechBotEvent): Promise<void>;
  /** Registra um observador; devolve a função que cancela a assinatura. */
  subscribe(handler: EventHandler): () => void;
}
