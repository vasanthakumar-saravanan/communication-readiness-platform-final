/**
 * Populate org.trainer_tenures for all provisioned HOPE and PEP trainers
 * Creates active tenure rows with start_date, end_date, max_students_limit
 */
import 'dotenv/config';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';

async function main() {
  const client = new Client(pgConnectionConfig(process.env.DATABASE_URL ?? ''));
  await client.connect();

  try {
    console.log('=== Populating Trainer Tenures ===\n');

    // Get institution ID (should be SJIT)
    const { rows: institutions } = await client.query(`
      SELECT id, code, name FROM org.institutions ORDER BY created_at DESC LIMIT 1
    `);

    if (institutions.length === 0) {
      console.log('❌ No institution found');
      return;
    }

    const institution = institutions[0];
    console.log(`Institution: ${institution.name} (${institution.code})`);
    console.log(`ID: ${institution.id}\n`);

    // Get all trainers
    const { rows: trainers } = await client.query(`
      SELECT id, email, name
      FROM identity.users
      WHERE role = 'TRAINER'
      ORDER BY email
    `);

    console.log(`Found ${trainers.length} trainers\n`);

    // Check existing tenures
    const { rows: existingTenures } = await client.query(`
      SELECT COUNT(*) as count FROM org.trainer_tenures
    `);

    if (parseInt(existingTenures[0].count) > 0) {
      console.log(`⚠️  ${existingTenures[0].count} existing tenure records found`);
      console.log('   Skipping trainers with existing tenures\n');
    }

    // Set tenure dates: Start today, end 15 days from now (typical trainer tenure period)
    const startDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const endDate = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    console.log(`Tenure period: ${startDate} to ${endDate} (15 days)\n`);

    let created = 0;
    let skipped = 0;

    for (const trainer of trainers) {
      // Check if tenure already exists
      const { rows: existing } = await client.query(`
        SELECT id FROM org.trainer_tenures
        WHERE trainer_email = $1
      `, [trainer.email]);

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      // Extract domain from email
      // Examples:
      // hope.elite.staff1@sjit.ac.in -> HOPE Elite
      // pep.cybersecurity.trainer1@sjit.ac.in -> Cybersecurity
      let domain = 'General';
      let programNames: string[] = [];

      if (trainer.email.includes('hope.elite')) {
        domain = 'HOPE Elite';
        programNames = ['HOPE Elite'];
      } else if (trainer.email.includes('hope.level')) {
        const levelMatch = trainer.email.match(/level(\d+)/);
        const level = levelMatch ? levelMatch[1] : '1';
        domain = `HOPE Non-Elite - Level ${level}`;
        programNames = [`HOPE Level ${level}`];
      } else if (trainer.email.startsWith('pep.')) {
        // Extract PEP domain from email
        // pep.cybersecurity.trainer1@sjit.ac.in -> cybersecurity
        const parts = trainer.email.split('.');
        if (parts.length >= 3) {
          const domainSlug = parts[1];
          // Convert slug to proper case with spaces
          domain = domainSlug
            .split(/(?=[A-Z])/)
            .join(' ')
            .replace(/([a-z])([A-Z])/g, '$1 $2')
            .replace(/^./, (str: string) => str.toUpperCase())
            .replace('aiml', 'AIML')
            .replace('ccna', 'CCNA')
            .replace('uiux', 'UI/UX')
            .replace('3dprinting', '3D PRINTING')
            .replace('5g6gtechnologyinnovationcentre', '5G/6G Technology Innovation Centre')
            .replace('cad3dprinting', 'CAD & 3D PRINTING')
            .replace('clouddevops', 'Cloud & DevOps')
            .replace('embeddedsystemsiot', 'Embedded Systems & IoT')
            .replace('fullstackmern', 'Full Stack - MERN')
            .replace('fullstackjava', 'Full Stack -JAVA')
            .replace('roboticsindustrialautomation', 'Robotics & Industrial Automation')
            .replace('semiconductorandvlsidesign', 'Semiconductor AND VLSI Design')
            .replace('mobileappdevelopment', 'Mobile App Development')
            .replace('datascience', 'Datascience')
            .replace('cybersecurity', 'Cybersecurity')
            .replace('rpa', 'RPA')
            .replace('ev', 'EV');

          programNames = [domain];
        }
      }

      // Find or create program
      let programId = null;
      const { rows: programs } = await client.query(`
        SELECT id FROM org.programs
        WHERE institution_id = $1
          AND (name = $2 OR name ILIKE $3)
        LIMIT 1
      `, [institution.id, domain, `%${domain}%`]);

      if (programs.length > 0) {
        programId = programs[0].id;
      } else {
        // Create program if it doesn't exist
        const { rows: newProgram } = await client.query(`
          INSERT INTO org.programs (institution_id, name, code, is_active)
          VALUES ($1, $2, $3, TRUE)
          RETURNING id
        `, [institution.id, domain, domain.replace(/\s+/g, '_').toUpperCase()]);

        programId = newProgram[0].id;
        console.log(`   Created program: ${domain}`);
      }

      // Calculate max students based on domain type
      let maxStudentsLimit = 30; // Default for PEP domains
      if (domain.includes('HOPE Elite')) {
        maxStudentsLimit = 50; // HOPE Elite has fewer trainers, more students each
      } else if (domain.includes('HOPE Non-Elite')) {
        maxStudentsLimit = 30;
      }

      // Insert tenure
      await client.query(`
        INSERT INTO org.trainer_tenures (
          institution_id,
          trainer_name,
          trainer_email,
          company_or_institute,
          domain,
          program_id,
          is_common_trainer,
          associated_program_names,
          start_date,
          end_date,
          is_active,
          max_students_limit,
          current_students_count
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      `, [
        institution.id,
        trainer.name || trainer.email.split('@')[0],
        trainer.email,
        'SJIT',
        domain,
        programId,
        false, // Not a common trainer (domain-specific)
        JSON.stringify(programNames),
        startDate,
        endDate,
        true, // Active tenure
        maxStudentsLimit,
        0 // No students assigned yet (will be updated separately)
      ]);

      created++;
      console.log(`✅ ${trainer.email} -> ${domain} (max: ${maxStudentsLimit} students)`);
    }

    console.log(`\n=== Tenure Population Complete ===`);
    console.log(`Created: ${created} tenures`);
    console.log(`Skipped: ${skipped} (already had tenures)`);
    console.log(`Total trainers: ${trainers.length}`);

    // Verify counts
    const { rows: finalCounts } = await client.query(`
      SELECT
        COUNT(*) as total_tenures,
        COUNT(*) FILTER (WHERE is_active = TRUE) as active_tenures,
        SUM(max_students_limit) as total_capacity
      FROM org.trainer_tenures
    `);

    console.log(`\nVerification:`);
    console.log(`  Total tenures: ${finalCounts[0].total_tenures}`);
    console.log(`  Active tenures: ${finalCounts[0].active_tenures}`);
    console.log(`  Total capacity: ${finalCounts[0].total_capacity} students`);

  } catch (err: any) {
    console.error('\n❌ Error:', err.message);
    throw err;
  } finally {
    await client.end();
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
