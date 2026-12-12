import type { RehResponse } from "../../../domain/schema.js";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmGenerationPort {
  isConfigured(): boolean;
  providerLabel(): string;
  generate(params: {
    userText: string;
    ragContext: string;
    prunedMessages: ChatMessage[];
    consecutiveFallbacks: number;
    lastTma: string | null;
  }): Promise<RehResponse | null>;
}

export type LLMGatewayPort = LlmGenerationPort;