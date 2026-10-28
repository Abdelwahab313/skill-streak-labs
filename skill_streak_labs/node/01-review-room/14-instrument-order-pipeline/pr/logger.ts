// This file is the existing internal/logger package (unchanged by the PR),
// inlined for context. It behaves like pino: one JSON object per line, level
// filtering, and fields merged into the record.

export type Level = 'debug' | 'info' | 'warn' | 'error';
const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface Sink {
  write(line: string): void;
}

export type Fields = Record<string, unknown>;

export interface Logger {
  debug(msg: string, fields?: Fields): void;
  info(msg: string, fields?: Fields): void;
  warn(msg: string, fields?: Fields): void;
  error(msg: string, fields?: Fields): void;
  child(bindings: Fields): Logger;
}

export function createLogger(opts: { level: Level; sink?: Sink; bindings?: Fields }): Logger {
  const sink = opts.sink ?? { write: (l: string) => process.stdout.write(l) };
  const base = opts.bindings ?? {};
  const emit = (level: Level, msg: string, fields?: Fields) => {
    if (order[level] < order[opts.level]) return;
    sink.write(`${JSON.stringify({ level, time: Date.now(), ...base, ...fields, msg })}\n`);
  };
  return {
    debug: (m, f) => emit('debug', m, f),
    info: (m, f) => emit('info', m, f),
    warn: (m, f) => emit('warn', m, f),
    error: (m, f) => emit('error', m, f),
    child: (b) => createLogger({ ...opts, sink, bindings: { ...base, ...b } }),
  };
}
