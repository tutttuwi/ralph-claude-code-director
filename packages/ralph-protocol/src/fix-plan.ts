export interface FixPlanTask {
  level: number;
  text: string;
  done: boolean;
  inProgress: boolean;
}

export interface FixPlanSummary {
  total: number;
  done: number;
  inProgress: number;
  pending: number;
  tasks: FixPlanTask[];
}

const TASK_RE = /^(\s*)-\s+\[([ x~])\]\s+(.*)$/;

/**
 * Extract a coarse task summary from `.ralph/fix_plan.md`.
 * Recognises the bash convention: `[x]` done, `[~]` in progress, `[ ]` pending.
 * Skips date-style brackets (e.g. `[2026-01-29]`) by matching the single-character flag.
 */
export function summarizeFixPlan(markdown: string): FixPlanSummary {
  const tasks: FixPlanTask[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const m = TASK_RE.exec(line);
    if (!m) continue;
    const flag = m[2] ?? ' ';
    tasks.push({
      level: Math.floor((m[1]?.length ?? 0) / 2),
      text: (m[3] ?? '').trim(),
      done: flag === 'x',
      inProgress: flag === '~',
    });
  }
  const done = tasks.filter((t) => t.done).length;
  const inProgress = tasks.filter((t) => t.inProgress).length;
  return {
    total: tasks.length,
    done,
    inProgress,
    pending: tasks.length - done - inProgress,
    tasks,
  };
}
