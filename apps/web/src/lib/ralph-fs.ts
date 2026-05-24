import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  parseDecisionsPending,
  parseStatusJson,
  parsePlanMarkdown,
  summarizeFixPlan,
  type CircuitBreakerState,
  parseCircuitBreakerState,
} from '@ralph-director/ralph-protocol';
import type { DecisionItem } from '@ralph-director/shared';

export async function readStatusJson(projectPath: string) {
  try {
    const raw = await readFile(join(projectPath, '.ralph/status.json'), 'utf8');
    return parseStatusJson(raw);
  } catch {
    return null;
  }
}

export async function readDecisionsPending(projectPath: string): Promise<DecisionItem[]> {
  try {
    const raw = await readFile(join(projectPath, '.ralph/decisions-pending.md'), 'utf8');
    return parseDecisionsPending(raw);
  } catch {
    return [];
  }
}

export async function readFixPlanSummary(projectPath: string) {
  try {
    const raw = await readFile(join(projectPath, '.ralph/fix_plan.md'), 'utf8');
    return summarizeFixPlan(raw);
  } catch {
    return null;
  }
}

export async function readPlan(projectPath: string, planRelPath: string) {
  const raw = await readFile(join(projectPath, planRelPath), 'utf8');
  return parsePlanMarkdown(raw, planRelPath);
}

export async function readCircuitState(projectPath: string): Promise<CircuitBreakerState | null> {
  try {
    const raw = await readFile(join(projectPath, '.ralph/.circuit_breaker_state'), 'utf8');
    return parseCircuitBreakerState(raw);
  } catch {
    return null;
  }
}

export async function listPlans(projectPath: string): Promise<string[]> {
  try {
    const entries = await readdir(join(projectPath, '.ralph/plans'));
    return entries
      .filter((e) => e.endsWith('.md') && e !== '_template.md')
      .map((e) => `.ralph/plans/${e}`);
  } catch {
    return [];
  }
}
