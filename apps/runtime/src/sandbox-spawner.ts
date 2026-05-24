import { EventEmitter } from 'node:events';
import * as pty from 'node-pty';
import { RALPH_HEADLESS_ENV } from '@ralph-director/shared';

/**
 * Phase 3: Docker-based isolation. Mounts the project read-write into the
 * sandbox image so node-pty can still capture stdout/stderr while the loop
 * runs in a constrained user namespace.
 *
 * The image is expected to be `ralph-director/sandbox` (built from
 * `apps/runtime/Dockerfile.sandbox`). This class is parallel to
 * `RalphSpawner` and intentionally has the same surface API so the server
 * can switch on `runtime.kind` without touching the rest of the code.
 */
export class DockerRalphSpawner extends EventEmitter {
  private readonly procs = new Map<string, pty.IPty>();
  private readonly defaultImage: string;

  constructor(opts: { defaultImage?: string } = {}) {
    super();
    this.defaultImage = opts.defaultImage ?? 'ralph-director/sandbox';
  }

  spawn(opts: {
    projectId: string;
    sessionId: string;
    projectPath: string;
    image?: string;
    cols?: number;
    rows?: number;
  }): pty.IPty {
    const image = opts.image ?? this.defaultImage;
    const args = [
      'run',
      '--rm',
      '-i',
      '--name',
      `ralph-${opts.sessionId.slice(0, 12)}`,
      '-v',
      `${opts.projectPath}:/workspace`,
      '-w',
      '/workspace',
      '-e',
      `${RALPH_HEADLESS_ENV}=1`,
      '-e',
      `RALPH_DIRECTOR=1`,
      '-e',
      `RALPH_SESSION_ID=${opts.sessionId}`,
      image,
    ];
    const proc = pty.spawn('docker', args, {
      name: 'xterm-256color',
      cols: opts.cols ?? 120,
      rows: opts.rows ?? 32,
      env: process.env,
    });
    this.procs.set(opts.sessionId, proc);
    proc.onData((chunk) => this.emit('data', { sessionId: opts.sessionId, chunk }));
    proc.onExit(({ exitCode, signal }) => {
      this.procs.delete(opts.sessionId);
      this.emit('exit', { sessionId: opts.sessionId, exitCode, signal });
    });
    return proc;
  }

  has(sessionId: string) {
    return this.procs.has(sessionId);
  }

  write(sessionId: string, data: string) {
    this.procs.get(sessionId)?.write(data);
  }

  resize(sessionId: string, cols: number, rows: number) {
    this.procs.get(sessionId)?.resize(cols, rows);
  }

  kill(sessionId: string, signal: NodeJS.Signals = 'SIGTERM') {
    const proc = this.procs.get(sessionId);
    if (!proc) return false;
    proc.kill(signal);
    return true;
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
