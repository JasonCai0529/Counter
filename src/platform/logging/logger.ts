/**
 * Logger abstraction (docs/05, 08). Production logs must not contain Counter
 * titles, notes, reward filenames or backup paths — callers pass an event code
 * plus IDs/counts only. Context values are restricted to primitives and long
 * strings are truncated as a second line of defence.
 *
 * No telemetry vendor: events stay in a small in-memory ring buffer that the
 * app can show on a diagnostics screen. Development builds also echo to the
 * console.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogContext = Record<string, string | number | boolean | null | undefined>;
export type LogEvent = {
  at: number;
  level: LogLevel;
  event: string;
  context?: LogContext;
  error?: string;
};

const BUFFER_SIZE = 200;
const buffer: LogEvent[] = [];
const devFlag = (globalThis as { __DEV__?: boolean }).__DEV__;
const isDev = devFlag ?? process.env.NODE_ENV !== 'production';

function sanitize(context?: LogContext): LogContext | undefined {
  if (!context) return undefined;
  const out: LogContext = {};
  for (const [k, v] of Object.entries(context)) {
    out[k] = typeof v === 'string' && v.length > 64 ? `${v.slice(0, 64)}…` : v;
  }
  return out;
}

function describe(error: unknown): string | undefined {
  if (error == null) return undefined;
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    return `${error.name}${typeof code === 'string' ? `(${code})` : ''}: ${error.message}`.slice(
      0,
      300,
    );
  }
  return String(error).slice(0, 300);
}

function write(level: LogLevel, event: string, context?: LogContext, error?: unknown) {
  const entry: LogEvent = {
    at: Date.now(),
    level,
    event,
    context: sanitize(context),
    error: describe(error),
  };
  buffer.push(entry);
  if (buffer.length > BUFFER_SIZE) buffer.shift();
  if (isDev && process.env.JEST_WORKER_ID == null) {
    const line = `[counter] ${event}`;
    if (level === 'error') console.error(line, entry.context ?? '', entry.error ?? '');
    else if (level === 'warn') console.warn(line, entry.context ?? '', entry.error ?? '');
    else console.log(line, entry.context ?? '');
  }
}

export const logger = {
  debug: (event: string, context?: LogContext) => write('debug', event, context),
  info: (event: string, context?: LogContext) => write('info', event, context),
  warn: (event: string, context?: LogContext, error?: unknown) =>
    write('warn', event, context, error),
  error: (event: string, context?: LogContext, error?: unknown) =>
    write('error', event, context, error),
  recent: (): readonly LogEvent[] => buffer.slice(),
};

export type Logger = typeof logger;
