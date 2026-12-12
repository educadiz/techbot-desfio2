import type {
  EventBusPort,
  EventHandler,
  TechBotEvent,
} from "../../application/ports/output/eventBusPort.js";

/**
 * Publicador síncrono em memória (substituível por RabbitMQ/Kafka em produção).
 * Uma falha em um observador não interrompe os demais nem a resposta ao piloto.
 */
export class InMemoryEventBus implements EventBusPort {
  private readonly handlers = new Set<EventHandler>();

  constructor(private readonly onHandlerError: (err: unknown, event: TechBotEvent) => void = () => {}) {}

  subscribe(handler: EventHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  /** Atalho mantido por compatibilidade com a versão anterior. */
  on(handler: EventHandler): void {
    this.subscribe(handler);
  }

  async publish(event: TechBotEvent): Promise<void> {
    for (const h of this.handlers) {
      try {
        h(event);
      } catch (err) {
        this.onHandlerError(err, event);
      }
    }
  }
}
