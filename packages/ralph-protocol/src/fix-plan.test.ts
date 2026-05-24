import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { summarizeFixPlan } from './fix-plan.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('summarizeFixPlan', () => {
  test('counts done, in-progress and pending tasks (ignoring date brackets)', () => {
    const raw = readFileSync(join(here, '__fixtures__/fix_plan.snippet.md'), 'utf8');
    const summary = summarizeFixPlan(raw);
    expect(summary.total).toBe(6);
    expect(summary.done).toBe(2);
    expect(summary.inProgress).toBe(1);
    expect(summary.pending).toBe(3);
  });
});
