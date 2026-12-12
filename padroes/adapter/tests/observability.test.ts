import { describe, expect, it } from "vitest";

import { StubLlmAdapter } from "../src/infrastructure/llm/stubLlmAdapter.js";
import type { TechBotEvent } from "../src/application/ports/output/eventBusPort.js";
import { buildObservableRehEngine } from "../src/composition/buildRehEngine.js";
import { ConversationManager } from "../src/domain/conversation.js";
import { InMemoryEventBus } from "../src/infrastructure/messaging/inMemoryEventBus.js";
import {
  AuditLogObserver,
  HandoffAlertObserver,
  MetricsObserver,
  StructuredLogger,
  toAuditRecord,
} from "../src/infrastructure/observability/index.js";
import { observabilityView } from "../src/interfaces/http/observabilityController.js";
import type { LlmGenerationPort } from "../src/application/ports/output/llmGatewayPort.js";

const at = "2026-12-12T12:00:00.000Z";

const completed = (sessionId: string, handlerUsed: string, confidence: number, latencyMs = 10): TechBotEvent => ({
  type: "InteractionCompleted",
  occurredAt: at,
  sessionId,
  traceId: "t-1",
  handlerUsed,
  confidence,
  latencyMs,
});

const handoff = (sessionId: string): TechBotEvent => ({
  type: "HandoffRequested",
  occurredAt: at,
  sessionId,
  traceId: "t-2",
  handlerUsed: "SafetyGuardStrategy",
  corridor: "REH-01",
});

/** LLM "configurado" que sempre falha: força a rota determinística. */
class FailingLlm implements LlmGenerationPort {
  isConfigured(): boolean {
    return true;
  }
  providerLabel(): string {
    return "falha (teste)";
  }
  async generate() {
    return null;
  }
}

function capture() {
  const lines: string[] = [];
  return { lines, logger: new StructuredLogger((l) => lines.push(l), {}, () => new Date(at)) };
}

describe("InMemoryEventBus (subscribe/publish)", () => {
  it("entrega o evento a todos os assinantes e permite cancelar", async () => {
    const bus = new InMemoryEventBus();
    const a: string[] = [];
    const b: string[] = [];
    const off = bus.subscribe((e) => a.push(e.type));
    bus.subscribe((e) => b.push(e.type));

    await bus.publish(completed("s1", "RehRoutingStrategy", 0.9));
    off();
    await bus.publish(handoff("s1"));

    expect(a).toEqual(["InteractionCompleted"]);
    expect(b).toEqual(["InteractionCompleted", "HandoffRequested"]);
  });

  it("um observador com erro não derruba os outros", async () => {
    const errors: unknown[] = [];
    const bus = new InMemoryEventBus((err) => errors.push(err));
    const got: string[] = [];
    bus.subscribe(() => {
      throw new Error("boom");
    });
    bus.subscribe((e) => got.push(e.type));

    await bus.publish(completed("s1", "RehRoutingStrategy", 0.9));

    expect(got).toEqual(["InteractionCompleted"]);
    expect(errors).toHaveLength(1);
  });
});

describe("observadores", () => {
  it("MetricsObserver agrega interações, handlers, confiança, handoffs e fallbacks", () => {
    const m = new MetricsObserver(at);
    m.onEvent(completed("s1", "RehRoutingStrategy", 0.8, 10));
    m.onEvent(completed("s2", "GenerativeAIStrategy", 0.6, 30));
    m.onEvent(handoff("s2"));
    m.onEvent({ type: "LlmFallbackUsed", occurredAt: at, sessionId: "s1", handlerUsed: "RehRoutingStrategy" });

    expect(m.snapshot()).toEqual({
      interacoes: 2,
      porHandler: { RehRoutingStrategy: 1, GenerativeAIStrategy: 1 },
      confiancaMedia: 0.7,
      latenciaMediaMs: 20,
      handoffs: 1,
      fallbacksLlm: 1,
      sessoesAtivas: 2,
      desde: at,
    });
  });

  it("MetricsObserver começa zerado", () => {
    const snap = new MetricsObserver(at).snapshot();
    expect(snap.interacoes).toBe(0);
    expect(snap.confiancaMedia).toBe(0);
    expect(snap.latenciaMediaMs).toBe(0);
  });

  it("AuditLogObserver grava uma linha JSON por evento com trace_id e session_id", () => {
    const lines: string[] = [];
    const audit = new AuditLogObserver((l) => lines.push(l));
    audit.onEvent(completed("s1", "RehRoutingStrategy", 0.9, 12));
    audit.onEvent(handoff("s1"));

    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0]!)).toEqual({
      ts: at,
      evento: "InteractionCompleted",
      session_id: "s1",
      trace_id: "t-1",
      handler: "RehRoutingStrategy",
      confianca: 0.9,
      latencia_ms: 12,
    });
    expect(toAuditRecord(handoff("s1"))).toMatchObject({ evento: "HandoffRequested", corredor: "REH-01" });
  });

  it("HandoffAlertObserver só reage a HandoffRequested e notifica", () => {
    const notified: string[] = [];
    const alerts = new HandoffAlertObserver((a) => notified.push(a.sessionId));
    alerts.onEvent(completed("s1", "RehRoutingStrategy", 0.9));
    alerts.onEvent(handoff("s2"));

    expect(notified).toEqual(["s2"]);
    expect(alerts.pendentes()).toEqual([{ sessionId: "s2", traceId: "t-2", corredor: "REH-01", em: at }]);
  });
});

describe("StructuredLogger", () => {
  it("emite JSON por linha com ts, level, msg e campos do logger filho", () => {
    const { lines, logger } = capture();
    logger.child({ trace_id: "abc" }).info("http request", { session_id: "s1", status: 200 });

    expect(JSON.parse(lines[0]!)).toEqual({
      ts: at,
      level: "info",
      msg: "http request",
      trace_id: "abc",
      session_id: "s1",
      status: 200,
    });
  });
});

describe("integração: motor + observabilidade", () => {
  it("publica InteractionCompleted com trace_id e alimenta /api/observabilidade", async () => {
    const { logger } = capture();
    const { engine, observability, bus } = buildObservableRehEngine({
      llm: new StubLlmAdapter(),
      logger,
      auditPath: null,
    });
    const audit: string[] = [];
    // Observador extra só para inspecionar o que foi publicado.
    const spy = new AuditLogObserver((l) => audit.push(l));
    bus.subscribe((e) => spy.onEvent(e));

    await engine.process("ola ?", new ConversationManager(), [], { sessionId: "s-int", traceId: "trace-int" });

    const view = observabilityView(observability.metrics, observability.handoffAlerts);
    expect(view.status).toBe("ok");
    expect(view.metricas.interacoes).toBe(1);
    expect(view.metricas.sessoesAtivas).toBe(1);
    expect(JSON.parse(audit[0]!)).toMatchObject({ session_id: "s-int", trace_id: "trace-int" });
  });

  it("pedido explícito de handoff gera alerta e conta no endpoint", async () => {
    const { lines, logger } = capture();
    const { engine, observability } = buildObservableRehEngine({ llm: new StubLlmAdapter(), logger, auditPath: null });

    const r = await engine.process("quero falar com o controle, transfere para o CTA", new ConversationManager(), [], {
      sessionId: "s-ho",
      traceId: "trace-ho",
    });

    expect(r.requires_handoff).toBe(true);
    const view = observabilityView(observability.metrics, observability.handoffAlerts);
    expect(view.metricas.handoffs).toBe(1);
    expect(view.handoffsPendentes).toBe(1);
    expect(lines.map((l) => JSON.parse(l))).toContainEqual(
      expect.objectContaining({ level: "warn", msg: "handoff solicitado", trace_id: "trace-ho", session_id: "s-ho" }),
    );
  });

  it("LLM configurado que falha gera LlmFallbackUsed", async () => {
    const { logger } = capture();
    const { engine, observability } = buildObservableRehEngine({
      llm: new FailingLlm(),
      resilientLlm: false,
      logger,
      auditPath: null,
    });

    await engine.process("qual a capital da França?", new ConversationManager(), [], {
      sessionId: "s-fb",
    });

    const snap = observability.metrics.snapshot();
    expect(snap.fallbacksLlm).toBe(1);
    expect(snap.porHandler.RehRoutingStrategy).toBe(1);
  });
});
