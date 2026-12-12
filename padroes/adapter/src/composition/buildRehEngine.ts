import { JsonKnowledgeAdapter } from "../infrastructure/knowledge/jsonKnowledgeAdapter.js";
import { RehEngine } from "../application/rehEngine.js";
import { CompositeLlmAdapter, ResilientLlmDecorator } from "../infrastructure/llm/index.js";
import { InMemoryEventBus } from "../infrastructure/messaging/inMemoryEventBus.js";
import {
  attachObservability,
  StructuredLogger,
  type Observability,
  type ObservabilityOptions,
} from "../infrastructure/observability/index.js";
import type { EventBusPort } from "../application/ports/output/eventBusPort.js";
import type { LlmGenerationPort } from "../application/ports/output/llmGatewayPort.js";
import type { RehKnowledgePort } from "../application/ports/output/knowledgeGatewayPort.js";

export interface BuildOptions {
  knowledge?: RehKnowledgePort;
  llm?: LlmGenerationPort;
  events?: EventBusPort;
  /** Decorator de resiliência (timeout, retry, circuit breaker). Padrão: ativado. */
  resilientLlm?: boolean;
}

/** Bus de eventos padrão (observabilidade / auditoria assíncrona simulada). */
export function createDefaultEventBus(logger = new StructuredLogger()): InMemoryEventBus {
  return new InMemoryEventBus((err, event) =>
    logger.error("observador falhou", {
      trace_id: event.traceId,
      session_id: event.sessionId,
      evento: event.type,
      erro: err instanceof Error ? err.message : String(err),
    }),
  );
}

function defaultLlm(resilient: boolean): LlmGenerationPort {
  const composite = new CompositeLlmAdapter();
  return resilient ? new ResilientLlmDecorator(composite) : composite;
}

/** Composition root — único lugar que instancia adaptadores concretos (Adapter + Decorator). */
export function buildRehEngine(opts: BuildOptions = {}): RehEngine {
  const resilient = opts.resilientLlm ?? true;
  const knowledge = opts.knowledge ?? new JsonKnowledgeAdapter();
  const llm = opts.llm ?? defaultLlm(resilient);
  const events = opts.events ?? createDefaultEventBus();
  return new RehEngine(knowledge, llm, events);
}

/** Motor + observadores (métricas, auditoria JSONL, alerta de handoff) ligados ao mesmo barramento. */
export function buildObservableRehEngine(
  opts: Omit<BuildOptions, "events"> & ObservabilityOptions = {},
): { engine: RehEngine; observability: Observability; bus: InMemoryEventBus } {
  const logger = opts.logger ?? new StructuredLogger();
  const bus = createDefaultEventBus(logger);
  const observability = attachObservability(bus, { ...opts, logger });
  return { engine: buildRehEngine({ ...opts, events: bus }), observability, bus };
}
