import type { EventBusPort } from "../../application/ports/output/eventBusPort.js";
import { AuditLogObserver } from "./auditLogObserver.js";
import { HandoffAlertObserver } from "./handoffAlertObserver.js";
import { MetricsObserver } from "./metricsObserver.js";
import { StructuredLogger } from "./structuredLogger.js";

export { AuditLogObserver, toAuditRecord } from "./auditLogObserver.js";
export { HandoffAlertObserver, type HandoffAlert } from "./handoffAlertObserver.js";
export { MetricsObserver, type MetricsSnapshot } from "./metricsObserver.js";
export { StructuredLogger, silentLogger, type LogFields, type LogLevel } from "./structuredLogger.js";

export interface Observability {
  metrics: MetricsObserver;
  handoffAlerts: HandoffAlertObserver;
  audit: AuditLogObserver | null;
  logger: StructuredLogger;
}

export interface ObservabilityOptions {
  logger?: StructuredLogger;
  /** Caminho do JSONL de auditoria; `null` desliga a trilha em arquivo. */
  auditPath?: string | null;
  /** Loga cada evento de domínio no logger estruturado. */
  logEvents?: boolean;
}

/** Conecta os observadores ao barramento (chamado só pela composition root). */
export function attachObservability(bus: EventBusPort, opts: ObservabilityOptions = {}): Observability {
  const logger = opts.logger ?? new StructuredLogger();
  const metrics = new MetricsObserver();
  const handoffAlerts = new HandoffAlertObserver((alert) =>
    logger.warn("handoff solicitado", {
      trace_id: alert.traceId,
      session_id: alert.sessionId,
      corredor: alert.corredor,
    }),
  );
  const audit = opts.auditPath ? AuditLogObserver.toFile(opts.auditPath) : null;

  bus.subscribe((e) => metrics.onEvent(e));
  bus.subscribe((e) => handoffAlerts.onEvent(e));
  if (audit) bus.subscribe((e) => audit.onEvent(e));
  if (opts.logEvents) {
    bus.subscribe((e) =>
      logger.info("evento de domínio", { trace_id: e.traceId, session_id: e.sessionId, evento: e.type }),
    );
  }

  return { metrics, handoffAlerts, audit, logger };
}
