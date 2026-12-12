import OpenAI from "openai";

import type { RehResponse } from "../../domain/schema.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";
import {
  buildApiMessages,
  buildUserBlock,
  validateRawJson,
} from "./llmShared.js";

export class OpenAiLlmAdapter implements LlmGenerationPort {
  private readonly client: OpenAI | null;

  constructor() {
    this.client = process.env.OPENAI_API_KEY
      ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
      : null;
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  providerLabel(): string {
    return `OpenAI (${process.env.OPENAI_MODEL ?? "gpt-4o-mini"})`;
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
    const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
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