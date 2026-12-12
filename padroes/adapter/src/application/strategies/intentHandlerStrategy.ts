import type { RehResponse } from "../../domain/schema.js";
import type { ProcessingContext } from "./processingContext.js";

/** Strategy + Chain of Responsibility — retorna `null` para passar à próxima estratégia. */
export interface IntentHandlerStrategy {
  readonly name: string;
  canHandle(ctx: ProcessingContext): boolean;
  handle(ctx: ProcessingContext): Promise<RehResponse | null>;
}