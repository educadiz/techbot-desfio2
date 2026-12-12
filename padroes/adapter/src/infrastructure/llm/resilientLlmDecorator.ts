import type { RehResponse } from "../../domain/schema.js";
import type { LlmGenerationPort } from "../../application/ports/output/llmGatewayPort.js";

export interface ResilientLlmOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  failureThreshold?: number;
  resetAfterMs?: number;
}

/**
 * Decorator (GoF) sobre LLMGatewayPort: timeout, retry com backoff e circuit breaker.
 */
export class ResilientLlmDecorator implements LlmGenerationPort {
  private failures = 0;
  private circuitOpenUntil = 0;

  constructor(
    private readonly inner: LlmGenerationPort,
    private readonly opts: ResilientLlmOptions = {},
  ) {}

  private get timeoutMs(): number {
    return this.opts.timeoutMs ?? 8_000;
  }

  private get maxAttempts(): number {
    return this.opts.maxAttempts ?? 3;
  }

  private get baseDelayMs(): number {
    return this.opts.baseDelayMs ?? 200;
  }

  private get failureThreshold(): number {
    return this.opts.failureThreshold ?? 5;
  }

  private get resetAfterMs(): number {
    return this.opts.resetAfterMs ?? 30_000;
  }

  isConfigured(): boolean {
    return this.inner.isConfigured();
  }

  providerLabel(): string {
    const base = this.inner.providerLabel();
    if (Date.now() < this.circuitOpenUntil) return `${base} (circuit open — degraded)`;
    return `${base} (resilient)`;
  }

  async generate(params: Parameters<LlmGenerationPort["generate"]>[0]): Promise<RehResponse | null> {
    if (Date.now() < this.circuitOpenUntil) {
      return null;
    }

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        const out = await this.withTimeout(this.inner.generate(params), this.timeoutMs);
        if (out) {
          this.failures = 0;
          return out;
        }
      } catch {
        this.registerFailure();
        if (attempt < this.maxAttempts) {
          const jitter = Math.random() * 50;
          const delay = this.baseDelayMs * 2 ** (attempt - 1) + jitter;
          await sleep(delay);
        }
      }
    }

    this.registerFailure();
    return null;
  }

  private registerFailure(): void {
    this.failures += 1;
    if (this.failures >= this.failureThreshold) {
      this.circuitOpenUntil = Date.now() + this.resetAfterMs;
      this.failures = 0;
    }
  }

  private withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("LLM timeout")), ms);
      promise
        .then((v) => {
          clearTimeout(timer);
          resolve(v);
        })
        .catch((e) => {
          clearTimeout(timer);
          reject(e);
        });
    });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}