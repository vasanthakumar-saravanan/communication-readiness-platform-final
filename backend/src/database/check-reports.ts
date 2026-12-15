import { Client } from 'pg';
import { pgConnectionConfig } from '../../config/pgConnection';

async function checkReports() {
  const client = new Client(pgConnectionConfig(process.env.DATABASE_URL ?? ''));

  try {
    await client.connect();
    console.log('✅ Connected to database\n');

    const reports = await client.query(
      `SELECT id, student_id, overall_score, created_at
       FROM performance.performance_assessment_reports
       ORDER BY created_at DESC
       LIMIT 5`
    );
    console.log('📊 Performance Assessment Reports:');
    if (reports.rows.length > 0) {
      console.table(reports.rows);
    } else {
      console.log('No reports found');
    }

    const sessions = await client.query(
      `SELECT id, student_id, status, created_at
       FROM session.interview_sessions
       ORDER BY created_at DESC
       LIMIT 5`
    );
    console.log('\n🎙️  Interview Sessions:');
    if (sessions.rows.length > 0) {
      console.table(sessions.rows);
    } else {
      console.log('No sessions found');
    }

  } catch (err: any) {
    console.error('❌ Error:', err.message);
  } finally {
    await client.end();
  }
}

checkReports();
