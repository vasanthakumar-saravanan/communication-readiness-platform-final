-- Drop legacy coins columns from org.students table.
-- The authoritative coin system uses credit.credit_accounts + credit.credit_transactions.
-- All coin operations go through CreditService via coinService.ts.
-- The org.students.coins column was a duplicate system that caused data inconsistency.

-- Remove the duplicate columns
ALTER TABLE org.students DROP COLUMN IF EXISTS coins;
ALTER TABLE org.students DROP COLUMN IF EXISTS zero_coins_at;
