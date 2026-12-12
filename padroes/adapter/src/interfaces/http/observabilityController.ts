import type { HandoffAlertObserver } from "../../infrastructure/observability/handoffAlertObserver.js";
import type { MetricsObserver, MetricsSnapshot } from "../../infrastructure/observability/metricsObserver.js";

export interface ObservabilityView {
  status: "ok";
  metricas: MetricsSnapshot;
  handoffsPendentes: number;
  ultimosHandoffs: ReturnType<HandoffAlertObserver["pendentes"]>;
}

const ULTIMOS = 10;

/** Monta a resposta de `GET /api/observabilidade` a partir dos observadores. */
export function observabilityView(metrics: MetricsObserver, alerts: HandoffAlertObserver): ObservabilityView {
  const pendentes = alerts.pendentes();
  return {
    status: "ok",
    metricas: metrics.snapshot(),
    handoffsPendentes: pendentes.length,
    ultimosHandoffs: pendentes.slice(-ULTIMOS),
  };
}
