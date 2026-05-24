import { ralphStatusJsonSchema, type RalphStatusJson, type SessionStatus } from '@ralph-director/shared';

export function parseStatusJson(raw: string): RalphStatusJson | null {
  try {
    const parsed = JSON.parse(raw);
    return ralphStatusJsonSchema.parse(parsed);
  } catch {
    return null;
  }
}

const STATUS_MAP: Record<string, SessionStatus> = {
  idle: 'idle',
  starting: 'starting',
  running: 'running',
  active: 'running',
  in_progress: 'running',
  paused: 'paused',
  api_limit: 'paused',
  rate_limit: 'paused',
  blocked: 'blocked',
  waiting: 'blocked',
  complete: 'completed',
  completed: 'completed',
  done: 'completed',
  error: 'error',
  failed: 'error',
  stopped: 'stopped',
  killed: 'stopped',
};

export function mapStatusToSession(status: string | undefined | null): SessionStatus {
  if (!status) return 'idle';
  const key = status.trim().toLowerCase();
  return STATUS_MAP[key] ?? 'running';
}

export function summarizeStatus(status: RalphStatusJson | null): {
  sessionStatus: SessionStatus;
  shortLabel: string;
} {
  if (!status) return { sessionStatus: 'idle', shortLabel: 'idle' };
  return {
    sessionStatus: mapStatusToSession(status.status),
    shortLabel: status.last_action || status.status,
  };
}
