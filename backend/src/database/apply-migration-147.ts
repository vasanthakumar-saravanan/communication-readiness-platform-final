/**
 * Apply migration 147_phase1_blueprint_compliance.sql
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';

async function applyMigration() {
  const client = new Client(pgConnectionConfig(process.env.DATABASE_URL ?? ''));

  try {
    await client.connect();
    console.log('[apply-147] Connected to database');

    // Check if migration already applied
    const { rows: existing } = await client.query(
      `SELECT 1 FROM system.migrations WHERE migration_file = '147_phase1_blueprint_compliance.sql'`
    );

    if (existing.length > 0) {
      console.log('[apply-147] Migration 147 already applied, skipping');
      return;
    }

    // Read migration file
    const migrationPath = path.resolve(__dirname, 'migrations', '147_phase1_blueprint_compliance.sql');
    const migrationSql = fs.readFileSync(migrationPath, 'utf-8');

    console.log('[apply-147] Applying migration 147_phase1_blueprint_compliance.sql');

    await client.query('BEGIN');

    // Execute migration
    await client.query(migrationSql);

    // Record migration
    await client.query(
      `INSERT INTO system.migrations (migration_file, applied_at)
       VALUES ('147_phase1_blueprint_compliance.sql', now())`
    );

    await client.query('COMMIT');

    console.log('[apply-147] ✅ Migration 147 applied successfully');

    // Verify new columns
    const { rows: columns } = await client.query(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'identity' AND table_name = 'users'
        AND column_name IN ('must_change_password', 'password_changed_at')
      ORDER BY column_name
    `);

    console.log('[apply-147] New identity.users columns:', columns);

    const { rows: studentCols } = await client.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_schema = 'org' AND table_name = 'students'
        AND column_name IN ('dsa_level', 'pep_domain', 'training_venue', 'lunch_timing', 'training_dates', 'batch_name', 'slot_number')
      ORDER BY column_name
    `);

    console.log('[apply-147] New org.students columns:', studentCols);

  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[apply-147] ❌ Migration failed:', err);
    throw err;
  } finally {
    await client.end();
  }
}

applyMigration().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
