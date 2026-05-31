import { EventEmitter } from 'node:events';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as pty from 'node-pty';
import { RALPH_HEADLESS_ENV } from '@ralph-director/shared';

export interface SpawnOptions {
  projectId: string;
  sessionId: string;
  projectPath: string;
  cols?: number;
  rows?: number;
  extraArgs?: string[];
}

type Listeners = {
  data: (chunk: string) => void;
  exit: (code: number | null, signal?: string) => void;
};

/**
 * Spawns `.ralph/scripts/ralph-start.sh` (or falls back to the bundled
 * `ralph_loop.sh`) inside a pty with `RALPH_HEADLESS=1` so the bash side
 * skips its TTY-only decision-resolve prompt.
 */
export class RalphSpawner extends EventEmitter {
  private readonly procs = new Map<string, pty.IPty>();

  spawn(opts: SpawnOptions, listeners: Partial<Listeners> = {}): pty.IPty {
    const startScript = join(opts.projectPath, '.ralph/scripts/ralph-start.sh');
    const fallback = join(opts.projectPath, 'ralph_loop.sh');
    const command = existsSync(startScript) ? startScript : fallback;
    if (!existsSync(command)) {
      throw new Error(
        `Neither .ralph/scripts/ralph-start.sh nor ralph_loop.sh exist under ${opts.projectPath}`,
      );
    }

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      [RALPH_HEADLESS_ENV]: '1',
      RALPH_DIRECTOR: '1',
      RALPH_SESSION_ID: opts.sessionId,
      RALPH_PROJECT_ID: opts.projectId,
      TERM: 'xterm-256color',
    };

    const proc = pty.spawn('/bin/bash', [command, ...(opts.extraArgs ?? [])], {
      name: 'xterm-256color',
      cols: opts.cols ?? 120,
      rows: opts.rows ?? 32,
      cwd: opts.projectPath,
      env,
    });

    this.procs.set(opts.sessionId, proc);

    proc.onData((chunk: string) => {
      listeners.data?.(chunk);
      this.emit('data', { sessionId: opts.sessionId, chunk });
    });
    proc.onExit(({ exitCode, signal }) => {
      this.procs.delete(opts.sessionId);
      listeners.exit?.(exitCode, signal as unknown as string);
      this.emit('exit', { sessionId: opts.sessionId, exitCode, signal });
    });
    return proc;
  }

  write(sessionId: string, data: string): boolean {
    const proc = this.procs.get(sessionId);
    if (!proc) return false;
    proc.write(data);
    return true;
  }

  resize(sessionId: string, cols: number, rows: number): boolean {
    const proc = this.procs.get(sessionId);
    if (!proc) return false;
    proc.resize(cols, rows);
    return true;
  }

  kill(sessionId: string, signal: NodeJS.Signals = 'SIGTERM'): boolean {
    const proc = this.procs.get(sessionId);
    if (!proc) return false;
    proc.kill(signal);
    return true;
  }

  has(sessionId: string): boolean {
    return this.procs.has(sessionId);
  }

  list(): string[] {
    return Array.from(this.procs.keys());
  }

  killAll() {
    for (const proc of this.procs.values()) {
      try {
        proc.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
    this.procs.clear();
  }
}
