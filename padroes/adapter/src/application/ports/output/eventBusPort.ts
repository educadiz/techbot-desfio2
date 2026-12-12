export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: string;
}

export interface InteractionCompletedEvent extends DomainEvent {
  readonly type: "InteractionCompleted";
  readonly sessionId: string;
  readonly handlerUsed: string;
  readonly confidence: number;
}

export interface EventBusPort {
  publish(event: DomainEvent): Promise<void>;
}