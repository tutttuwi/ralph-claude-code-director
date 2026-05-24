import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import chokidar, { type FSWatcher } from 'chokidar';
import {
  parseDecisionsPending,
  parseStatusJson,
  parseCircuitBreakerState,
  type CircuitBreakerState,
} from '@ralph-director/ralph-protocol';
import type { DecisionItem, RalphStatusJson } from '@ralph-director/shared';

export interface WatcherEvents {
  status: (payload: { status: RalphStatusJson | null }) => void;
  decisions: (payload: { items: DecisionItem[] }) => void;
  circuit: (payload: { state: CircuitBreakerState }) => void;
}

interface ProjectWatchHandle {
  watcher: FSWatcher;
  emit: <K extends keyof WatcherEvents>(event: K, payload: Parameters<WatcherEvents[K]>[0]) => void;
}

/**
 * Watches the small set of `.ralph/*` files that drive the dashboard:
 * - `.ralph/status.json`            -> session:status
 * - `.ralph/decisions-pending.md`   -> decisions:updated
 * - `.ralph/.circuit_breaker_state` -> circuit:tripped
 */
export class RalphProjectWatcher {
  private readonly handles = new Map<string, ProjectWatchHandle>();

  watch(
    projectId: string,
    projectPath: string,
    listeners: Partial<WatcherEvents>,
  ): () => void {
    this.unwatch(projectId);

    const statusPath = join(projectPath, '.ralph/status.json');
    const decisionsPath = join(projectPath, '.ralph/decisions-pending.md');
    const circuitPath = join(projectPath, '.ralph/.circuit_breaker_state');

    const watcher = chokidar.watch([statusPath, decisionsPath, circuitPath], {
      ignoreInitial: false,
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 50 },
      persistent: true,
    });

    const emit: ProjectWatchHandle['emit'] = (event, payload) => {
      const fn = listeners[event] as ((p: unknown) => void) | undefined;
      fn?.(payload);
    };

    const handleStatus = async () => {
      try {
        const raw = await readFile(statusPath, 'utf8');
        emit('status', { status: parseStatusJson(raw) });
      } catch {
        emit('status', { status: null });
      }
    };
    const handleDecisions = async () => {
      try {
        const raw = await readFile(decisionsPath, 'utf8');
        emit('decisions', { items: parseDecisionsPending(raw) });
      } catch {
        emit('decisions', { items: [] });
      }
    };
    const handleCircuit = async () => {
      try {
        const raw = await readFile(circuitPath, 'utf8');
        emit('circuit', { state: parseCircuitBreakerState(raw) });
      } catch {
        // ignore - file may not exist yet
      }
    };

    watcher.on('add', (path) => routeChange(path)).on('change', (path) => routeChange(path));

    function routeChange(path: string) {
      if (path === statusPath) void handleStatus();
      else if (path === decisionsPath) void handleDecisions();
      else if (path === circuitPath) void handleCircuit();
    }

    this.handles.set(projectId, { watcher, emit });
    return () => this.unwatch(projectId);
  }

  unwatch(projectId: string) {
    const handle = this.handles.get(projectId);
    if (!handle) return;
    void handle.watcher.close();
    this.handles.delete(projectId);
  }

  closeAll() {
    for (const projectId of this.handles.keys()) this.unwatch(projectId);
  }
}
