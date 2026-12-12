import { JsonKnowledgeAdapter } from "../infrastructure/knowledge/jsonKnowledgeAdapter.js";
import { RehEngine } from "../application/rehEngine.js";
import { CompositeLlmAdapter, ResilientLlmDecorator } from "../infrastructure/llm/index.js";
import { InMemoryEventBus } from "../infrastructure/messaging/inMemoryEventBus.js";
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
export function createDefaultEventBus(): InMemoryEventBus {
  const bus = new InMemoryEventBus();
  bus.on((event) => {
    if (process.env.LOG_DOMAIN_EVENTS === "1") {
      console.info("[domain-event]", JSON.stringify(event));
    }
  });
  return bus;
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