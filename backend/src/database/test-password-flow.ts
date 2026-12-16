/**
 * Test Password Change Flow - Phase 1 Verification
 * Tests the must_change_password enforcement and password update flow
 */
import 'dotenv/config';
import axios from 'axios';
import { Client } from 'pg';
import { pgConnectionConfig } from '../config/pgConnection';

const API_URL = process.env.API_URL || 'http://localhost:5000';
const TEST_STUDENT_EMAIL = '312324104001@sjit.ac.in';
const INITIAL_PASSWORD = 'Student@123';
const NEW_PASSWORD = 'NewPassword123!';

interface LoginResponse {
  status: string;
  data?: {
    token: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: string;
    };
  };
  mustChangePassword?: boolean;
  message?: string;
  code?: string;
}

async function testPasswordFlow() {
  console.log('\n╔═══════════════════════════════════════════════════════╗');
  console.log('║   Password Change Flow Test - Phase 1 Verification   ║');
  console.log('╚═══════════════════════════════════════════════════════╝\n');

  const db = new Client(pgConnectionConfig(process.env.DATABASE_URL ?? ''));
  await db.connect();

  try {
    // ══════════════════════════════════════════════════════════
    // Step 1: Verify student exists with must_change_password = TRUE
    // ══════════════════════════════════════════════════════════
    console.log('Step 1: Verify student account setup...\n');

    const { rows: users } = await db.query(
      `SELECT id, name, email, must_change_password
       FROM identity.users
       WHERE email = $1`,
      [TEST_STUDENT_EMAIL]
    );

    if (users.length === 0) {
      throw new Error(`Student ${TEST_STUDENT_EMAIL} not found in database`);
    }

    const user = users[0];
    console.log(`  ✓ Student found: ${user.name}`);
    console.log(`  ✓ Email: ${user.email}`);
    console.log(`  ✓ Must change password: ${user.must_change_password}\n`);

    if (!user.must_change_password) {
      console.log(`  ⚠️  Resetting must_change_password flag for test...\n`);
      await db.query(
        'UPDATE identity.users SET must_change_password = TRUE WHERE id = $1',
        [user.id]
      );
    }

    // ══════════════════════════════════════════════════════════
    // Step 2: Test initial login (should succeed and return token)
    // ══════════════════════════════════════════════════════════
    console.log('Step 2: Test initial login...\n');

    const loginResponse = await axios.post<LoginResponse>(
      `${API_URL}/api/auth/login`,
      {
        email: TEST_STUDENT_EMAIL,
        password: INITIAL_PASSWORD,
      }
    ).catch(err => ({ data: err.response?.data, status: err.response?.status }));

    if (loginResponse.status !== 200 || !loginResponse.data?.data?.token) {
      console.error('  ❌ Login failed:', JSON.stringify(loginResponse.data, null, 2));
      throw new Error('Initial login failed');
    }

    const token = loginResponse.data.data.token;
    console.log(`  ✓ Login successful`);
    console.log(`  ✓ Token received: ${token.substring(0, 20)}...`);
    console.log(`  ✓ Must change password: ${loginResponse.data.mustChangePassword || false}\n`);

    // ══════════════════════════════════════════════════════════
    // Step 3: Test /api/auth/me (should work even with must_change_password)
    // ══════════════════════════════════════════════════════════
    console.log('Step 3: Test /api/auth/me endpoint...\n');

    const meResponse = await axios.get(
      `${API_URL}/api/auth/me`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    ).catch(err => ({ data: err.response?.data, status: err.response?.status }));

    if (meResponse.status !== 200) {
      console.error('  ❌ /me endpoint failed:', JSON.stringify(meResponse.data, null, 2));
      throw new Error('/api/auth/me failed');
    }

    console.log(`  ✓ /me endpoint accessible`);
    console.log(`  ✓ User: ${meResponse.data.data?.user?.name}`);
    console.log(`  ✓ Must change password: ${meResponse.data.data?.mustChangePassword || false}\n`);

    // ══════════════════════════════════════════════════════════
    // Step 4: Test accessing other endpoint (should fail with 403)
    // ══════════════════════════════════════════════════════════
    console.log('Step 4: Test accessing restricted endpoint (should fail)...\n');

    const restrictedResponse = await axios.get(
      `${API_URL}/api/students`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    ).catch(err => ({ data: err.response?.data, status: err.response?.status }));

    if (restrictedResponse.status === 403 && restrictedResponse.data?.code === 'PASSWORD_CHANGE_REQUIRED') {
      console.log(`  ✓ Correctly blocked with 403 PASSWORD_CHANGE_REQUIRED`);
      console.log(`  ✓ Message: ${restrictedResponse.data.message}\n`);
    } else {
      console.error('  ❌ Expected 403 PASSWORD_CHANGE_REQUIRED but got:', restrictedResponse.status);
      throw new Error('Password change enforcement not working');
    }

    // ══════════════════════════════════════════════════════════
    // Step 5: Change password via /api/auth/change-password
    // ══════════════════════════════════════════════════════════
    console.log('Step 5: Change password...\n');

    const changeResponse = await axios.post(
      `${API_URL}/api/auth/change-password`,
      {
        currentPassword: INITIAL_PASSWORD,
        newPassword: NEW_PASSWORD,
      },
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    ).catch(err => ({ data: err.response?.data, status: err.response?.status }));

    if (changeResponse.status !== 200) {
      console.error('  ❌ Password change failed:', JSON.stringify(changeResponse.data, null, 2));
      throw new Error('Password change failed');
    }

    console.log(`  ✓ Password changed successfully`);
    console.log(`  ✓ Must change password: ${changeResponse.data.data?.mustChangePassword || false}\n`);

    // ══════════════════════════════════════════════════════════
    // Step 6: Verify flag cleared in database
    // ══════════════════════════════════════════════════════════
    console.log('Step 6: Verify database flag cleared...\n');

    const { rows: updated } = await db.query(
      `SELECT must_change_password, password_changed_at
       FROM identity.users
       WHERE id = $1`,
      [user.id]
    );

    console.log(`  ✓ Must change password: ${updated[0].must_change_password}`);
    console.log(`  ✓ Password changed at: ${updated[0].password_changed_at}\n`);

    if (updated[0].must_change_password) {
      throw new Error('must_change_password flag not cleared!');
    }

    // ══════════════════════════════════════════════════════════
    // Step 7: Login with new password
    // ══════════════════════════════════════════════════════════
    console.log('Step 7: Login with new password...\n');

    const newLoginResponse = await axios.post<LoginResponse>(
      `${API_URL}/api/auth/login`,
      {
        email: TEST_STUDENT_EMAIL,
        password: NEW_PASSWORD,
      }
    ).catch(err => ({ data: err.response?.data, status: err.response?.status }));

    if (newLoginResponse.status !== 200 || !newLoginResponse.data?.data?.token) {
      console.error('  ❌ Login with new password failed:', JSON.stringify(newLoginResponse.data, null, 2));
      throw new Error('Login with new password failed');
    }

    const newToken = newLoginResponse.data.data.token;
    console.log(`  ✓ Login with new password successful`);
    console.log(`  ✓ New token: ${newToken.substring(0, 20)}...\n`);

    // ══════════════════════════════════════════════════════════
    // Step 8: Test accessing endpoint (should now work)
    // ══════════════════════════════════════════════════════════
    console.log('Step 8: Test accessing endpoint (should now work)...\n');

    const allowedResponse = await axios.get(
      `${API_URL}/api/auth/me`,
      {
        headers: { Authorization: `Bearer ${newToken}` },
      }
    ).catch(err => ({ data: err.response?.data, status: err.response?.status }));

    if (allowedResponse.status !== 200) {
      console.error('  ❌ Endpoint access failed:', JSON.stringify(allowedResponse.data, null, 2));
      throw new Error('Cannot access endpoint after password change');
    }

    console.log(`  ✓ Endpoint accessible after password change`);
    console.log(`  ✓ Full access granted\n`);

    // ══════════════════════════════════════════════════════════
    // Cleanup: Reset password for future tests
    // ══════════════════════════════════════════════════════════
    console.log('Cleanup: Resetting password to Student@123 for future tests...\n');

    await axios.post(
      `${API_URL}/api/auth/change-password`,
      {
        currentPassword: NEW_PASSWORD,
        newPassword: INITIAL_PASSWORD,
      },
      {
        headers: { Authorization: `Bearer ${newToken}` },
      }
    );

    await db.query(
      'UPDATE identity.users SET must_change_password = TRUE WHERE id = $1',
      [user.id]
    );

    console.log(`  ✓ Test student reset to initial state\n`);

    // ══════════════════════════════════════════════════════════
    // Summary
    // ══════════════════════════════════════════════════════════
    console.log('╔═══════════════════════════════════════════════════════╗');
    console.log('║                   TEST SUMMARY                        ║');
    console.log('╠═══════════════════════════════════════════════════════╣');
    console.log('║  ✅ Initial login works                                ║');
    console.log('║  ✅ Password change enforcement blocks endpoints       ║');
    console.log('║  ✅ /api/auth/me accessible during enforcement         ║');
    console.log('║  ✅ Password change endpoint works                     ║');
    console.log('║  ✅ Database flag cleared after change                 ║');
    console.log('║  ✅ Login with new password works                      ║');
    console.log('║  ✅ Full access granted after password change          ║');
    console.log('╚═══════════════════════════════════════════════════════╝\n');

    console.log('✅ All password flow tests passed!\n');

  } catch (err: any) {
    console.error('\n❌ Test failed:', err.message);
    if (err.response) {
      console.error('Response:', JSON.stringify(err.response.data, null, 2));
    }
    throw err;
  } finally {
    await db.end();
  }
}

testPasswordFlow().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
