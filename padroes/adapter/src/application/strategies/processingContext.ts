import type { ConversationManager } from "../../domain/conversation.js";
import type { ChatMessage } from "../../application/ports/output/llmGatewayPort.js";
import type { RehKnowledgePort, RetrievalHit } from "../../application/ports/output/knowledgeGatewayPort.js";
import type { CorridorRecord } from "../../application/ports/output/knowledgeGatewayPort.js";

export class ProcessingContext {
  readonly userText: string;
  readonly textLower: string;
  readonly manager: ConversationManager;
  readonly history: ChatMessage[];
  readonly hits: RetrievalHit[];
  readonly topScore: number;
  readonly ragContext: string;
  readonly pruned: ChatMessage[];
  readonly corridor: CorridorRecord | null;
  readonly tma: string | null;

  constructor(
    public readonly knowledge: RehKnowledgePort,
    userText: string,
    manager: ConversationManager,
    history: ChatMessage[],
  ) {
    this.userText = userText;
    this.textLower = userText.toLowerCase().trim();
    this.manager = manager;
    this.history = history;
    this.hits = knowledge.semanticSearch(userText, 3);
    this.topScore = this.hits[0]?.score ?? 0;
    this.ragContext = knowledge.contextBlock(this.hits);
    this.pruned = manager.getPrunedMessages(history);
    this.corridor = knowledge.matchCorridorByAlias(userText);
    this.tma = knowledge.detectTma(userText);
  }
}