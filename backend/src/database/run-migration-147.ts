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
    console.log('[migration-147] Connected to database');

    // Read migration file
    const migrationPath = path.resolve(__dirname, 'migrations', '147_phase1_blueprint_compliance.sql');
    const migrationSql = fs.readFileSync(migrationPath, 'utf-8');

    console.log('[migration-147] Applying migration 147_phase1_blueprint_compliance.sql');

    // Execute migration (use separate BEGIN/COMMIT for safety)
    await client.query(migrationSql);

    console.log('[migration-147] ✅ Migration applied successfully');

    // Verify new columns
    console.log('[migration-147] Verifying new columns...');

    const { rows: userCols } = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'identity' AND table_name = 'users'
        AND column_name IN ('must_change_password', 'password_changed_at')
      ORDER BY column_name
    `);

    console.log('[migration-147] identity.users new columns:', userCols.map(r => r.column_name).join(', '));

    const { rows: studentCols } = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'org' AND table_name = 'students'
        AND column_name IN ('dsa_level', 'pep_domain', 'training_venue', 'lunch_timing', 'training_dates', 'batch_name', 'slot_number')
      ORDER BY column_name
    `);

    console.log('[migration-147] org.students new columns:', studentCols.map(r => r.column_name).join(', '));

    const { rows: trainerCols } = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'org' AND table_name = 'trainer_subdivision_assignments'
        AND column_name IN ('max_students_limit', 'current_students_count')
      ORDER BY column_name
    `);

    console.log('[migration-147] org.trainer_subdivision_assignments new columns:', trainerCols.map(r => r.column_name).join(', '));

  } catch (err: any) {
    if (err.message?.includes('already exists') || err.message?.includes('already added')) {
      console.log('[migration-147] ⚠️ Migration likely already applied (columns exist)');
      console.log('[migration-147] Error:', err.message);
    } else {
      console.error('[migration-147] ❌ Migration failed:', err.message || err);
      throw err;
    }
  } finally {
    await client.end();
  }
}

applyMigration().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
