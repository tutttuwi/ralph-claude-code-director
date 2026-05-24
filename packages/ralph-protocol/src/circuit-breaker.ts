export interface CircuitBreakerState {
  state: 'closed' | 'open' | 'half_open';
  reason?: string;
  trippedAt?: string;
  lastError?: string;
  raw: string;
}

/**
 * Parse the bash-emitted `.ralph/.circuit_breaker_state` file (key=value lines).
 */
export function parseCircuitBreakerState(raw: string): CircuitBreakerState {
  const map = new Map<string, string>();
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (key) map.set(key, value);
  }
  const stateRaw = (map.get('STATE') ?? 'closed').toLowerCase();
  const state: CircuitBreakerState['state'] =
    stateRaw === 'open' || stateRaw === 'tripped'
      ? 'open'
      : stateRaw === 'half_open' || stateRaw === 'half-open'
        ? 'half_open'
        : 'closed';
  return {
    state,
    reason: map.get('REASON'),
    trippedAt: map.get('TRIPPED_AT'),
    lastError: map.get('LAST_ERROR'),
    raw,
  };
}
