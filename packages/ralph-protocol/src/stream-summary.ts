/**
 * Lightweight Node port of `.ralph/scripts/ralph-stream-summary-lib.sh` for surfacing
 * Claude Code stream-json events as actionable summaries.
 *
 * Bash version is kept as the source of truth for full-fidelity rendering;
 * this Node version produces structured events used by the Web UI.
 */

export type StreamEventKind =
  | 'tool_use'
  | 'tool_result'
  | 'text'
  | 'error'
  | 'rate_limit'
  | 'session'
  | 'unknown';

export interface StreamSummaryEvent {
  kind: StreamEventKind;
  message: string;
  toolName?: string;
  isError?: boolean;
  raw: unknown;
}

export function summarizeStreamLine(line: string): StreamSummaryEvent | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  let json: any;
  try {
    json = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (!json || typeof json !== 'object') return null;
  const type = json.type;

  if (type === 'system' && json.session_id) {
    return {
      kind: 'session',
      message: `session ${json.session_id}`,
      raw: json,
    };
  }

  if (json.rate_limit_event || /rate.?limit/i.test(JSON.stringify(json))) {
    return {
      kind: 'rate_limit',
      message: typeof json.message === 'string' ? json.message : 'rate limit signal',
      raw: json,
    };
  }

  if (type === 'assistant' || type === 'tool_use') {
    const toolName = json?.message?.content?.[0]?.name ?? json?.name;
    if (toolName) {
      return {
        kind: 'tool_use',
        toolName,
        message: `tool_use: ${toolName}`,
        raw: json,
      };
    }
  }

  if (type === 'tool_result' || json?.message?.content?.[0]?.type === 'tool_result') {
    const isError = Boolean(json?.is_error || json?.message?.content?.[0]?.is_error);
    const text =
      json?.message?.content?.[0]?.content ?? json?.content ?? '';
    return {
      kind: isError ? 'error' : 'tool_result',
      isError,
      message: typeof text === 'string' ? text.split(/\r?\n/)[0]?.slice(0, 240) ?? '' : 'tool_result',
      raw: json,
    };
  }

  if (type === 'result' && json.is_error) {
    return {
      kind: 'error',
      isError: true,
      message: typeof json.result === 'string' ? json.result.slice(0, 240) : 'error',
      raw: json,
    };
  }

  if (type === 'text' || typeof json.text === 'string') {
    const text = typeof json.text === 'string' ? json.text : json?.message?.content?.[0]?.text ?? '';
    return {
      kind: 'text',
      message: typeof text === 'string' ? text.slice(0, 240) : '',
      raw: json,
    };
  }

  return { kind: 'unknown', message: type ?? 'unknown', raw: json };
}

export function summarizeStreamLog(content: string): StreamSummaryEvent[] {
  return content
    .split(/\r?\n/)
    .map((line) => summarizeStreamLine(line))
    .filter((e): e is StreamSummaryEvent => e !== null);
}

export function pickFirstError(events: StreamSummaryEvent[]): StreamSummaryEvent | null {
  return events.find((e) => e.kind === 'error' || e.isError) ?? null;
}
