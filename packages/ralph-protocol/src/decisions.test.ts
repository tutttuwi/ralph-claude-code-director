import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseDecisionsPending } from './decisions.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('parseDecisionsPending', () => {
  test('returns empty array when there are no rows', () => {
    const raw = readFileSync(join(here, '__fixtures__/decisions-pending.empty.md'), 'utf8');
    expect(parseDecisionsPending(raw)).toEqual([]);
  });

  test('parses two decision rows with options', () => {
    const raw = readFileSync(join(here, '__fixtures__/decisions-pending.with-rows.md'), 'utf8');
    const items = parseDecisionsPending(raw);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      planFile: '.ralph/plans/auth-flow.md',
      decisionId: 'D1',
      status: 'pending',
    });
    expect(items[0]?.options).toHaveLength(2);
    expect(items[0]?.options[0]).toMatchObject({ key: 'A' });
    expect(items[1]?.decisionId).toBe('D2');
  });
});
