import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { applyChosenToPlan, parsePlanMarkdown } from './plan.js';

const here = dirname(fileURLToPath(import.meta.url));

const samplePath = join(here, '__fixtures__/plan.auth-flow.md');

describe('parsePlanMarkdown', () => {
  test('extracts metadata and human decisions', () => {
    const raw = readFileSync(samplePath, 'utf8');
    const plan = parsePlanMarkdown(raw, '.ralph/plans/auth-flow.md');
    expect(plan.metadata.slug).toBe('auth-flow');
    expect(plan.metadata.status).toBe('ready');
    expect(plan.humanDecisions).toHaveLength(2);
    const [d1, d2] = plan.humanDecisions;
    expect(d1?.decisionId).toBe('D1');
    expect(d1?.status).toBe('pending');
    expect(d1?.options).toHaveLength(2);
    expect(d2?.decisionId).toBe('D2');
  });
});

describe('applyChosenToPlan', () => {
  test('rewrites Status and Chosen for the targeted decision only', () => {
    const raw = readFileSync(samplePath, 'utf8');
    const out = applyChosenToPlan(raw, 'D1', 'A');
    expect(out).toMatch(/### D1:[^\n]*\n- Status: decided\n- Options:/);
    expect(out).toMatch(/- Chosen: A/);
    // D2 must remain pending.
    expect(out).toMatch(/### D2:[^\n]*\n- Status: pending/);
  });
});
