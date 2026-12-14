/**
 * Vitest global setup — runs before every test file worker.
 * Sets DATABASE_URL so env.ts picks up the correct connection string
 * before the module is first imported by a test.
 */

// Allow override via actual environment; fall back to test DB with generic credentials
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  'postgresql://testuser:testpass@127.0.0.1:5432/comm_readiness_test';

// Ensure JWT_SECRET meets the 32-char minimum required by env.ts
process.env.JWT_SECRET =
  process.env.JWT_SECRET ?? 'dev-secret-change-in-production-min-32-chars';
