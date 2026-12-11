-- ============================================================
-- EyeCare Manager — Staff Table Migration
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

CREATE TABLE IF NOT EXISTS staff (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reg_no              TEXT UNIQUE,
  reg_date            DATE,
  status              TEXT NOT NULL DEFAULT 'Active',        -- Active | Deactivated
  epf_or_casual       TEXT,                                  -- EPF | Casual
  epf_no              TEXT,
  full_name           TEXT NOT NULL,
  short_name          TEXT,
  address             TEXT,
  id_no               TEXT,
  contact_no          TEXT,
  civil_status        TEXT,                                  -- Married | Unmarried
  sex                 TEXT,                                  -- Male | Female | Other
  staff_group         TEXT,                                  -- Executive Staff | Office Staff | …
  pay_sheet_order_no  TEXT,
  designation         TEXT,
  basic_salary        NUMERIC(12,2) NOT NULL DEFAULT 0,
  incentive           NUMERIC(12,2) NOT NULL DEFAULT 0,
  budgetary_allowance NUMERIC(12,2) NOT NULL DEFAULT 0,
  allowance           NUMERIC(12,2) NOT NULL DEFAULT 0,
  target_allowance    NUMERIC(12,2) NOT NULL DEFAULT 0,
  outdoor_commission  NUMERIC(12,2) NOT NULL DEFAULT 0,
  other               NUMERIC(12,2) NOT NULL DEFAULT 0,
  ot_rate             NUMERIC(12,2) NOT NULL DEFAULT 0,
  pay_mode            TEXT NOT NULL DEFAULT 'Cash',          -- Cash | Cheque | Bank Transfer
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted          BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_staff_full_name ON staff(full_name);
CREATE INDEX IF NOT EXISTS idx_staff_reg_no    ON staff(reg_no);
CREATE INDEX IF NOT EXISTS idx_staff_group     ON staff(staff_group);

ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
