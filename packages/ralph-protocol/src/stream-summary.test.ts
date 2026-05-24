import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pickFirstError, summarizeStreamLog } from './stream-summary.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('summarizeStreamLog', () => {
  test('classifies typical Claude Code stream events', () => {
    const raw = readFileSync(join(here, '__fixtures__/stream.sample.jsonl'), 'utf8');
    const events = summarizeStreamLog(raw);
    const kinds = events.map((e) => e.kind);
    expect(kinds).toContain('session');
    expect(kinds).toContain('tool_use');
    expect(kinds).toContain('error');
    const firstError = pickFirstError(events);
    expect(firstError).not.toBeNull();
    expect(firstError?.message).toMatch(/ENOENT/);
  });
});
