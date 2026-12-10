import type { RehEvent, RehEventType } from "./events.js";

/** Observer: qualquer objeto que reage a eventos do motor. */
export interface RehObserver {
  /** Nome legível (usado em logs de erro). */
  readonly name: string;
  /** Tipos de evento de interesse; omitido = todos. */
  readonly interests?: readonly RehEventType[];
  onEvent(event: RehEvent): void;
}

export type ObserverErrorHandler = (observer: RehObserver, event: RehEvent, error: unknown) => void;

/**
 * Subject do padrão Observer.
 * O motor só conhece esta classe; não sabe quem está ouvindo.
 * Falha de um observador é isolada: não quebra a resposta ao piloto
 * nem impede os demais observadores de receberem o evento.
 */
export class RehEventBus {
  private readonly observers = new Set<RehObserver>();

  constructor(
    private readonly onError: ObserverErrorHandler = (obs, ev, err) =>
      console.error(`[observer:${obs.name}] falhou em ${ev.type}:`, err),
  ) {}

  subscribe(observer: RehObserver): () => void {
    this.observers.add(observer);
    return () => this.unsubscribe(observer);
  }

  unsubscribe(observer: RehObserver): void {
    this.observers.delete(observer);
  }

  get size(): number {
    return this.observers.size;
  }

  publish(event: RehEvent): void {
    for (const observer of this.observers) {
      if (observer.interests && !observer.interests.includes(event.type)) continue;
      try {
        observer.onEvent(event);
      } catch (error) {
        this.onError(observer, event, error);
      }
    }
  }

  publishAll(events: readonly RehEvent[]): void {
    for (const event of events) this.publish(event);
  }
}
