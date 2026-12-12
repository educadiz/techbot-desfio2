import { SYSTEM_PROMPT_CANONICAL } from "../prompts/systemPrompt.js";
import type { ChatMessage } from "../application/ports/output/llmGatewayPort.js";

export class ConversationManager {
  consecutiveFallbacks = 0;
  handoffActive = false;
  lastTma: string | null = null;

  constructor(
    readonly systemPrompt: string = SYSTEM_PROMPT_CANONICAL,
    readonly maxTurns = 6,
  ) {}

  getPrunedMessages(history: ChatMessage[]): ChatMessage[] {
    const pruned: ChatMessage[] = [{ role: "system", content: this.systemPrompt }];
    const maxMessages = this.maxTurns * 2;
    const recent = history.length > maxMessages ? history.slice(-maxMessages) : history;
    pruned.push(...recent);
    return pruned;
  }

  estimateTokens(messages: ChatMessage[]): number {
    return messages.reduce((sum, m) => sum + (m.content?.length ?? 0), 0) >> 2;
  }
}