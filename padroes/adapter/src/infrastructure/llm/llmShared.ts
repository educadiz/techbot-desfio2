import { parseRehResponse } from "../../domain/schema.js";
import type { RehResponse } from "../../domain/schema.js";
import type { ChatMessage } from "../../application/ports/output/llmGatewayPort.js";

export function buildUserBlock(
  userText: string,
  ragContext: string,
  consecutiveFallbacks: number,
  lastTma: string | null,
): string {
  return [
    "CONTEXTO_RAG (única fonte para fatos REH/aeródromo — se ausente, diga que não há na base; não use conhecimento externo):",
    ragContext,
    "",
    `TMA_em_contexto: ${lastTma ?? "desconhecida"}`,
    `fallbacks_consecutivos: ${consecutiveFallbacks}`,
    "Regra REH: L1/L2/L3 só se o piloto quer consulta operacional REH e faltam dados " +
      "(fallbacks=0 e rota ambígua → L1; =1 → L2 menu TMA; >=2 sem clarificação → requires_handoff L3). " +
      "Se a mensagem for genérica ou fora de REH, responda normalmente em resposta_usuario " +
      "(ver [2.1] do prompt) com JSON neutro — sem L1/L2/L3.",
    "",
    `Mensagem do piloto:\n${userText}`,
  ].join("\n");
}

export function buildApiMessages(
  prunedMessages: ChatMessage[],
  userBlock: string,
): ChatMessage[] {
  const apiMessages: ChatMessage[] = [];
  for (const m of prunedMessages) {
    if (m.role === "system") {
      apiMessages.push({
        role: "system",
        content: `${m.content}\n\nResponda APENAS com um objeto JSON no esquema REH.`,
      });
    } else {
      apiMessages.push(m);
    }
  }
  apiMessages.push({ role: "user", content: userBlock });
  return apiMessages;
}

export function validateRawJson(raw: string): RehResponse | null {
  try {
    return parseRehResponse(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function llmConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY || process.env.OPENAI_API_KEY);
}

export function llmProviderLabel(): string {
  if (process.env.GROQ_API_KEY) {
    return `Groq (${process.env.GROQ_MODEL ?? "openai/gpt-oss-20b"})`;
  }
  if (process.env.OPENAI_API_KEY) {
    return `OpenAI (${process.env.OPENAI_MODEL ?? "gpt-4o-mini"})`;
  }
  return "OFF (local)";
}

export function providerOrder(): string[] {
  const prefer = (process.env.LLM_PROVIDER ?? "auto").toLowerCase();
  if (prefer === "openai") return ["openai", "groq"].filter(hasKey);
  if (prefer === "groq") return ["groq", "openai"].filter(hasKey);
  const order: string[] = [];
  if (process.env.GROQ_API_KEY) order.push("groq");
  if (process.env.OPENAI_API_KEY) order.push("openai");
  return order;

  function hasKey(p: string): boolean {
    return p === "groq" ? Boolean(process.env.GROQ_API_KEY) : Boolean(process.env.OPENAI_API_KEY);
  }
}