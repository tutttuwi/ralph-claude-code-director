import type { DecisionItem, RalphStatusJson, SessionStatus } from '@ralph-director/shared';

export interface ServerToClientEvents {
  'session:output': (payload: { sessionId: string; chunk: string }) => void;
  'session:status': (payload: {
    sessionId: string;
    status: SessionStatus;
    statusJson?: RalphStatusJson;
  }) => void;
  'iteration:started': (payload: {
    sessionId: string;
    iteration: number;
    startedAt: string;
  }) => void;
  'iteration:finished': (payload: {
    sessionId: string;
    iteration: number;
    finishedAt: string;
    tokensUsed?: number;
    isError?: boolean;
  }) => void;
  'decisions:updated': (payload: { projectId: string; items: DecisionItem[] }) => void;
  'circuit:tripped': (payload: { sessionId: string; reason: string }) => void;
  'error:detected': (payload: {
    sessionId: string;
    iteration?: number;
    message: string;
    raw?: string;
  }) => void;
  'session:closed': (payload: { sessionId: string; exitCode: number | null }) => void;
}

export interface ClientToServerEvents {
  'session:attach': (
    payload: { sessionId: string },
    ack: (response: { ok: boolean; error?: string }) => void,
  ) => void;
  'session:detach': (payload: { sessionId: string }) => void;
  'terminal:input': (payload: { sessionId: string; data: string }) => void;
  'terminal:resize': (payload: { sessionId: string; cols: number; rows: number }) => void;
  'command:kill': (payload: { sessionId: string; signal?: NodeJS.Signals }) => void;
}

export type SocketEventName = keyof ServerToClientEvents | keyof ClientToServerEvents;
