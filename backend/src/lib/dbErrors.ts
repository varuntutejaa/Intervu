// Classifies errors thrown by pg so the error handler can answer with an
// accurate status instead of a blanket 500.

const UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "53300", // too_many_connections
  "57P01", // admin_shutdown
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
]);

// Values that passed our own validation but that Postgres can't store in the
// column's type, e.g. an id past the integer range or an impossible date.
const INVALID_VALUE_CODES = new Set([
  "22003", // numeric_value_out_of_range
  "22007", // invalid_datetime_format
  "22008", // datetime_field_overflow
  "22P02", // invalid_text_representation
]);

function codeOf(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : "";
}

export function isDatabaseUnavailable(err: unknown): boolean {
  const code = codeOf(err);
  if (UNAVAILABLE_CODES.has(code) || code.startsWith("08")) return true;
  if (!(err instanceof Error)) return false;
  // Supabase's pooler reports a paused project as a generic XX000, and
  // pg-pool's connect timeout carries no code at all.
  if (code === "XX000" && /tenant\/user .* not found/i.test(err.message)) return true;
  return /timeout exceeded when trying to connect|connection terminated/i.test(err.message);
}

export function isInvalidValue(err: unknown): boolean {
  return INVALID_VALUE_CODES.has(codeOf(err));
}
