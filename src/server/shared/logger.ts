export type LogLevel = "info" | "warn" | "error";

export type LogContext = Record<string, unknown>;

export interface Logger {
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
}

const REDACTED_VALUE = "[REDACTED]";
const CIRCULAR_VALUE = "[Circular]";
const SENSITIVE_KEY_PATTERN =
  /token|secret|password|authorization|cookie|encrypted|apikey|api_key|privatekey/i;

function redactValue(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value !== "object") {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (seen.has(value)) {
    return CIRCULAR_VALUE;
  }

  seen.add(value);

  if (value instanceof Error) {
    const errorObj: Record<string, unknown> = {
      name: value.name,
      message: value.message,
      ...(value.stack ? { stack: value.stack } : {}),
    };
    for (const [k, v] of Object.entries(value)) {
      errorObj[k] = SENSITIVE_KEY_PATTERN.test(k) ? REDACTED_VALUE : redactValue(v, seen);
    }
    return errorObj;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, seen));
  }

  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED_VALUE : redactValue(val, seen);
  }
  return result;
}

export function redactContext(context?: LogContext): LogContext {
  if (!context) {
    return {};
  }
  return redactValue(context, new WeakSet<object>()) as LogContext;
}

function writeLog(
  level: LogLevel,
  message: string,
  context?: LogContext,
  requestId?: string
): void {
  const redacted = redactContext(context);
  const resolvedRequestId =
    requestId ?? (typeof redacted.requestId === "string" ? redacted.requestId : undefined);

  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(resolvedRequestId !== undefined ? { requestId: resolvedRequestId } : {}),
    ...redacted,
  };

  if (resolvedRequestId !== undefined) {
    entry.requestId = resolvedRequestId;
  }

  const line = JSON.stringify(entry);

  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger: Logger = {
  info(message: string, context?: LogContext) {
    writeLog("info", message, context);
  },
  warn(message: string, context?: LogContext) {
    writeLog("warn", message, context);
  },
  error(message: string, context?: LogContext) {
    writeLog("error", message, context);
  },
};

export function createRequestLogger(requestId: string): Logger {
  return {
    info(message: string, context?: LogContext) {
      writeLog("info", message, context, requestId);
    },
    warn(message: string, context?: LogContext) {
      writeLog("warn", message, context, requestId);
    },
    error(message: string, context?: LogContext) {
      writeLog("error", message, context, requestId);
    },
  };
}
