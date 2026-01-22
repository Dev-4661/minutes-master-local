-- ============================================================================
-- MINUTESMASTER - DATABASE MIGRATION
-- Add owner_name and owner_email columns to action_items table
-- ============================================================================
-- Run this SQL in pgAdmin on the 'minutesmaster' database
-- ============================================================================

-- Add owner_name column (for storing owner name directly)
ALTER TABLE action_items 
ADD COLUMN IF NOT EXISTS owner_name VARCHAR(255);

-- Add owner_email column (for storing owner email directly)
ALTER TABLE action_items 
ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255);

-- Verify the columns were added
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'action_items' 
ORDER BY ordinal_position;

-- ============================================================================
-- DONE! The action_items table now supports storing owner name and email
-- directly, without requiring the owner to be a registered user.
-- ============================================================================
