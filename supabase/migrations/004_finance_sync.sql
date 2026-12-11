-- Add missing columns to finance_entries for desktop sync compatibility
ALTER TABLE finance_entries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE finance_entries ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE finance_entries ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ;
