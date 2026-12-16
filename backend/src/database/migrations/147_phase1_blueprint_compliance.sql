-- Phase 1 Blueprint Migration: Add must_change_password, student metadata, and trainer capacity limits
-- This migration aligns the schema with PROJECT_BLUEPRINT.md requirements for production deployment

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- PART 1: Password Change Enforcement (GAP-02)
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- Add must_change_password flag to enforce password change on first login
-- Set to TRUE for bulk-imported accounts with common initial passwords
ALTER TABLE identity.users
ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

-- Index for filtering users requiring password change (performance optimization)
CREATE INDEX IF NOT EXISTS idx_users_must_change_pwd
ON identity.users(must_change_password)
WHERE must_change_password = TRUE;

-- Add password_changed_at timestamp for auditing
ALTER TABLE identity.users
ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

COMMENT ON COLUMN identity.users.must_change_password IS
  'TRUE if user must change password on next login (e.g., bulk-imported with common password)';
COMMENT ON COLUMN identity.users.password_changed_at IS
  'Timestamp of last password change for audit trail';

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- PART 2: Student Metadata Tracking (HOPE/PEP Cohort Details)
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- Add HOPE/PEP-specific metadata fields to org.students
-- These fields support the 3-cohort model (HOPE Elite, HOPE Non-Elite, 21 PEP Domains)
ALTER TABLE org.students
ADD COLUMN IF NOT EXISTS dsa_level VARCHAR(50);  -- DSA Level 1-5 for HOPE students

ALTER TABLE org.students
ADD COLUMN IF NOT EXISTS pep_domain VARCHAR(255); -- PEP domain specialization (e.g., 'Cybersecurity', 'Cloud & DevOps')

ALTER TABLE org.students
ADD COLUMN IF NOT EXISTS training_venue VARCHAR(255); -- Training location (e.g., 'Main Block', 'CSE Block')

ALTER TABLE org.students
ADD COLUMN IF NOT EXISTS lunch_timing VARCHAR(100); -- Lunch slot (e.g., '12:00-12:30', '12:30-1:00')

ALTER TABLE org.students
ADD COLUMN IF NOT EXISTS training_dates VARCHAR(255); -- Training schedule (e.g., '01-Feb to 25-Feb-2025')

ALTER TABLE org.students
ADD COLUMN IF NOT EXISTS batch_name VARCHAR(100); -- Batch identifier (e.g., 'HOPE Elite', 'HOPE Batch 2', 'PEP Slot 2')

ALTER TABLE org.students
ADD COLUMN IF NOT EXISTS slot_number VARCHAR(50); -- Training slot (e.g., 'Slot 1', 'Slot 2')

COMMENT ON COLUMN org.students.dsa_level IS
  'DSA proficiency level (1-5) for HOPE students; NULL for PEP/Department students';
COMMENT ON COLUMN org.students.pep_domain IS
  'PEP domain specialization (one of 21 domains); NULL for HOPE/Department students';
COMMENT ON COLUMN org.students.training_venue IS
  'Physical training location on campus';
COMMENT ON COLUMN org.students.lunch_timing IS
  'Assigned lunch break slot to manage cafeteria capacity';
COMMENT ON COLUMN org.students.training_dates IS
  'Training period date range';

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- PART 3: Trainer Capacity Limits (GAP-04)
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- Add max_students_limit to enforce trainer capacity caps (30 students per PEP trainer)
ALTER TABLE org.trainer_subdivision_assignments
ADD COLUMN IF NOT EXISTS max_students_limit INT DEFAULT 30;

-- Add current_students_count for denormalized student count tracking
ALTER TABLE org.trainer_subdivision_assignments
ADD COLUMN IF NOT EXISTS current_students_count INT DEFAULT 0;

-- Check constraint: current count cannot exceed max limit
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_trainer_capacity'
  ) THEN
    ALTER TABLE org.trainer_subdivision_assignments
    ADD CONSTRAINT chk_trainer_capacity
    CHECK (current_students_count <= max_students_limit);
  END IF;
END $$;

COMMENT ON COLUMN org.trainer_subdivision_assignments.max_students_limit IS
  'Maximum number of students this trainer can handle (default 30 for PEP domains)';
COMMENT ON COLUMN org.trainer_subdivision_assignments.current_students_count IS
  'Current number of students assigned to this trainer; updated via trigger or application logic';

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- PART 4: Trainer Tenure Enhancement
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- Add max_students_limit to org.trainer_tenures as well (newer tenure tracking table)
ALTER TABLE org.trainer_tenures
ADD COLUMN IF NOT EXISTS max_students_limit INT DEFAULT 30;

ALTER TABLE org.trainer_tenures
ADD COLUMN IF NOT EXISTS current_students_count INT DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_trainer_tenure_capacity'
  ) THEN
    ALTER TABLE org.trainer_tenures
    ADD CONSTRAINT chk_trainer_tenure_capacity
    CHECK (current_students_count <= max_students_limit);
  END IF;
END $$;

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- PART 5: Indexes for Performance
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- Index on dsa_level for HOPE student queries
CREATE INDEX IF NOT EXISTS idx_students_dsa_level
ON org.students(dsa_level)
WHERE dsa_level IS NOT NULL;

-- Index on pep_domain for PEP student queries
CREATE INDEX IF NOT EXISTS idx_students_pep_domain
ON org.students(pep_domain)
WHERE pep_domain IS NOT NULL;

-- Index on batch_name for batch-based filtering
CREATE INDEX IF NOT EXISTS idx_students_batch_name
ON org.students(batch_name)
WHERE batch_name IS NOT NULL;

-- Composite index for trainer capacity queries
CREATE INDEX IF NOT EXISTS idx_trainer_assignments_capacity
ON org.trainer_subdivision_assignments(trainer_user_id, current_students_count, max_students_limit);

CREATE INDEX IF NOT EXISTS idx_trainer_tenures_capacity
ON org.trainer_tenures(trainer_email, current_students_count, max_students_limit);

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- PART 6: Helper Function for Trainer Capacity Enforcement
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- Function to check if trainer has capacity for more students
-- Note: org.trainer_subdivision_assignments uses trainer_user_id, not trainer_id
CREATE OR REPLACE FUNCTION check_trainer_capacity(
  p_trainer_user_id UUID,
  p_students_to_add INT DEFAULT 1
) RETURNS BOOLEAN AS $$
DECLARE
  v_current_count INT;
  v_max_limit INT;
BEGIN
  SELECT current_students_count, max_students_limit
  INTO v_current_count, v_max_limit
  FROM org.trainer_subdivision_assignments
  WHERE trainer_user_id = p_trainer_user_id AND is_active = TRUE
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    -- No assignment record found, assume capacity available
    RETURN TRUE;
  END IF;

  RETURN (v_current_count + p_students_to_add) <= v_max_limit;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION check_trainer_capacity(UUID, INT) IS
  'Returns TRUE if trainer has capacity for additional students; FALSE if at/over limit';

-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
-- END OF MIGRATION
-- ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

-- Verification queries (run after migration):
-- SELECT COUNT(*) FROM identity.users WHERE must_change_password = TRUE;
-- SELECT COUNT(*) FROM org.students WHERE dsa_level IS NOT NULL;
-- SELECT COUNT(*) FROM org.students WHERE pep_domain IS NOT NULL;
-- SELECT trainer_id, current_students_count, max_students_limit
-- FROM org.trainer_subdivision_assignments
-- WHERE current_students_count > 0;
