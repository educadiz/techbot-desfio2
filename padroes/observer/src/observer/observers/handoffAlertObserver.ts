import type { RehObserver } from "../eventBus.js";
import type { HandoffSolicitado, RehEvent } from "../events.js";

export interface HandoffAlert {
  sessionId: string;
  motivo: HandoffSolicitado["motivo"];
  em: string;
}

export type HandoffNotifier = (alert: HandoffAlert) => void;

/**
 * Fila de alertas para o controle de tráfego (simulado).
 * Num sistema real, o notifier enviaria e-mail, mensagem ou push ao ATC.
 */
export class HandoffAlertObserver implements RehObserver {
  readonly name = "alerta-handoff";
  readonly interests = ["handoff.solicitado"] as const;
  private readonly fila: HandoffAlert[] = [];

  constructor(private readonly notify: HandoffNotifier = () => {}) {}

  onEvent(event: RehEvent): void {
    if (event.type !== "handoff.solicitado") return;
    const alert: HandoffAlert = { sessionId: event.sessionId, motivo: event.motivo, em: event.em };
    this.fila.push(alert);
    this.notify(alert);
  }

  pendentes(): readonly HandoffAlert[] {
    return [...this.fila];
  }
}
