import Groq from "groq-sdk";

import type { RehResponse } from "../../domain/schema.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";
import {
  buildApiMessages,
  buildUserBlock,
  validateRawJson,
} from "./llmShared.js";

export class GroqLlmAdapter implements LlmGenerationPort {
  private readonly client: Groq | null;

  constructor() {
    this.client = process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null;
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  providerLabel(): string {
    return `Groq (${process.env.GROQ_MODEL ?? "openai/gpt-oss-20b"})`;
  }

  async generate(params: Parameters<LlmGenerationPort["generate"]>[0]): Promise<RehResponse | null> {
    if (!this.client) return null;
    const userBlock = buildUserBlock(
      params.userText,
      params.ragContext,
      params.consecutiveFallbacks,
      params.lastTma,
    );
    const messages = buildApiMessages(params.prunedMessages, userBlock);
    const model = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b";
    const completion = await this.client.chat.completions.create({
      model,
      messages,
      temperature: 0.1,
      response_format: { type: "json_object" },
    });
    const raw = completion.choices[0]?.message?.content ?? "{}";
    return validateRawJson(raw);
  }
}