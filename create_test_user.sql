-- Create test student user for sandbox testing
-- Run this in Supabase SQL Editor if CLI script fails

-- First, check if user exists
-- SELECT * FROM identity.users WHERE email = 'test.student@example.com';

-- Insert or update test student
INSERT INTO identity.users (email, password_hash, name, role, is_verified)
VALUES (
  'test.student@example.com',
  '$2a$10$YourHashedPasswordHere', -- Will be overwritten by proper hash below
  'Test Student',
  'STUDENT',
  true
)
ON CONFLICT (email) DO UPDATE
SET
  name = 'Test Student',
  role = 'STUDENT',
  is_verified = true,
  updated_at = now();

-- Get the user ID
-- You'll need this for the student record
-- SELECT id FROM identity.users WHERE email = 'test.student@example.com';

-- Create student profile if doesn't exist
-- Replace [USER_ID] with the actual UUID from above
INSERT INTO org.students (user_id, batch_id, enrollment_status, track)
VALUES (
  '[USER_ID]', -- Replace with actual user ID
  NULL, -- No batch assignment needed for testing
  'ACTIVE',
  'General Track'
)
ON CONFLICT (user_id) DO NOTHING;

-- Grant 10 coins for testing
UPDATE org.students
SET coins = 10
WHERE user_id = (SELECT id FROM identity.users WHERE email = 'test.student@example.com');

-- Verify creation
SELECT u.id, u.email, u.name, u.role, s.coins, s.track
FROM identity.users u
LEFT JOIN org.students s ON s.user_id = u.id
WHERE u.email = 'test.student@example.com';
