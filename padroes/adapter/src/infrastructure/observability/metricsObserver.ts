import type { TechBotEvent } from "../../application/ports/output/eventBusPort.js";

export interface MetricsSnapshot {
  interacoes: number;
  porHandler: Record<string, number>;
  confiancaMedia: number;
  latenciaMediaMs: number;
  handoffs: number;
  fallbacksLlm: number;
  sessoesAtivas: number;
  desde: string;
}

/** Observer de analytics: contabiliza o uso do assistente sem tocar no motor. */
export class MetricsObserver {
  readonly name = "metricas";
  private interacoes = 0;
  private somaConfianca = 0;
  private somaLatencia = 0;
  private comLatencia = 0;
  private handoffs = 0;
  private fallbacksLlm = 0;
  private readonly porHandler: Record<string, number> = {};
  private readonly sessoes = new Set<string>();

  constructor(private readonly desde: string = new Date().toISOString()) {}

  onEvent(event: TechBotEvent): void {
    this.sessoes.add(event.sessionId);
    switch (event.type) {
      case "InteractionCompleted":
        this.interacoes += 1;
        this.somaConfianca += event.confidence;
        this.porHandler[event.handlerUsed] = (this.porHandler[event.handlerUsed] ?? 0) + 1;
        if (event.latencyMs !== undefined) {
          this.somaLatencia += event.latencyMs;
          this.comLatencia += 1;
        }
        break;
      case "HandoffRequested":
        this.handoffs += 1;
        break;
      case "LlmFallbackUsed":
        this.fallbacksLlm += 1;
        break;
    }
  }

  snapshot(): MetricsSnapshot {
    return {
      interacoes: this.interacoes,
      porHandler: { ...this.porHandler },
      confiancaMedia: round(this.interacoes === 0 ? 0 : this.somaConfianca / this.interacoes),
      latenciaMediaMs: round(this.comLatencia === 0 ? 0 : this.somaLatencia / this.comLatencia),
      handoffs: this.handoffs,
      fallbacksLlm: this.fallbacksLlm,
      sessoesAtivas: this.sessoes.size,
      desde: this.desde,
    };
  }
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
