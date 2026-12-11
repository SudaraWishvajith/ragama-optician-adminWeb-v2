-- 1. Add location to finance_entries
ALTER TABLE finance_entries ADD COLUMN IF NOT EXISTS location TEXT DEFAULT '';

-- 2. Create dropdown_options table so it can sync from desktop (if it doesn't exist)
CREATE TABLE IF NOT EXISTS dropdown_options (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category    TEXT NOT NULL,
  value       TEXT NOT NULL,
  sort_order  INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  synced_at   TIMESTAMPTZ,
  is_deleted  BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(category, value)
);

-- 3. If dropdown_options ALREADY existed previously, ensure the columns exist!
ALTER TABLE dropdown_options ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;
ALTER TABLE dropdown_options ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE dropdown_options ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE dropdown_options ADD COLUMN IF NOT EXISTS synced_at TIMESTAMPTZ;
ALTER TABLE dropdown_options ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE dropdown_options ENABLE ROW LEVEL SECURITY;

-- Force schema reload
NOTIFY pgrst, 'reload schema';
