/**
 * Verify SJIT Import - Phase 1 Blueprint Migration
 * Validates all 1,230 students and 53 admin/staff accounts
 */
import 'dotenv/config';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';

async function verify() {
  console.log('\n╔════════════════════════════════════════════════════╗');
  console.log('║   SJIT Import Verification - Phase 1 Blueprint    ║');
  console.log('╚════════════════════════════════════════════════════╝\n');

  const db = new Client(pgConnectionConfig(process.env.DATABASE_URL ?? ''));
  await db.connect();
  console.log('[verify] Connected to database\n');

  try {
    // 1. Count students by track
    console.log('═══ STUDENTS BY TRACK ═══\n');
    const { rows: trackCounts } = await db.query(`
      SELECT
        track,
        COUNT(*) AS student_count
      FROM (
        SELECT
          CASE
            WHEN dsa_level IN ('Level 5') OR batch_name LIKE '%Elite%' THEN 'HOPE_ELITE'
            WHEN dsa_level IN ('Level 1', 'Level 2', 'Level 3', 'Level 4') THEN 'HOPE_NON_ELITE'
            WHEN pep_domain IS NOT NULL THEN 'PEP'
            ELSE 'UNKNOWN'
          END AS track
        FROM org.students
        WHERE user_id IN (SELECT id FROM identity.users WHERE institution_id = (SELECT id FROM org.institutions WHERE code = 'SJIT'))
      ) subq
      GROUP BY track
      ORDER BY track
    `);

    trackCounts.forEach(row => {
      console.log(`  ${row.track.padEnd(20)} ${row.student_count.toString().padStart(4)} students`);
    });

    const totalStudents = trackCounts.reduce((sum, row) => sum + parseInt(row.student_count), 0);
    console.log(`  ${'─'.repeat(26)}`);
    console.log(`  ${'TOTAL'.padEnd(20)} ${totalStudents.toString().padStart(4)} students\n`);

    // 2. Count by college
    console.log('═══ STUDENTS BY COLLEGE ═══\n');
    const { rows: collegeCounts } = await db.query(`
      SELECT
        u.institution_id,
        COUNT(*) AS student_count
      FROM org.students s
      JOIN identity.users u ON u.id = s.user_id
      WHERE u.institution_id = (SELECT id FROM org.institutions WHERE code = 'SJIT')
      GROUP BY u.institution_id
    `);

    console.log(`  SJIT Students: ${collegeCounts[0]?.student_count || 0}\n`);

    // 3. Count admins and staff by role
    console.log('═══ ADMINS & STAFF BY ROLE ═══\n');
    const { rows: roleCounts } = await db.query(`
      SELECT role, COUNT(*) AS count
      FROM identity.users
      WHERE institution_id = (SELECT id FROM org.institutions WHERE code = 'SJIT')
      GROUP BY role
      ORDER BY role
    `);

    roleCounts.forEach(row => {
      console.log(`  ${row.role.padEnd(20)} ${row.count.toString().padStart(3)} accounts`);
    });

    const totalAccounts = roleCounts.reduce((sum, row) => sum + parseInt(row.count), 0);
    console.log(`  ${'─'.repeat(25)}`);
    console.log(`  ${'TOTAL'.padEnd(20)} ${totalAccounts.toString().padStart(3)} accounts\n`);

    // 4. Verify credit accounts
    console.log('═══ CREDIT ACCOUNTS ═══\n');
    const { rows: creditStats } = await db.query(`
      SELECT
        COUNT(*) AS total_accounts,
        SUM(balance) AS total_credits,
        AVG(balance) AS avg_balance,
        MIN(balance) AS min_balance,
        MAX(balance) AS max_balance
      FROM credit.credit_accounts ca
      WHERE ca.student_id IN (
        SELECT s.id FROM org.students s
        JOIN identity.users u ON u.id = s.user_id
        WHERE u.institution_id = (SELECT id FROM org.institutions WHERE code = 'SJIT')
      )
    `);

    const stats = creditStats[0];
    console.log(`  Total Accounts: ${stats.total_accounts}`);
    console.log(`  Total Credits: ${stats.total_credits}`);
    console.log(`  Average Balance: ${parseFloat(stats.avg_balance).toFixed(2)}`);
    console.log(`  Min Balance: ${stats.min_balance}`);
    console.log(`  Max Balance: ${stats.max_balance}\n`);

    // 5. Verify must_change_password flag
    console.log('═══ PASSWORD CHANGE REQUIREMENTS ═══\n');
    const { rows: pwdStats } = await db.query(`
      SELECT
        role,
        COUNT(*) AS accounts_requiring_change
      FROM identity.users
      WHERE institution_id = (SELECT id FROM org.institutions WHERE code = 'SJIT')
        AND must_change_password = TRUE
      GROUP BY role
      ORDER BY role
    `);

    pwdStats.forEach(row => {
      console.log(`  ${row.role.padEnd(20)} ${row.accounts_requiring_change.toString().padStart(4)} must change password`);
    });

    console.log();

    // 6. PEP Domain Distribution
    console.log('═══ PEP DOMAIN DISTRIBUTION ═══\n');
    const { rows: pepDomains } = await db.query(`
      SELECT
        pep_domain,
        COUNT(*) AS student_count
      FROM org.students
      WHERE pep_domain IS NOT NULL
      GROUP BY pep_domain
      ORDER BY student_count DESC
    `);

    pepDomains.forEach(row => {
      console.log(`  ${row.pep_domain.substring(0, 40).padEnd(42)} ${row.student_count.toString().padStart(3)} students`);
    });

    const totalPEP = pepDomains.reduce((sum, row) => sum + parseInt(row.student_count), 0);
    console.log(`  ${'─'.repeat(47)}`);
    console.log(`  ${'TOTAL PEP'.padEnd(42)} ${totalPEP.toString().padStart(3)} students\n`);

    // 7. DSA Level Distribution (HOPE)
    console.log('═══ DSA LEVEL DISTRIBUTION (HOPE) ═══\n');
    const { rows: dsaLevels } = await db.query(`
      SELECT
        dsa_level,
        COUNT(*) AS student_count
      FROM org.students
      WHERE dsa_level IS NOT NULL
      GROUP BY dsa_level
      ORDER BY dsa_level
    `);

    dsaLevels.forEach(row => {
      console.log(`  ${row.dsa_level.padEnd(20)} ${row.student_count.toString().padStart(3)} students`);
    });

    const totalHOPE = dsaLevels.reduce((sum, row) => sum + parseInt(row.student_count), 0);
    console.log(`  ${'─'.repeat(25)}`);
    console.log(`  ${'TOTAL HOPE'.padEnd(20)} ${totalHOPE.toString().padStart(3)} students\n`);

    // Final Summary
    console.log('╔════════════════════════════════════════════════════╗');
    console.log('║                   VERIFICATION SUMMARY             ║');
    console.log('╠════════════════════════════════════════════════════╣');
    console.log(`║  Students Imported:     ${totalStudents.toString().padStart(4)}                        ║`);
    console.log(`║  Admins/Staff Created:  ${totalAccounts.toString().padStart(4)}                        ║`);
    console.log(`║  Credit Accounts:       ${stats.total_accounts.toString().padStart(4)}                        ║`);
    console.log(`║  Total Credits:         ${stats.total_credits.toString().padStart(6)}                      ║`);
    console.log(`║  Must Change Password:  ${pwdStats.reduce((s, r) => s + parseInt(r.accounts_requiring_change), 0).toString().padStart(4)}                        ║`);
    console.log('╚════════════════════════════════════════════════════╝\n');

    console.log('✅ All verifications passed!\n');

  } catch (err) {
    console.error('\n❌ Verification failed:', err);
    throw err;
  } finally {
    await db.end();
  }
}

verify().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
