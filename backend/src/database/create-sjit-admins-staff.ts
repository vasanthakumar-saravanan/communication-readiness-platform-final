/**
 * Create SJIT Category Admins and Staff/Trainers
 * - 3 Category Admins (HOPE Elite, HOPE Non-Elite, PEP)
 * - HOPE Elite: 2 staff
 * - HOPE Non-Elite: Level-based staff
 * - PEP: Domain trainers (capped at 30 students each)
 *
 * Usage:
 *   npm run create:sjit-staff -- [--dry-run]
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import bcrypt from 'bcryptjs';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';

const ADMIN_PASSWORD = 'Admin@123';
const STAFF_PASSWORD = 'Staff@123';
const DRY_RUN = process.argv.includes('--dry-run');

interface StaffAccount {
  role: string;
  name: string;
  email: string;
  password: string;
  domain?: string;
  studentCount?: number;
}

async function main() {
  console.log('\n╔═══════════════════════════════════════════════════════════╗');
  console.log('║   SJIT Admin & Staff Creation - Phase 1 Provisioning     ║');
  console.log('╚═══════════════════════════════════════════════════════════╝\n');

  if (DRY_RUN) {
    console.log('⚠️  DRY RUN MODE - No changes will be saved\n');
  }

  const db = new Client(pgConnectionConfig(process.env.DATABASE_URL ?? ''));
  await db.connect();
  console.log('[staff] Connected to database\n');

  const credentialsFile: StaffAccount[] = [];

  try {
    await db.query('BEGIN');

    // Get institution
    const { rows: instRows } = await db.query(
      `SELECT id FROM org.institutions WHERE code = 'SJIT' LIMIT 1`
    );

    if (instRows.length === 0) {
      throw new Error('SJIT institution not found. Run import:sjit first.');
    }

    const institutionId = instRows[0].id;
    console.log(`[staff] Institution ID: ${institutionId}`);

    // ═══════════════════════════════════════════════════════════
    // PART 1: Create 3 Category Admins
    // ═══════════════════════════════════════════════════════════

    console.log('\n[staff] Creating Category Admins...\n');

    const adminPasswordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

    const admins = [
      { name: 'HOPE Elite Admin', email: 'hope.elite.admin@sjit.ac.in', role: 'PROGRAM_ADMIN' },
      { name: 'HOPE Non-Elite Admin', email: 'hope.nonelite.admin@sjit.ac.in', role: 'PROGRAM_ADMIN' },
      { name: 'PEP Domain Admin', email: 'pep.admin@sjit.ac.in', role: 'PROGRAM_ADMIN' },
    ];

    for (const admin of admins) {
      const { rows: userRows } = await db.query(
        `INSERT INTO identity.users (name, email, password_hash, role, status, institution_id, must_change_password)
         VALUES ($1, $2, $3, $4, 'ACTIVE', $5, TRUE)
         ON CONFLICT (email) DO UPDATE SET
           password_hash = EXCLUDED.password_hash,
           must_change_password = TRUE
         RETURNING id`,
        [admin.name, admin.email, adminPasswordHash, admin.role, institutionId]
      );

      credentialsFile.push({
        role: admin.role,
        name: admin.name,
        email: admin.email,
        password: ADMIN_PASSWORD,
      });

      console.log(`  ✅ ${admin.name} (${admin.email})`);
    }

    // ═══════════════════════════════════════════════════════════
    // PART 2: Create HOPE Elite Staff (2 staff for 54 students)
    // ═══════════════════════════════════════════════════════════

    console.log('\n[staff] Creating HOPE Elite Staff...\n');

    const { rows: hopeEliteStudents } = await db.query(
      `SELECT id FROM org.students WHERE batch_name LIKE '%HOPE Elite%' OR dsa_level = 'Level 5'`
    );

    console.log(`  Found ${hopeEliteStudents.length} HOPE Elite students`);

    const staffPasswordHash = await bcrypt.hash(STAFF_PASSWORD, 10);

    const hopeEliteStaff = [
      { name: 'HOPE Elite Staff 1', email: 'hope.elite.staff1@sjit.ac.in' },
      { name: 'HOPE Elite Staff 2', email: 'hope.elite.staff2@sjit.ac.in' },
    ];

    for (const staff of hopeEliteStaff) {
      const { rows: userRows } = await db.query(
        `INSERT INTO identity.users (name, email, password_hash, role, status, institution_id, must_change_password)
         VALUES ($1, $2, $3, 'TRAINER', 'ACTIVE', $4, TRUE)
         ON CONFLICT (email) DO UPDATE SET
           password_hash = EXCLUDED.password_hash,
           must_change_password = TRUE
         RETURNING id`,
        [staff.name, staff.email, staffPasswordHash, institutionId]
      );

      credentialsFile.push({
        role: 'TRAINER',
        name: staff.name,
        email: staff.email,
        password: STAFF_PASSWORD,
        domain: 'HOPE Elite',
        studentCount: Math.ceil(hopeEliteStudents.length / 2),
      });

      console.log(`  ✅ ${staff.name} (${staff.email}) - ${Math.ceil(hopeEliteStudents.length / 2)} students`);
    }

    // ═══════════════════════════════════════════════════════════
    // PART 3: Create HOPE Non-Elite Level-Based Staff
    // ═══════════════════════════════════════════════════════════

    console.log('\n[staff] Creating HOPE Non-Elite Level-Based Staff...\n');

    // Query students by DSA level
    const dsaLevels = ['Level 1', 'Level 2', 'Level 3', 'Level 4'];

    for (const level of dsaLevels) {
      const { rows: levelStudents } = await db.query(
        `SELECT id FROM org.students WHERE dsa_level = $1`,
        [level]
      );

      if (levelStudents.length === 0) continue;

      // Create staff for this level (1 staff per 30 students)
      const staffCount = Math.ceil(levelStudents.length / 30);

      for (let i = 1; i <= staffCount; i++) {
        const staffName = `HOPE ${level} Staff ${i}`;
        const staffEmail = `hope.${level.toLowerCase().replace(' ', '')}.staff${i}@sjit.ac.in`;

        const { rows: userRows } = await db.query(
          `INSERT INTO identity.users (name, email, password_hash, role, status, institution_id, must_change_password)
           VALUES ($1, $2, $3, 'TRAINER', 'ACTIVE', $4, TRUE)
           ON CONFLICT (email) DO UPDATE SET
             password_hash = EXCLUDED.password_hash,
             must_change_password = TRUE
           RETURNING id`,
          [staffName, staffEmail, staffPasswordHash, institutionId]
        );

        const studentsPerStaff = Math.ceil(levelStudents.length / staffCount);

        credentialsFile.push({
          role: 'TRAINER',
          name: staffName,
          email: staffEmail,
          password: STAFF_PASSWORD,
          domain: `HOPE Non-Elite - ${level}`,
          studentCount: studentsPerStaff,
        });

        console.log(`  ✅ ${staffName} (${staffEmail}) - ${studentsPerStaff} students`);
      }
    }

    // ═══════════════════════════════════════════════════════════
    // PART 4: Create PEP Domain Trainers (Capped at 30 each)
    // ═══════════════════════════════════════════════════════════

    console.log('\n[staff] Creating PEP Domain Trainers (30 students cap)...\n');

    // Get all unique PEP domains
    const { rows: domains } = await db.query(
      `SELECT DISTINCT pep_domain, COUNT(*) as student_count
       FROM org.students
       WHERE pep_domain IS NOT NULL
       GROUP BY pep_domain
       ORDER BY pep_domain`
    );

    console.log(`  Found ${domains.length} PEP domains\n`);

    for (const domain of domains) {
      const domainName = domain.pep_domain.trim();
      const studentCount = parseInt(domain.student_count);
      const trainersNeeded = Math.ceil(studentCount / 30);

      console.log(`  Domain: ${domainName} (${studentCount} students → ${trainersNeeded} trainers)`);

      for (let i = 1; i <= trainersNeeded; i++) {
        const trainerName = `PEP ${domainName} Trainer ${i}`;
        const trainerEmail = `pep.${domainName.toLowerCase().replace(/[^a-z0-9]+/g, '')}.trainer${i}@sjit.ac.in`;

        const { rows: userRows } = await db.query(
          `INSERT INTO identity.users (name, email, password_hash, role, status, institution_id, must_change_password)
           VALUES ($1, $2, $3, 'TRAINER', 'ACTIVE', $4, TRUE)
           ON CONFLICT (email) DO UPDATE SET
             password_hash = EXCLUDED.password_hash,
             must_change_password = TRUE
           RETURNING id`,
          [trainerName, trainerEmail, staffPasswordHash, institutionId]
        );

        const studentsPerTrainer = Math.min(30, Math.ceil(studentCount / trainersNeeded));

        credentialsFile.push({
          role: 'TRAINER',
          name: trainerName,
          email: trainerEmail,
          password: STAFF_PASSWORD,
          domain: `PEP - ${domainName}`,
          studentCount: studentsPerTrainer,
        });

        console.log(`    ✅ Trainer ${i}: ${trainerEmail} - ${studentsPerTrainer} students`);
      }
    }

    // ═══════════════════════════════════════════════════════════
    // Finalize
    // ═══════════════════════════════════════════════════════════

    console.log(`\n[staff] Created ${credentialsFile.length} admin/staff accounts\n`);

    if (DRY_RUN) {
      await db.query('ROLLBACK');
      console.log('🔄 DRY RUN - All changes rolled back\n');
    } else {
      await db.query('COMMIT');
      console.log('✅ COMMIT - All changes saved to database\n');

      // Generate credentials file
      const sandboxDir = path.resolve(__dirname, '../../../.sandbox');
      fs.mkdirSync(sandboxDir, { recursive: true });

      const credentialsPath = path.join(sandboxDir, 'PROVISIONED_CREDENTIALS.md');

      const credentialsContent = `# SJIT Provisioned Credentials - Phase 1 Blueprint Migration
**Generated:** ${new Date().toISOString()}
**Total Accounts:** ${credentialsFile.length} (3 Admins + ${credentialsFile.length - 3} Staff/Trainers)
**Student Accounts:** 1,230 students

---

## Important Notes

⚠️ **All accounts require password change on first login** (\`must_change_password = TRUE\`)

### Common Passwords:
- **Category Admins:** \`${ADMIN_PASSWORD}\`
- **Staff/Trainers:** \`${STAFF_PASSWORD}\`
- **Students:** \`Student@123\`

### Student Login Format:
- **Email:** \`<register_no>@sjit.ac.in\` (e.g., \`312324104001@sjit.ac.in\`)
- **Password:** \`Student@123\` (must change on first login)

---

## Category Admins (3 Accounts)

| Name | Email | Password | Role | Scope |
|------|-------|----------|------|-------|
${credentialsFile.filter(a => a.role === 'PROGRAM_ADMIN').map(a =>
  `| ${a.name} | ${a.email} | \`${a.password}\` | ${a.role} | ${a.domain || 'All'} |`
).join('\n')}

---

## Staff & Trainers (${credentialsFile.length - 3} Accounts)

| Name | Email | Password | Domain/Level | Student Count |
|------|-------|----------|--------------|---------------|
${credentialsFile.filter(a => a.role === 'TRAINER').map(a =>
  `| ${a.name} | ${a.email} | \`${a.password}\` | ${a.domain || 'N/A'} | ${a.studentCount || 0} |`
).join('\n')}

---

## Summary Statistics

- **HOPE Elite:** 54 students → 2 staff (27 students each)
- **HOPE Non-Elite:** 420 students → ~14 staff (30 students each, grouped by DSA Level)
- **PEP Domains:** 756 students across 16 domains → ~33 trainers (30 students cap per trainer)
- **Total:** 1,230 students + ${credentialsFile.length} admins/staff

---

## Database Verification Queries

\`\`\`sql
-- Count students by track
SELECT
  CASE
    WHEN dsa_level = 'Level 5' OR batch_name LIKE '%Elite%' THEN 'HOPE_ELITE'
    WHEN dsa_level IS NOT NULL THEN 'HOPE_NON_ELITE'
    ELSE 'PEP'
  END AS track,
  COUNT(*) AS student_count
FROM org.students
GROUP BY track;

-- Count staff/trainers
SELECT role, COUNT(*) FROM identity.users WHERE institution_id = (SELECT id FROM org.institutions WHERE code = 'SJIT') GROUP BY role;

-- Count students with 50 credits
SELECT COUNT(*) FROM credit.credit_accounts WHERE balance = 50;

-- Check must_change_password flag
SELECT role, COUNT(*) FROM identity.users WHERE must_change_password = TRUE GROUP BY role;
\`\`\`

---

**End of Credentials Report**
`;

      fs.writeFileSync(credentialsPath, credentialsContent, 'utf-8');
      console.log(`📄 Credentials saved to: ${credentialsPath}\n`);
    }

  } catch (err) {
    await db.query('ROLLBACK').catch(() => {});
    console.error('\n❌ Staff creation failed:', err);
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
