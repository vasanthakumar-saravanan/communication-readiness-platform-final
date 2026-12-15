/**
 * Creates (or resets the password of) a test user with any role.
 * Usage: npm run create-test-user -- <email> "<name>" <role> [password]
 * Example: npm run create-test-user -- test.admin@example.com "Test Admin" SUPER_ADMIN mypassword123
 */

import 'dotenv/config';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';

const VALID_ROLES = [
  'STUDENT',
  'FACULTY_MENTOR',
  'PROGRAM_ADMIN',
  'TRAINER',
  'PLACEMENT_COORDINATOR',
  'PLATFORM_OWNER',
  'SUPER_ADMIN',
  'DEPARTMENT_ADMIN',
  'COUNSELLOR'
];

async function main(): Promise<void> {
  const [emailArg, nameArg, roleArg, passwordArg] = process.argv.slice(2);

  const email = emailArg?.trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) {
    console.error('Usage: npm run create-test-user -- <email> "<name>" <role> [password]');
    console.error('Valid roles:', VALID_ROLES.join(', '));
    process.exit(1);
  }

  const name = nameArg?.trim() || 'Test User';
  const role = roleArg?.trim().toUpperCase();

  if (!role || !VALID_ROLES.includes(role)) {
    console.error(`Invalid role: ${role}`);
    console.error('Valid roles:', VALID_ROLES.join(', '));
    process.exit(1);
  }

  const password = passwordArg?.trim() || crypto.randomBytes(12).toString('base64url');
  if (password.length < 8) {
    console.error('Password must be at least 8 characters');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const client = new Client({
    ...pgConnectionConfig(process.env.DATABASE_URL ?? ''),
    // SSL required for Supabase connection pooler
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();

  try {
    const { rows } = await client.query<{ id: string; role: string }>(
      'SELECT id, role FROM identity.users WHERE email = $1',
      [email]
    );

    if (rows.length > 0) {
      await client.query(
        `UPDATE identity.users
         SET password_hash = $1, token_version = token_version + 1, status = 'ACTIVE', is_active = true, role = $2, updated_at = now()
         WHERE id = $3`,
        [passwordHash, role, rows[0].id]
      );
      console.log(`✅ Updated user ${email} → Role: ${role}`);
    } else {
      await client.query(
        `INSERT INTO identity.users (name, email, password_hash, role, status, is_active)
         VALUES ($1, $2, $3, $4, 'ACTIVE', true)`,
        [name, email, passwordHash, role]
      );
      console.log(`✅ Created user ${email} → Role: ${role}`);
    }

    if (!passwordArg) {
      console.log(`🔑 Password: ${password}`);
    }

    console.log('\n📧 Test login with:');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${passwordArg ? '[as provided]' : password}`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
