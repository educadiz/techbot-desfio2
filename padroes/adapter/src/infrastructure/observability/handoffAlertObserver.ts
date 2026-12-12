import type { TechBotEvent } from "../../application/ports/output/eventBusPort.js";

export interface HandoffAlert {
  sessionId: string;
  traceId?: string;
  corredor: string;
  em: string;
}

export type HandoffNotifier = (alert: HandoffAlert) => void;

/**
 * Observer de alerta: fila de handoffs para o controle de tráfego (simulado).
 * Num sistema real, o notifier enviaria e-mail, mensagem ou push ao ATC.
 */
export class HandoffAlertObserver {
  readonly name = "alerta-handoff";
  private readonly fila: HandoffAlert[] = [];

  constructor(private readonly notify: HandoffNotifier = () => {}) {}

  onEvent(event: TechBotEvent): void {
    if (event.type !== "HandoffRequested") return;
    const alert: HandoffAlert = {
      sessionId: event.sessionId,
      traceId: event.traceId,
      corredor: event.corridor,
      em: event.occurredAt,
    };
    this.fila.push(alert);
    this.notify(alert);
  }

  pendentes(): readonly HandoffAlert[] {
    return [...this.fila];
  }
}
