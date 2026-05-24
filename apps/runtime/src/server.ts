import { createServer } from 'node:http';
import { resolve } from 'node:path';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@ralph-director/socket-events';
import { z } from 'zod';
import { config, isPathAllowed } from './config.js';
import { RalphSpawner } from './spawner.js';
import { DockerRalphSpawner } from './sandbox-spawner.js';
import { RalphProjectWatcher } from './watcher.js';
import { mapStatusToSession } from '@ralph-director/ralph-protocol';
import { webInternal } from './web-internal.js';

const startSessionSchema = z.object({
  projectId: z.string().min(1),
  sessionId: z.string().min(1),
  projectPath: z.string().min(1),
  cols: z.number().int().positive().optional(),
  rows: z.number().int().positive().optional(),
});

const app = express();
app.use(cors({ origin: config.webOrigin, credentials: true }));
app.use(express.json({ limit: '256kb' }));

const server = createServer(app);
const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: { origin: config.webOrigin, credentials: true },
});

const spawner =
  config.mode === 'docker'
    ? (new DockerRalphSpawner({ defaultImage: config.sandboxImage }) as unknown as RalphSpawner)
    : new RalphSpawner();
const watcher = new RalphProjectWatcher();
console.log(`[runtime] mode=${config.mode}${config.mode === 'docker' ? ` image=${config.sandboxImage}` : ''}`);

app.get('/healthz', (_req, res) => {
  res.json({ ok: true, sessions: spawner.list() });
});

app.post('/sessions', (req, res) => {
  const parse = startSessionSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ ok: false, error: parse.error.flatten() });
    return;
  }
  const body = parse.data;
  const projectPath = resolve(body.projectPath);
  if (!isPathAllowed(projectPath)) {
    res.status(403).json({ ok: false, error: `path not in allowlist: ${projectPath}` });
    return;
  }
  if (spawner.has(body.sessionId)) {
    res.status(409).json({ ok: false, error: 'session already running' });
    return;
  }
  try {
    const proc = spawner.spawn({
      projectId: body.projectId,
      sessionId: body.sessionId,
      projectPath,
      cols: body.cols,
      rows: body.rows,
    });
    watcher.watch(body.projectId, projectPath, {
      status: ({ status }) => {
        const mapped = mapStatusToSession(status?.status);
        io.to(roomFor(body.sessionId)).emit('session:status', {
          sessionId: body.sessionId,
          status: mapped,
          statusJson: status ?? undefined,
        });
        void webInternal.reportStatus({
          sessionId: body.sessionId,
          projectId: body.projectId,
          status: mapped,
          statusJson: status,
        });
      },
      decisions: ({ items }) => {
        io.to(projectRoom(body.projectId)).emit('decisions:updated', {
          projectId: body.projectId,
          items,
        });
      },
      circuit: ({ state }) => {
        if (state.state === 'open') {
          io.to(roomFor(body.sessionId)).emit('circuit:tripped', {
            sessionId: body.sessionId,
            reason: state.reason ?? 'unknown',
          });
          void webInternal.appendLog({
            sessionId: body.sessionId,
            projectId: body.projectId,
            stream: 'system',
            payload: `circuit:tripped reason=${state.reason ?? 'unknown'}`,
          });
        }
      },
    });
    projectIdBySession.set(body.sessionId, body.projectId);
    res.status(201).json({ ok: true, pid: proc.pid });
  } catch (err) {
    res.status(500).json({ ok: false, error: (err as Error).message });
  }
});

app.delete('/sessions/:sessionId', (req, res) => {
  const sessionId = req.params.sessionId;
  if (!sessionId) {
    res.status(400).json({ ok: false, error: 'sessionId required' });
    return;
  }
  const ok = spawner.kill(sessionId, 'SIGTERM');
  if (!ok) {
    res.status(404).json({ ok: false, error: 'session not found' });
    return;
  }
  res.json({ ok: true });
});

io.on('connection', (socket) => {
  socket.on('session:attach', ({ sessionId }, ack) => {
    if (!spawner.has(sessionId)) {
      ack({ ok: false, error: 'session not running' });
      return;
    }
    socket.join(roomFor(sessionId));
    ack({ ok: true });
  });
  socket.on('session:detach', ({ sessionId }) => {
    socket.leave(roomFor(sessionId));
  });
  socket.on('terminal:input', ({ sessionId, data }) => {
    spawner.write(sessionId, data);
  });
  socket.on('terminal:resize', ({ sessionId, cols, rows }) => {
    spawner.resize(sessionId, cols, rows);
  });
  socket.on('command:kill', ({ sessionId, signal }) => {
    spawner.kill(sessionId, signal ?? 'SIGTERM');
  });
});

const projectIdBySession = new Map<string, string>();

spawner.on('data', ({ sessionId, chunk }) => {
  io.to(roomFor(sessionId)).emit('session:output', { sessionId, chunk });
});
spawner.on('exit', ({ sessionId, exitCode, signal }) => {
  io.to(roomFor(sessionId)).emit('session:closed', { sessionId, exitCode });
  const projectId = projectIdBySession.get(sessionId);
  if (projectId) {
    void webInternal.reportExit({ sessionId, projectId, exitCode, signal });
    projectIdBySession.delete(sessionId);
  }
  watcher.unwatch(projectId ?? sessionId);
});

function roomFor(sessionId: string) {
  return `session:${sessionId}`;
}

function projectRoom(projectId: string) {
  return `project:${projectId}`;
}

function shutdown() {
  spawner.killAll();
  watcher.closeAll();
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(config.port, config.host, () => {
  // eslint-disable-next-line no-console
  console.log(`[runtime] listening on http://${config.host}:${config.port} (web origin: ${config.webOrigin})`);
});
