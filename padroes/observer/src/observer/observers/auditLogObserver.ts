import fs from "node:fs";
import path from "node:path";

import type { RehObserver } from "../eventBus.js";
import type { RehEvent } from "../events.js";

export type AuditSink = (line: string) => void;

const MAX_TEXT = 200;

/** Converte o evento numa linha de auditoria enxuta (sem o JSON completo da resposta). */
export function toAuditRecord(event: RehEvent): Record<string, unknown> {
  const base = { em: event.em, evento: event.type, sessao: event.sessionId };
  switch (event.type) {
    case "mensagem.recebida":
    case "seguranca.jailbreak_bloqueado":
      return { ...base, texto: event.texto.slice(0, MAX_TEXT) };
    case "resposta.gerada":
      return {
        ...base,
        tipo: event.tipo,
        corredor: event.resposta.corredor_reh,
        confianca: event.resposta.nivel_confianca,
        latenciaMs: event.latenciaMs,
      };
    case "fallback.acionado":
      return { ...base, nivel: event.nivel };
    case "handoff.solicitado":
      return { ...base, motivo: event.motivo };
  }
}

/** Trilha de auditoria em JSON Lines (um evento por linha). */
export class AuditLogObserver implements RehObserver {
  readonly name = "auditoria";

  constructor(private readonly sink: AuditSink) {}

  static toFile(filePath: string): AuditLogObserver {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    return new AuditLogObserver((line) => fs.appendFileSync(filePath, line + "\n", "utf-8"));
  }

  onEvent(event: RehEvent): void {
    this.sink(JSON.stringify(toAuditRecord(event)));
  }
}
