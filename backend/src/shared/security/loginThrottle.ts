/**
 * In-process brute-force guard for authentication endpoints.
 * Counts attempts per (client IP, identifier); after MAX_FAILURES within the
 * window the key is locked until the window expires.
 * Single-process only — move to Redis when the backend runs more than one instance.
 */

// Configuration per throttle type
const THROTTLE_CONFIG = {
  login: { maxFailures: 10, windowMs: 15 * 60 * 1000 },      // 10 attempts, 15 min window
  register: { maxFailures: 5, windowMs: 60 * 60 * 1000 },    // 5 attempts, 1 hour window
  'forgot-password': { maxFailures: 3, windowMs: 15 * 60 * 1000 }, // 3 attempts, 15 min window
};

type ThrottleType = keyof typeof THROTTLE_CONFIG;

const failures = new Map<string, { count: number; resetAt: number }>();

const keyFor = (identifier: string, type: ThrottleType) => `${identifier}|${type}`;

/** Seconds until the lock lifts, or 0 when the attempt may proceed. */
export function lockedForSeconds(identifier: string, type: ThrottleType): number {
  const config = THROTTLE_CONFIG[type];
  const entry = failures.get(keyFor(identifier, type));
  if (!entry) return 0;
  const now = Date.now();
  if (entry.resetAt <= now) {
    failures.delete(keyFor(identifier, type));
    return 0;
  }
  return entry.count >= config.maxFailures ? Math.ceil((entry.resetAt - now) / 1000) : 0;
}

export function recordFailure(identifier: string, type: ThrottleType): void {
  const config = THROTTLE_CONFIG[type];
  const key = keyFor(identifier, type);
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) {
    failures.set(key, { count: 1, resetAt: now + config.windowMs });
  } else {
    entry.count += 1;
  }
}

export function clearFailures(identifier: string, type: ThrottleType): void {
  failures.delete(keyFor(identifier, type));
}

// Drop expired entries so the map cannot grow without bound.
// Use the longest window from all configs for cleanup interval
const maxWindowMs = Math.max(...Object.values(THROTTLE_CONFIG).map(c => c.windowMs));
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of failures) {
    if (entry.resetAt <= now) failures.delete(key);
  }
}, maxWindowMs).unref();
