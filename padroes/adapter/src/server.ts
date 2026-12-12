import "dotenv/config";

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

import { llmConfigured, llmProviderLabel } from "./infrastructure/llm/llmShared.js";
import { buildObservableRehEngine } from "./composition/buildRehEngine.js";
import { ConversationManager } from "./domain/conversation.js";
import type { ChatMessage } from "./application/ports/output/llmGatewayPort.js";
import type { RehResponse } from "./domain/schema.js";
import { SYSTEM_PROMPT_CANONICAL } from "./prompts/systemPrompt.js";
import type { StructuredLogger } from "./infrastructure/observability/index.js";
import { observabilityView } from "./interfaces/http/observabilityController.js";

const RESPONSE_WARNING =
  "Dados didáticos: não use esta resposta para planejamento ou operação de voo.";
const HANDOFF_WARNING =
  "Handoff simulado: nenhuma transferência foi realizada e o CTA não foi contatado por este aplicativo.";

const { engine, observability } = buildObservableRehEngine({
  auditPath: process.env.AUDIT_LOG_PATH ?? "logs/auditoria.jsonl",
  logEvents: process.env.LOG_DOMAIN_EVENTS === "1",
});
const logger = observability.logger;
const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");
const port = Number(process.env.PORT ?? 3847);

type SessionState = {
  manager: ConversationManager;
  history: ChatMessage[];
  handoff: boolean;
};

const sessions = new Map<string, SessionState>();

function json(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    req.on("error", reject);
  });
}

function contentType(filePath: string): string {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  return "application/octet-stream";
}

function serveStatic(urlPath: string, res: http.ServerResponse): boolean {
  const safe = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(publicDir, safe === "/" || safe === "" ? "index.html" : safe);
  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return true;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    return false;
  }
  const data = fs.readFileSync(filePath);
  res.writeHead(200, { "Content-Type": contentType(filePath) });
  res.end(data);
  return true;
}

function getOrCreateSession(sessionId?: string): { id: string; state: SessionState } {
  const id = sessionId && sessions.has(sessionId) ? sessionId : randomUUID();
  if (!sessions.has(id)) {
    sessions.set(id, {
      manager: new ConversationManager(),
      history: [],
      handoff: false,
    });
  }
  return { id, state: sessions.get(id)! };
}

function sessionMetrics(state: SessionState) {
  const mgr = state.manager;
  const pruned = mgr.getPrunedMessages(state.history);
  return {
    messageCount: state.history.length,
    prunedCount: pruned.length,
    tokensEstimate: mgr.estimateTokens(pruned),
    consecutiveFallbacks: mgr.consecutiveFallbacks,
    lastTma: mgr.lastTma ?? "—",
    handoff: state.handoff,
  };
}

async function handleChat(body: string, traceId: string, reqLog: { sessionId?: string }) {
  const data = JSON.parse(body) as { message?: string; sessionId?: string };
  const message = (data.message ?? "").trim();
  if (!message) throw new Error("Campo message é obrigatório.");

  const { id, state } = getOrCreateSession(data.sessionId);
  reqLog.sessionId = id;
  const metricsBefore = sessionMetrics(state);

  if (state.handoff) {
    return {
      sessionId: id,
      blocked: true,
      handoffWarning: HANDOFF_WARNING,
      llm: llmProviderLabel(),
      llmOn: llmConfigured(),
      metrics: metricsBefore,
      responseWarning: RESPONSE_WARNING,
    };
  }

  state.history.push({ role: "user", content: message });
  const response = await engine.process(message, state.manager, state.history, {
    sessionId: id,
    traceId,
  });

  let display = response.resposta_usuario;
  if (response.requires_handoff) {
    state.handoff = true;
    display += "\n\n**[L3 — Handoff simulado]**";
  }

  state.history.push({ role: "assistant", content: display });

  return {
    sessionId: id,
    blocked: false,
    llm: llmProviderLabel(),
    llmOn: llmConfigured(),
    response,
    display,
    metrics: sessionMetrics(state),
    responseWarning: RESPONSE_WARNING,
    handoffWarning: HANDOFF_WARNING,
    systemPrompt: SYSTEM_PROMPT_CANONICAL.trim(),
  };
}

function traceIdFrom(req: http.IncomingMessage): string {
  const header = req.headers["x-trace-id"];
  const value = Array.isArray(header) ? header[0] : header;
  return value && /^[\w-]{1,64}$/.test(value) ? value : randomUUID();
}

function logRequest(
  log: StructuredLogger,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  startedAt: number,
  sessionId?: string,
): void {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (!path.startsWith("/api/")) return;
  log.info("http request", {
    session_id: sessionId,
    method: req.method,
    path,
    status: res.statusCode,
    duration_ms: Date.now() - startedAt,
  });
}

const server = http.createServer(async (req, res) => {
  const startedAt = Date.now();
  const traceId = traceIdFrom(req);
  const reqLog: { sessionId?: string } = {};
  const log = logger.child({ trace_id: traceId });
  res.setHeader("X-Trace-Id", traceId);
  res.on("finish", () => logRequest(log, req, res, startedAt, reqLog.sessionId));
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (req.method === "GET" && url.pathname === "/api/observabilidade") {
      json(res, 200, observabilityView(observability.metrics, observability.handoffAlerts));
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/health") {
      json(res, 200, {
        ok: true,
        llm: llmProviderLabel(),
        llmOn: llmConfigured(),
        systemPrompt: SYSTEM_PROMPT_CANONICAL.trim(),
        responseWarning: RESPONSE_WARNING,
        handoffWarning: HANDOFF_WARNING,
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/chat") {
      const body = await readBody(req);
      try {
        json(res, 200, await handleChat(body, traceId, reqLog));
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro ao processar mensagem.";
        log.warn("chat rejeitado", { session_id: reqLog.sessionId, erro: msg });
        json(res, 400, { error: msg });
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/reset") {
      const body = await readBody(req);
      const data = body ? (JSON.parse(body) as { sessionId?: string }) : {};
      if (data.sessionId) sessions.delete(data.sessionId);
      json(res, 200, { ok: true });
      return;
    }

    if (req.method === "GET" && serveStatic(url.pathname, res)) {
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  } catch (err) {
    log.error("erro interno", { erro: err instanceof Error ? err.message : String(err) });
    json(res, 500, { error: "Erro interno do servidor.", traceId });
  }
});

server.listen(port, () => {
  logger.info("servidor iniciado", { port, llm: llmProviderLabel() });
  console.log("REH Assistant — ENGSW01");
  console.log(`  Web:  http://localhost:${port}`);
  console.log(`  LLM:  ${llmProviderLabel()}`);
  console.log(`  Obs:  http://localhost:${port}/api/observabilidade`);
  console.log('  CLI:  npm run demo -- "sua pergunta"');
});