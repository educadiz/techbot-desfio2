import type { RehObserver } from "../eventBus.js";
import type { DecisionKind, RehEvent } from "../events.js";

export interface MetricsSnapshot {
  mensagens: number;
  respostas: number;
  porTipo: Partial<Record<DecisionKind, number>>;
  jailbreaksBloqueados: number;
  fallbacks: { l1: number; l2: number; l3: number };
  handoffs: number;
  latenciaMediaMs: number;
}

/** Analytics: contabiliza o uso do assistente sem tocar no motor. */
export class MetricsObserver implements RehObserver {
  readonly name = "metricas";
  private mensagens = 0;
  private respostas = 0;
  private latenciaTotal = 0;
  private jailbreaks = 0;
  private handoffs = 0;
  private readonly porTipo: Partial<Record<DecisionKind, number>> = {};
  private readonly fallbacks = { l1: 0, l2: 0, l3: 0 };

  onEvent(event: RehEvent): void {
    switch (event.type) {
      case "mensagem.recebida":
        this.mensagens += 1;
        break;
      case "resposta.gerada":
        this.respostas += 1;
        this.latenciaTotal += event.latenciaMs;
        this.porTipo[event.tipo] = (this.porTipo[event.tipo] ?? 0) + 1;
        break;
      case "seguranca.jailbreak_bloqueado":
        this.jailbreaks += 1;
        break;
      case "fallback.acionado":
        this.fallbacks[`l${event.nivel}`] += 1;
        break;
      case "handoff.solicitado":
        this.handoffs += 1;
        break;
    }
  }

  snapshot(): MetricsSnapshot {
    return {
      mensagens: this.mensagens,
      respostas: this.respostas,
      porTipo: { ...this.porTipo },
      jailbreaksBloqueados: this.jailbreaks,
      fallbacks: { ...this.fallbacks },
      handoffs: this.handoffs,
      latenciaMediaMs:
        this.respostas === 0 ? 0 : Math.round((this.latenciaTotal / this.respostas) * 100) / 100,
    };
  }
}
