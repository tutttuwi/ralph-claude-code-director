import { spawn } from 'node:child_process';

export interface ScriptResult {
  ok: boolean;
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

/**
 * Run a bash script under the given cwd with `RALPH_HEADLESS=1` so the
 * script avoids interactive prompts. Captures stdout/stderr.
 */
export function runBashScript(
  cwd: string,
  scriptPath: string,
  args: string[] = [],
  timeoutMs = 30_000,
): Promise<ScriptResult> {
  return new Promise((resolvePromise) => {
    const proc = spawn('bash', [scriptPath, ...args], {
      cwd,
      env: { ...process.env, RALPH_HEADLESS: '1', RALPH_DIRECTOR: '1' },
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      proc.kill('SIGKILL');
      resolvePromise({ ok: false, exitCode: null, stdout, stderr: stderr + '\n[timeout]' });
    }, timeoutMs);

    proc.stdout.on('data', (b) => (stdout += b.toString()));
    proc.stderr.on('data', (b) => (stderr += b.toString()));
    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise({ ok: code === 0, exitCode: code, stdout, stderr });
    });
    proc.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise({ ok: false, exitCode: null, stdout, stderr: stderr + String(err) });
    });
  });
}
