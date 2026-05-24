import { config } from './config.js';
import type { RalphStatusJson, SessionStatus } from '@ralph-director/shared';

interface StatusReport {
  sessionId: string;
  projectId: string;
  status: SessionStatus;
  statusJson: RalphStatusJson | null;
}

interface ExitReport {
  sessionId: string;
  projectId: string;
  exitCode: number | null;
  signal?: string;
}

interface LogReport {
  sessionId: string;
  projectId: string;
  stream: 'stdout' | 'stderr' | 'system' | 'ralph';
  payload: string;
}

async function postJson(path: string, body: unknown) {
  const url = `${config.webInternalUrl}${path}`;
  try {
    await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-runtime-token': config.internalToken,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn(`[runtime] internal POST ${path} failed:`, (err as Error).message);
  }
}

export const webInternal = {
  reportStatus(payload: StatusReport) {
    return postJson('/api/internal/sessions/status', payload);
  },
  reportExit(payload: ExitReport) {
    return postJson('/api/internal/sessions/exit', payload);
  },
  appendLog(payload: LogReport) {
    return postJson('/api/internal/sessions/log', payload);
  },
};
