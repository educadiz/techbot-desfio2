import type { DomainEvent, EventBusPort } from "../../application/ports/output/eventBusPort.js";

/** Publicador síncrono em memória (substituível por RabbitMQ/Kafka em produção). */
export class InMemoryEventBus implements EventBusPort {
  private readonly handlers: Array<(event: DomainEvent) => void> = [];

  on(handler: (event: DomainEvent) => void): void {
    this.handlers.push(handler);
  }

  async publish(event: DomainEvent): Promise<void> {
    for (const h of this.handlers) h(event);
  }
}