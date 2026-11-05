// Per-email brute-force protection for password login, kept in memory (the
// backend runs as a single instance). Keyed by email rather than IP: the app
// sits behind two proxies (Vercel, then Render), so the client IP isn't
// reliable, and per-account limits are what stop password guessing.
const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED = 10_000;

const failures = new Map<string, { count: number; resetAt: number }>();

function keyFor(email: string) {
  return email.trim().toLowerCase();
}

function prune(now: number) {
  for (const [key, entry] of failures) {
    if (entry.resetAt <= now) failures.delete(key);
  }
}

export function isLoginBlocked(email: string, now = Date.now()): boolean {
  const entry = failures.get(keyFor(email));
  if (!entry) return false;
  if (entry.resetAt <= now) {
    failures.delete(keyFor(email));
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

export function recordLoginFailure(email: string, now = Date.now()): void {
  if (failures.size >= MAX_TRACKED) prune(now);
  const key = keyFor(email);
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) {
    failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(email: string): void {
  failures.delete(keyFor(email));
}
