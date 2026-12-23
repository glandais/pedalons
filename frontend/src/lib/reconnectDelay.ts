const BACKOFF_FIRST_MS = 1_000
const BACKOFF_MAX_MS = 30_000

/** Growing, random delay before the n-th (0-based) reconnection: 1 s at first, 30 s at most. */
export function reconnectDelayMs(attempt: number, random: () => number): number {
  return Math.min(BACKOFF_MAX_MS, BACKOFF_FIRST_MS * 2 ** attempt * (1 + random()))
}
