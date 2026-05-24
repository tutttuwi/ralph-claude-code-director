import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mapStatusToSession, parseStatusJson, summarizeStatus } from './status.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('parseStatusJson', () => {
  test('parses a real flutter-template status.json fixture', () => {
    const raw = readFileSync(join(here, '__fixtures__/status.ok.json'), 'utf8');
    const parsed = parseStatusJson(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.loop_count).toBe(5);
    expect(parsed?.status).toBe('paused');
    expect(summarizeStatus(parsed).sessionStatus).toBe('paused');
  });

  test('returns null for malformed JSON', () => {
    expect(parseStatusJson('not json')).toBeNull();
  });
});

describe('mapStatusToSession', () => {
  test.each([
    ['running', 'running'],
    ['paused', 'paused'],
    ['api_limit', 'paused'],
    ['blocked', 'blocked'],
    ['complete', 'completed'],
    ['error', 'error'],
    [undefined, 'idle'],
    ['unknown_value', 'running'],
  ] as const)('maps %p -> %p', (input, expected) => {
    expect(mapStatusToSession(input as string | undefined)).toBe(expected);
  });
});
