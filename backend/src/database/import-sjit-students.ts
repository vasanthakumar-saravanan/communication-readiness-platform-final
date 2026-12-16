/**
 * SJIT Student Bulk Import - Phase 1 Blueprint Migration
 * Imports 1,230 students (474 HOPE + 756 PEP) with common initial password
 *
 * Usage:
 *   npm run import:sjit -- [--dry-run]
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import bcrypt from 'bcryptjs';
import { readXlsx } from '../shared/xlsx/readXlsx';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';

const COMMON_PASSWORD = 'Student@123';
const STARTING_CREDITS = 50; // 50 credits per student
const DRY_RUN = process.argv.includes('--dry-run');

interface StudentRecord {
  registerNo: string;
  name: string;
  department: string;
  college: string; // 'ENGINEERING' or 'TECHNOLOGY'
  track: 'HOPE_ELITE' | 'HOPE_NON_ELITE' | 'PEP';
  dsaLevel?: string; // For HOPE students
  batchDetails?: string; // e.g., "HOPE Non Elite - Batch 2"
  pepDomain?: string; // For PEP students
  trainingVenue: string;
  lunchTiming: string;
  trainingDates?: string;
  slot?: string;
}

function extractDSALevel(levelText: string): string | null {
  const match = levelText?.match(/Level (\d+)/i);
  return match ? `Level ${match[1]}` : null;
}

function mapToTrack(batchText: string): 'HOPE_ELITE' | 'HOPE_NON_ELITE' | 'PEP' {
  const normalized = batchText?.toLowerCase() || '';
  if (normalized.includes('hope elite') || normalized.includes('hope-elite')) {
    return 'HOPE_ELITE';
  }
  if (normalized.includes('hope') && normalized.includes('batch')) {
    return 'HOPE_NON_ELITE';
  }
  return 'PEP';
}

async function readHOPEWorkbook(): Promise<StudentRecord[]> {
  const rootDir = path.resolve(__dirname, '../../..');
  const filePath = path.join(rootDir, 'III Year HOPE Elite, HOPE Non Elite Training Details (Individual Student wise).xlsx');

  console.log('[import] Reading HOPE workbook...');
  const sheets = await readXlsx(fs.readFileSync(filePath));
  const rows = sheets.get('Selected for HDP -');

  if (!rows || rows.length < 2) {
    throw new Error('HOPE workbook is empty or missing data');
  }

  const students: StudentRecord[] = [];
  const headers = rows[0];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const registerNo = String(row[1] || '').trim();
    const name = String(row[2] || '').trim();

    if (!registerNo || !name) continue;

    const department = String(row[3] || 'CSE').trim();
    const college = String(row[4] || '').trim().toUpperCase();
    const batchText = String(row[5] || '').trim();
    const dsaLevelText = String(row[6] || '').trim();
    const batchDetails = String(row[7] || '').trim();
    const trainingVenue = String(row[8] || '').trim();
    const lunchTiming = String(row[9] || '').trim();

    students.push({
      registerNo,
      name,
      department,
      college: college === 'ENGINEERING' ? 'ENGINEERING' : 'TECHNOLOGY',
      track: mapToTrack(batchText),
      dsaLevel: extractDSALevel(dsaLevelText) || undefined,
      batchDetails,
      trainingVenue,
      lunchTiming,
    });
  }

  console.log(`[import] Extracted ${students.length} HOPE students`);
  return students;
}

async function readPEPWorkbook(): Promise<StudentRecord[]> {
  const rootDir = path.resolve(__dirname, '../../..');
  const filePath = path.join(rootDir, 'III Year PEP Training Details (Individual Student wise) - Slot 2.xlsx');

  console.log('[import] Reading PEP workbook...');
  const sheets = await readXlsx(fs.readFileSync(filePath));
  const rows = sheets.get('Selected for HDP -');

  if (!rows || rows.length < 2) {
    throw new Error('PEP workbook is empty or missing data');
  }

  const students: StudentRecord[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const registerNo = String(row[1] || '').trim();
    const name = String(row[2] || '').trim();

    if (!registerNo || !name) continue;

    const department = String(row[3] || 'CSE').trim();
    const college = String(row[4] || '').trim().toUpperCase();
    const pepDomain = String(row[5] || '').trim();
    const trainingDates = String(row[6] || '').trim();
    const trainingVenue = String(row[7] || '').trim();
    const lunchTiming = String(row[8] || '').trim();

    students.push({
      registerNo,
      name,
      department,
      college: college === 'ENGINEERING' ? 'ENGINEERING' : 'TECHNOLOGY',
      track: 'PEP',
      pepDomain,
      trainingDates,
      trainingVenue,
      lunchTiming,
      slot: 'Slot 2',
    });
  }

  console.log(`[import] Extracted ${students.length} PEP students`);
  return students;
}

async function importStudents(db: Client, students: StudentRecord[], institutionId: string, programId: string, batchId: string) {
  const passwordHash = await bcrypt.hash(COMMON_PASSWORD, 10);
  let created = 0;
  let skipped = 0;

  console.log(`[import] Importing ${students.length} students...`);

  for (const student of students) {
    try {
      // Generate deterministic email
      const email = `${student.registerNo}@sjit.ac.in`.toLowerCase();

      // Check if user already exists
      const { rows: existingUsers } = await db.query(
        'SELECT id FROM identity.users WHERE email = $1',
        [email]
      );

      let userId: string;

      if (existingUsers.length > 0) {
        userId = existingUsers[0].id;
        skipped++;
        continue; // Skip if user already exists
      }

      // Create user account
      const { rows: userRows } = await db.query(
        `INSERT INTO identity.users (name, email, password_hash, role, status, institution_id, must_change_password)
         VALUES ($1, $2, $3, 'STUDENT', 'ACTIVE', $4, TRUE)
         RETURNING id`,
        [student.name, email, passwordHash, institutionId]
      );

      userId = userRows[0].id;

      // Check if student record exists
      const { rows: existingStudents } = await db.query(
        'SELECT id FROM org.students WHERE user_id = $1 OR roll_number = $2',
        [userId, student.registerNo]
      );

      if (existingStudents.length > 0) {
        skipped++;
        continue;
      }

      // Create student record (org.students doesn't have institution_id or program_id or track columns)
      const { rows: studentRows } = await db.query(
        `INSERT INTO org.students (
          user_id, roll_number, batch_id,
          department, dsa_level, pep_domain, batch_name,
          training_venue, lunch_timing, training_dates, slot_number,
          batch_year
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 2026)
        RETURNING id`,
        [
          userId,
          student.registerNo,
          batchId,
          student.department,
          student.dsaLevel || null,
          student.pepDomain || null,
          student.batchDetails || student.track,
          student.trainingVenue,
          student.lunchTiming,
          student.trainingDates || null,
          student.slot || null,
        ]
      );

      const studentId = studentRows[0].id;

      // Initialize credit account (50 credits)
      await db.query(
        'INSERT INTO credit.credit_accounts (student_id, balance) VALUES ($1, $2) ON CONFLICT (student_id) DO NOTHING',
        [studentId, STARTING_CREDITS]
      );

      // Initialize performance profile
      await db.query(
        'INSERT INTO performance.performance_profiles (student_id) VALUES ($1) ON CONFLICT (student_id) DO NOTHING',
        [studentId]
      );

      created++;

      if (created % 100 === 0) {
        console.log(`[import] Progress: ${created}/${students.length} students created`);
      }

    } catch (err: any) {
      console.error(`[import] Failed to import ${student.registerNo}: ${err.message}`);
    }
  }

  return { created, skipped };
}

async function main() {
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║   SJIT Student Bulk Import - Phase 1 Blueprint Migration  ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');

  if (DRY_RUN) {
    console.log('⚠️  DRY RUN MODE - No changes will be saved\n');
  }

  // Read both workbooks
  const hopeStudents = await readHOPEWorkbook();
  const pepStudents = await readPEPWorkbook();
  const allStudents = [...hopeStudents, ...pepStudents];

  console.log(`\n[import] Total students to import: ${allStudents.length}`);
  console.log(`  - HOPE Elite: ${hopeStudents.filter(s => s.track === 'HOPE_ELITE').length}`);
  console.log(`  - HOPE Non-Elite: ${hopeStudents.filter(s => s.track === 'HOPE_NON_ELITE').length}`);
  console.log(`  - PEP: ${pepStudents.length}`);
  console.log(`  - Engineering: ${allStudents.filter(s => s.college === 'ENGINEERING').length}`);
  console.log(`  - Technology: ${allStudents.filter(s => s.college === 'TECHNOLOGY').length}\n`);

  // Connect to database
  const db = new Client(pgConnectionConfig(process.env.DATABASE_URL ?? ''));
  await db.connect();
  console.log('[import] Connected to database\n');

  try {
    await db.query('BEGIN');

    // Get or create institution
    const { rows: instRows } = await db.query(
      `INSERT INTO org.institutions (name, code, type, is_active)
       VALUES ('St. Joseph Institute of Technology', 'SJIT', 'COLLEGE', true)
       ON CONFLICT (code) DO UPDATE SET is_active = true
       RETURNING id`
    );
    const institutionId = instRows[0].id;
    console.log(`[import] Institution ID: ${institutionId}`);

    // Get or create program
    const { rows: progRows } = await db.query(
      `INSERT INTO org.programs (institution_id, name, code, is_active)
       VALUES ($1, 'BTech Computer Science & Engineering', 'CSE', true)
       ON CONFLICT (institution_id, code) DO UPDATE SET is_active = true
       RETURNING id`,
      [institutionId]
    );
    const programId = progRows[0].id;
    console.log(`[import] Program ID: ${programId}`);

    // Get or create batch
    const { rows: batchRows } = await db.query(
      `INSERT INTO org.batches (program_id, name, year, track, is_active)
       VALUES ($1, 'BTech CSE 2024-2026', 2026, 'PEP', true)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [programId]
    );

    let batchId: string;
    if (batchRows.length > 0) {
      batchId = batchRows[0].id;
    } else {
      const { rows: existingBatch } = await db.query(
        'SELECT id FROM org.batches WHERE program_id = $1 AND year = 2026 LIMIT 1',
        [programId]
      );
      batchId = existingBatch[0].id;
    }
    console.log(`[import] Batch ID: ${batchId}\n`);

    // Import students
    const result = await importStudents(db, allStudents, institutionId, programId, batchId);

    console.log(`\n[import] Import completed:`);
    console.log(`  ✅ Created: ${result.created} students`);
    console.log(`  ⏭️  Skipped: ${result.skipped} students (already exist)\n`);

    if (DRY_RUN) {
      await db.query('ROLLBACK');
      console.log('🔄 DRY RUN - All changes rolled back\n');
    } else {
      await db.query('COMMIT');
      console.log('✅ COMMIT - All changes saved to database\n');
    }

  } catch (err) {
    await db.query('ROLLBACK').catch(() => {});
    console.error('\n❌ Import failed:', err);
    throw err;
  } finally {
    await db.end();
  }

  console.log('═══════════════════════════════════════════════════════════\n');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
