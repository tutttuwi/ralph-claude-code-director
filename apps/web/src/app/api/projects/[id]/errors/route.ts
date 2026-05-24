import { NextResponse } from 'next/server';
import { existsSync, statSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { prisma } from '@/lib/db';
import { runBashScript } from '@/lib/run-script';
import {
  parseCircuitBreakerState,
  pickFirstError,
  summarizeStreamLog,
} from '@ralph-director/ralph-protocol';

export interface ErrorEntry {
  source: 'circuit' | 'stream' | 'diagnose';
  title: string;
  detail?: string;
  ts?: string;
}

export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const entries: ErrorEntry[] = [];

  // 1. Circuit breaker state.
  const cbPath = join(project.path, '.ralph/.circuit_breaker_state');
  if (existsSync(cbPath)) {
    try {
      const raw = await readFile(cbPath, 'utf8');
      const state = parseCircuitBreakerState(raw);
      if (state.state === 'open') {
        entries.push({
          source: 'circuit',
          title: `Circuit breaker is OPEN (${state.reason ?? 'unknown'})`,
          detail: state.lastError ?? state.raw,
          ts: state.trippedAt,
        });
      }
    } catch {
      /* ignore */
    }
  }

  // 2. Most recent stream-json error.
  try {
    const latestStream = await findLatestStream(join(project.path, '.ralph/logs'));
    if (latestStream) {
      const raw = await readFile(latestStream, 'utf8');
      const events = summarizeStreamLog(raw);
      const firstError = pickFirstError(events);
      if (firstError) {
        entries.push({
          source: 'stream',
          title: firstError.message || 'tool_result error',
          detail:
            typeof firstError.raw === 'object'
              ? JSON.stringify(firstError.raw, null, 2).slice(0, 2000)
              : undefined,
        });
      }
    }
  } catch {
    /* ignore */
  }

  // 3. ralph-diagnose-halt.sh (best-effort, short timeout).
  const diagScript = join(project.path, '.ralph/scripts/ralph-diagnose-halt.sh');
  if (existsSync(diagScript)) {
    const result = await runBashScript(project.path, diagScript, [], 10_000);
    const text = (result.stdout || result.stderr).trim();
    if (text) {
      entries.push({
        source: 'diagnose',
        title: 'ralph-diagnose-halt.sh',
        detail: text.slice(0, 4000),
      });
    }
  }

  return NextResponse.json({ entries });
}

async function findLatestStream(logsDir: string): Promise<string | null> {
  if (!existsSync(logsDir)) return null;
  const entries = await readdir(logsDir).catch(() => [] as string[]);
  const candidates = entries.filter((e) => e.endsWith('.stream.json') || e.endsWith('.jsonl'));
  if (candidates.length === 0) return null;
  let best: { path: string; mtime: number } | null = null;
  for (const name of candidates) {
    const full = join(logsDir, name);
    try {
      const st = statSync(full);
      if (!best || st.mtimeMs > best.mtime) best = { path: full, mtime: st.mtimeMs };
    } catch {
      /* ignore */
    }
  }
  return best?.path ?? null;
}
