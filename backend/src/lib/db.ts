import { Pool } from "pg";
import { logger } from "./logger.js";

// Off by default (local Postgres); set DB_SSL=true for a hosted database
// that requires TLS.
const sslEnabled = process.env.DB_SSL === "true";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  host: process.env.PGHOST,
  port: process.env.PGPORT ? Number(process.env.PGPORT) : undefined,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
  // Opening a connection to a hosted database costs several network round
  // trips (TCP + TLS + auth), so keep idle connections around instead of
  // pg's default of closing them after 10s.
  idleTimeoutMillis: 5 * 60 * 1000,
  keepAlive: true,
  max: 5,
  connectionTimeoutMillis: 10_000,
});

// An idle connection dropped by the server (e.g. a pooler restart) emits an
// error on the pool; without a listener that would crash the process.
pool.on("error", (err) => {
  logger.warn({ err }, "Idle database connection closed");
});

// Opens a connection at startup so the first real request doesn't pay for it.
export async function warmPool(): Promise<void> {
  try {
    await pool.query("SELECT 1");
  } catch (err) {
    logger.error({ err }, "Database warm-up failed");
  }
}
