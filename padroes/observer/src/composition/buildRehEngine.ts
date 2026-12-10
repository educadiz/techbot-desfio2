import { CompositeLlmAdapter } from "../adapters/compositeLlmAdapter.js";
import { JsonKnowledgeAdapter } from "../adapters/jsonKnowledgeAdapter.js";
import { RehEngine } from "../domain/rehEngine.js";
import type { LlmGenerationPort } from "../ports/llmPort.js";
import type { RehKnowledgePort } from "../ports/knowledgePort.js";
import { RehEventBus, type RehObserver } from "../observer/eventBus.js";

export interface BuildOptions {
  knowledge?: RehKnowledgePort;
  llm?: LlmGenerationPort;
  /** Barramento de eventos (Subject). Padrão: um novo, vazio. */
  events?: RehEventBus;
  /** Observadores registrados na criação do motor. */
  observers?: RehObserver[];
}

/** Composition root — único lugar que instancia adaptadores concretos. */
export function buildRehEngine(opts: BuildOptions = {}): RehEngine {
  const events = opts.events ?? new RehEventBus();
  for (const observer of opts.observers ?? []) events.subscribe(observer);
  return new RehEngine(
    opts.knowledge ?? new JsonKnowledgeAdapter(),
    opts.llm ?? new CompositeLlmAdapter(),
    events,
  );
}