import { CompositeLlmAdapter } from "../adapters/compositeLlmAdapter.js";
import { JsonKnowledgeAdapter } from "../adapters/jsonKnowledgeAdapter.js";
import { RehEngine } from "../domain/rehEngine.js";
import type { LlmGenerationPort } from "../ports/llmPort.js";
import type { RehKnowledgePort } from "../ports/knowledgePort.js";
import type { ResponseStrategy } from "../strategy/responseStrategy.js";

export interface BuildOptions {
  knowledge?: RehKnowledgePort;
  llm?: LlmGenerationPort;
  strategy?: ResponseStrategy;
}

/** Composition root — único lugar que instancia adaptadores concretos. */
export function buildRehEngine(opts: BuildOptions = {}): RehEngine {
  return new RehEngine(
    opts.knowledge ?? new JsonKnowledgeAdapter(),
    opts.llm ?? new CompositeLlmAdapter(),
    opts.strategy,
  );
}