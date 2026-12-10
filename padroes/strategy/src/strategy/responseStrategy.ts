import type { ConversationManager } from "../domain/conversation.js";
import type { RehResponse } from "../domain/schema.js";
import type { CorridorRecord, RehKnowledgePort, RetrievalHit } from "../ports/knowledgePort.js";
import type { ChatMessage } from "../ports/llmPort.js";

export interface ResponseContext {
  userText: string;
  textLower: string;
  manager: ConversationManager;
  history: ChatMessage[];
  knowledge: RehKnowledgePort;
  hits: RetrievalHit[];
  topScore: number;
  corridor: CorridorRecord | null;
  tma: string | null;
}

export interface ResponseStrategy {
  respond(context: ResponseContext): Promise<RehResponse>;
}
