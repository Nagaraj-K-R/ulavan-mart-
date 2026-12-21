import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Safely parses and normalizes the DATABASE_URL, URL-encoding any special characters
 * (like @ or #) in the password so that the URI parser doesn't break.
 */
const getNormalizedDatabaseUrl = (rawUrl) => {
  if (!rawUrl) return '';

  // Remove surrounding quotes if present
  let cleanUrl = rawUrl.trim().replace(/^["']|["']$/g, '');

  try {
    // Matches: postgresql://<user>:<password>@<hostAndPortAndDb><query>
    const match = cleanUrl.match(/^postgresql:\/\/([^:]+):(.*)@([^@]+:\d+\/[^?]+)(\?.*)?$/);
    if (match) {
      const user = match[1];
      const rawPassword = match[2];
      const hostAndDb = match[3];
      const query = match[4] || '';

      if (rawPassword.includes('@') || rawPassword.includes('#')) {
        const encodedPassword = encodeURIComponent(rawPassword);
        cleanUrl = `postgresql://${user}:${encodedPassword}@${hostAndDb}${query}`;
      }
    }
  } catch (err) {
    // If regex parsing fails, fallback to original string
  }

  return cleanUrl;
};

const connectionString = getNormalizedDatabaseUrl(process.env.DATABASE_URL);

if (!connectionString) {
  console.warn('[WARN] [DRIZZLE] DATABASE_URL is missing in .env');
}

/**
 * 1. PostgreSQL client connection
 * `prepare: false` is required for Supabase transaction pooler (port 6543)
 */
export const queryClient = postgres(connectionString, {
  prepare: false,
  fetch_types: false,
  ssl: 'require',
  max: process.env.VERCEL ? 1 : 10,
  idle_timeout: 30,
  connect_timeout: 25,
  max_lifetime: 60 * 5,
});

const TRANSIENT_PG_CODES = new Set(['08001', '08006', '57P01', '57P02', '57P03']);
const isTransientPgError = (err) => {
  if (!err) return false;
  const code = String(err.code || err.cause?.code || '');
  if (TRANSIENT_PG_CODES.has(code) || ['ECONNRESET', 'ETIMEDOUT', 'EPIPE', 'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', 'CONNECTION_ENDED', 'CONNECTION_DESTROYED'].includes(code)) {
    return true;
  }
  const msg = String(err.message || err.cause?.message || '').toLowerCase();
  return (
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('connect_timeout') ||
    msg.includes('connection_ended') ||
    msg.includes('connection_closed') ||
    msg.includes('terminated unexpectedly') ||
    msg.includes('socket') ||
    msg.includes('connection terminated')
  );
};

const origUnsafe = queryClient.unsafe.bind(queryClient);
queryClient.unsafe = (query, params, queryOptions) => {
  const execWithRetry = async (useValues) => {
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const pending = origUnsafe(query, params, queryOptions);
        return useValues ? await pending.values() : await pending;
      } catch (err) {
        lastErr = err;
        if (!isTransientPgError(err) || attempt >= 3) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, attempt * 200));
      }
    }
    throw lastErr;
  };

  let cachedPromise = null;
  const getPromise = () => {
    if (!cachedPromise) cachedPromise = execWithRetry(false);
    return cachedPromise;
  };

  return {
    values: () => execWithRetry(true),
    then: (onFulfilled, onRejected) => getPromise().then(onFulfilled, onRejected),
    catch: (onRejected) => getPromise().catch(onRejected),
    finally: (onFinally) => getPromise().finally(onFinally),
  };
};

/**
 * 2. Drizzle ORM instance
 * Import and use `db` anywhere in your project to query tables
 */
export const db = drizzle(queryClient);

/**
 * Helper function to test PostgreSQL connectivity
 */
export const testDrizzleConnection = async () => {
  try {
    if (!connectionString) {
      return { ok: false, message: 'DATABASE_URL not configured' };
    }
    // Execute a fast ping query
    await queryClient`SELECT 1`;
    return { ok: true, message: 'Drizzle connected to PostgreSQL successfully' };
  } catch (err) {
    return { ok: false, message: err.message };
  }
};
