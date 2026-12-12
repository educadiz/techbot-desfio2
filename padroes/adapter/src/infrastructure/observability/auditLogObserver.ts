import fs from "node:fs";
import path from "node:path";

import type { TechBotEvent } from "../../application/ports/output/eventBusPort.js";

export type AuditSink = (line: string) => void;

/** Converte o evento numa linha de auditoria enxuta (snake_case, um evento por linha). */
export function toAuditRecord(event: TechBotEvent): Record<string, unknown> {
  const base = {
    ts: event.occurredAt,
    evento: event.type,
    session_id: event.sessionId,
    trace_id: event.traceId ?? null,
  };
  switch (event.type) {
    case "InteractionCompleted":
      return { ...base, handler: event.handlerUsed, confianca: event.confidence, latencia_ms: event.latencyMs ?? null };
    case "HandoffRequested":
      return { ...base, handler: event.handlerUsed, corredor: event.corridor };
    case "LlmFallbackUsed":
      return { ...base, handler: event.handlerUsed };
  }
}

/** Observer de auditoria: trilha em JSON Lines. */
export class AuditLogObserver {
  readonly name = "auditoria";

  constructor(private readonly sink: AuditSink) {}

  static toFile(filePath: string): AuditLogObserver {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    return new AuditLogObserver((line) => fs.appendFileSync(filePath, line + "\n", "utf-8"));
  }

  onEvent(event: TechBotEvent): void {
    this.sink(JSON.stringify(toAuditRecord(event)));
  }
}
