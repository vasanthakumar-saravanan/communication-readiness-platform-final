/**
 * Supabase Sync Script
 *
 * Runs all migrations (001-147) and idempotent workbook imports against Supabase DATABASE_URL
 * Usage: npm run sync:supabase
 *
 * Prerequisites:
 * - Set SUPABASE_DATABASE_URL environment variable (or update DATABASE_URL temporarily)
 * - Run from an unrestricted network (Supabase blocks some networks)
 * - Have the SJIT workbook files in .sandbox/ directory
 */

import 'dotenv/config';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';
import fs from 'fs/promises';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const WORKBOOK_DIR = path.join(__dirname, '../../.sandbox');

// Use SUPABASE_DATABASE_URL if set, otherwise fall back to DATABASE_URL
const databaseUrl = process.env.SUPABASE_DATABASE_URL || process.env.DATABASE_URL || '';

if (!databaseUrl) {
  console.error('❌ Error: Neither SUPABASE_DATABASE_URL nor DATABASE_URL is set');
  console.error('   Set SUPABASE_DATABASE_URL to your Supabase connection string:');
  console.error('   export SUPABASE_DATABASE_URL="postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"');
  process.exit(1);
}

async function runMigrations(client: Client): Promise<number> {
  console.log('\n=== Running Database Migrations ===');

  // Bootstrap: system schema must exist before migration 002 runs
  await client.query(`CREATE SCHEMA IF NOT EXISTS system`);
  await client.query(`
    CREATE TABLE IF NOT EXISTS system.migrations (
      id          SERIAL PRIMARY KEY,
      filename    VARCHAR(255) UNIQUE NOT NULL,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const { rows: applied } = await client.query<{ filename: string }>(
    'SELECT filename FROM system.migrations ORDER BY id'
  );
  const appliedSet = new Set(applied.map(r => r.filename));

  const files = (await fs.readdir(MIGRATIONS_DIR))
    .filter(f => f.endsWith('.sql'))
    .sort();

  let count = 0;
  for (const file of files) {
    if (appliedSet.has(file)) {
      console.log(`[migrate] skip  ${file} (already applied)`);
      continue;
    }

    // Skip development seed files in production
    if (file.includes('_dev_seed')) {
      console.log(`[migrate] skip  ${file} (development seed)`);
      continue;
    }

    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
    console.log(`[migrate] apply ${file}`);

    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query(
        'INSERT INTO system.migrations (filename) VALUES ($1)',
        [file]
      );
      await client.query('COMMIT');
      count++;
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
    }
  }

  console.log(`[migrate] ✅ ${count} migration(s) applied`);
  return count;
}

async function importSjitWorkbooks(): Promise<void> {
  console.log('\n=== Importing SJIT Student Workbooks ===');

  // Check if workbooks exist
  const hopeWorkbook = path.join(WORKBOOK_DIR, 'III Year HOPE Elite, HOPE Non Elite Training Details (Individual Student wise).xlsx');
  const pepWorkbook = path.join(WORKBOOK_DIR, 'III Year PEP Training Details (Individual Student wise) - Slot 2.xlsx');

  const hopeExists = await fs.access(hopeWorkbook).then(() => true).catch(() => false);
  const pepExists = await fs.access(pepWorkbook).then(() => true).catch(() => false);

  if (!hopeExists || !pepExists) {
    console.log('⚠️  Workbook files not found in .sandbox/ directory');
    console.log('   Expected files:');
    console.log(`   - ${hopeWorkbook}`);
    console.log(`   - ${pepWorkbook}`);
    console.log('   Skipping workbook import...');
    return;
  }

  console.log('✅ Found workbook files');

  // Import HOPE Elite/Non-Elite students
  console.log('\n1. Importing HOPE Elite & Non-Elite students...');
  try {
    const { stdout, stderr } = await execAsync(
      `npm run import:sjit -- "${hopeWorkbook}"`,
      {
        cwd: path.join(__dirname, '../..'),
        env: { ...process.env, DATABASE_URL: databaseUrl }
      }
    );
    console.log(stdout);
    if (stderr) console.error(stderr);
  } catch (err: any) {
    console.error('❌ HOPE import failed:', err.message);
    throw err;
  }

  // Import PEP students
  console.log('\n2. Importing PEP domain students...');
  try {
    const { stdout, stderr } = await execAsync(
      `npm run import:sjit -- "${pepWorkbook}"`,
      {
        cwd: path.join(__dirname, '../..'),
        env: { ...process.env, DATABASE_URL: databaseUrl }
      }
    );
    console.log(stdout);
    if (stderr) console.error(stderr);
  } catch (err: any) {
    console.error('❌ PEP import failed:', err.message);
    throw err;
  }

  // Create admin/staff accounts
  console.log('\n3. Creating admin and staff accounts...');
  try {
    const { stdout, stderr } = await execAsync(
      'npm run create:sjit-staff',
      {
        cwd: path.join(__dirname, '../..'),
        env: { ...process.env, DATABASE_URL: databaseUrl }
      }
    );
    console.log(stdout);
    if (stderr) console.error(stderr);
  } catch (err: any) {
    console.error('❌ Staff creation failed:', err.message);
    throw err;
  }

  // Populate trainer tenures
  console.log('\n4. Populating trainer tenures...');
  try {
    const { stdout, stderr } = await execAsync(
      'npx tsx src/database/populate-trainer-tenures.ts',
      {
        cwd: path.join(__dirname, '../..'),
        env: { ...process.env, DATABASE_URL: databaseUrl }
      }
    );
    console.log(stdout);
    if (stderr) console.error(stderr);
  } catch (err: any) {
    console.error('❌ Trainer tenure population failed:', err.message);
    throw err;
  }

  console.log('✅ Workbook import and tenure setup complete');
}

async function verifySync(client: Client): Promise<void> {
  console.log('\n=== Verifying Sync ===');

  // Check migration count
  const { rows: migrationCount } = await client.query(`
    SELECT COUNT(*) as count FROM system.migrations
  `);
  console.log(`✅ Applied migrations: ${migrationCount[0].count}`);

  // Check student count
  const { rows: studentCount } = await client.query(`
    SELECT
      COUNT(*) FILTER (WHERE role = 'STUDENT') as students,
      COUNT(*) FILTER (WHERE role = 'TRAINER') as trainers,
      COUNT(*) FILTER (WHERE role = 'PROGRAM_ADMIN') as admins
    FROM identity.users
  `);
  console.log(`✅ Users: ${studentCount[0].students} students, ${studentCount[0].trainers} trainers, ${studentCount[0].admins} admins`);

  // Check student metadata
  const { rows: studentMeta } = await client.query(`
    SELECT
      COUNT(*) FILTER (WHERE batch_name LIKE '%Elite%' OR dsa_level = 'Level 5') as hope_elite,
      COUNT(*) FILTER (WHERE pep_domain IS NOT NULL) as pep_students
    FROM org.students
  `);
  console.log(`✅ Student cohorts: ${studentMeta[0].hope_elite} HOPE Elite, ${studentMeta[0].pep_students} PEP domain`);

  // Check credit accounts
  const { rows: creditCount } = await client.query(`
    SELECT COUNT(*) as count, SUM(balance) as total_credits
    FROM credit.credit_accounts
  `);
  console.log(`✅ Credit accounts: ${creditCount[0].count} accounts, ${creditCount[0].total_credits} total credits`);

  // Check trainer tenures
  const { rows: tenureCount } = await client.query(`
    SELECT
      COUNT(*) as total_tenures,
      COUNT(*) FILTER (WHERE is_active = TRUE) as active_tenures,
      SUM(max_students_limit) as total_capacity
    FROM org.trainer_tenures
  `);
  console.log(`✅ Trainer tenures: ${tenureCount[0].total_tenures} total, ${tenureCount[0].active_tenures} active, ${tenureCount[0].total_capacity} student capacity`);
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║          Supabase Database Sync Script                     ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log(`\nTarget Database: ${databaseUrl.includes('supabase') ? 'Supabase' : 'Custom PostgreSQL'}`);
  console.log(`Connection: ${databaseUrl.substring(0, 50)}...`);

  const client = new Client(pgConnectionConfig(databaseUrl));

  try {
    await client.connect();
    console.log('✅ Connected to database');

    // Step 1: Run all migrations
    const migrationsApplied = await runMigrations(client);

    // Step 2: Import workbooks (if running for first time)
    if (migrationsApplied > 0) {
      await importSjitWorkbooks();
    } else {
      console.log('\n⚠️  No new migrations applied. Skipping workbook import.');
      console.log('   To force re-import, run: npm run import:sjit');
    }

    // Step 3: Verify sync
    await verifySync(client);

    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║          ✅ Supabase Sync Complete                         ║');
    console.log('╚════════════════════════════════════════════════════════════╝');

  } catch (err: any) {
    console.error('\n╔════════════════════════════════════════════════════════════╗');
    console.error('║          ❌ Sync Failed                                     ║');
    console.error('╚════════════════════════════════════════════════════════════╝');
    console.error(`Error: ${err.message}`);

    if (err.message?.includes('connection') || err.message?.includes('timeout')) {
      console.error('\n💡 Troubleshooting Tips:');
      console.error('   1. Check if you\'re on an unrestricted network');
      console.error('   2. Verify SUPABASE_DATABASE_URL is correct');
      console.error('   3. Check Supabase project is active');
      console.error('   4. Try using the connection pooler URL (port 6543)');
    }

    process.exit(1);
  } finally {
    await client.end();
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
