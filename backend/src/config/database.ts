import { Pool } from 'pg';
import { env } from './env';
import { pgConnectionConfig } from './pgConnection';
import { logger } from '../shared/logger/logger';

// Supabase pooler connections (port 6543 = transaction-mode) and remote
// Postgres connections need more time than the default 2 s budget.
export const db = new Pool({
  ...pgConnectionConfig(env.DATABASE_URL),
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 10_000, // Reduce from 30s to 10s to match Supabase pooler
  connectionTimeoutMillis: 10_000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10_000,
});

db.on('connect', () => {
  if (env.NODE_ENV === 'development') {
    logger.debug('Database pool connected');
  }
});

db.on('error', (err) => {
  logger.error('Unexpected database pool error', {
    error: err.message,
    stack: err.stack,
  });
});

