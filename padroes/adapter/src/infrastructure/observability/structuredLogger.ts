export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogFields = Record<string, unknown> & {
  trace_id?: string;
  session_id?: string;
};

/** Destino de uma linha de log já serializada (stdout, arquivo, coletor). */
export type LogSink = (line: string) => void;

/**
 * Logger estruturado: uma linha JSON por registro, sempre com `ts`, `level` e `msg`.
 * `trace_id` e `session_id` permitem seguir uma requisição de ponta a ponta.
 */
export class StructuredLogger {
  constructor(
    private readonly sink: LogSink = (line) => process.stdout.write(line + "\n"),
    private readonly base: LogFields = {},
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Logger filho que acrescenta campos fixos (ex.: o trace_id da requisição). */
  child(fields: LogFields): StructuredLogger {
    return new StructuredLogger(this.sink, { ...this.base, ...fields }, this.now);
  }

  log(level: LogLevel, msg: string, fields: LogFields = {}): void {
    const record = { ts: this.now().toISOString(), level, msg, ...this.base, ...fields };
    this.sink(JSON.stringify(record));
  }

  debug(msg: string, fields?: LogFields): void {
    this.log("debug", msg, fields);
  }

  info(msg: string, fields?: LogFields): void {
    this.log("info", msg, fields);
  }

  warn(msg: string, fields?: LogFields): void {
    this.log("warn", msg, fields);
  }

  error(msg: string, fields?: LogFields): void {
    this.log("error", msg, fields);
  }
}

/** Logger que descarta tudo (útil em testes). */
export const silentLogger = new StructuredLogger(() => {});
