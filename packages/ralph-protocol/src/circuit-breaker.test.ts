import { parseCircuitBreakerState } from './circuit-breaker.js';

describe('parseCircuitBreakerState', () => {
  test('parses a tripped state with reason', () => {
    const raw = ['STATE=open', 'REASON=same_error_5x', 'TRIPPED_AT=2026-05-24T16:00:00Z'].join('\n');
    const parsed = parseCircuitBreakerState(raw);
    expect(parsed.state).toBe('open');
    expect(parsed.reason).toBe('same_error_5x');
    expect(parsed.trippedAt).toBe('2026-05-24T16:00:00Z');
  });

  test('defaults to closed when STATE is missing', () => {
    expect(parseCircuitBreakerState('').state).toBe('closed');
  });
});
