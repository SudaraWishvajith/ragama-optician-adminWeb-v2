-- ============================================================
-- EyeCare Manager — Supabase Schema Migration
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- ── Branches ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS branches (
  id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name  TEXT NOT NULL,
  code  TEXT UNIQUE NOT NULL
);

-- Seed 2 branches
INSERT INTO branches (name, code) VALUES
  ('Main Branch', 'MAIN'),
  ('Branch 2',    'BR2')
ON CONFLICT (code) DO NOTHING;

-- ── Per-branch stock ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS branch_stock (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id    UUID NOT NULL REFERENCES items(item_id) ON DELETE CASCADE,
  branch_id  UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  stock      INTEGER NOT NULL DEFAULT 0,
  UNIQUE(item_id, branch_id)
);

-- ── Suppliers ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS suppliers (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  contact    TEXT NOT NULL DEFAULT '',
  email      TEXT NOT NULL DEFAULT '',
  address    TEXT NOT NULL DEFAULT '',
  notes      TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

-- Add supplier_id FK to items if not already present
ALTER TABLE items ADD COLUMN IF NOT EXISTS supplier_id UUID REFERENCES suppliers(id);

-- ── Sales ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sales (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id      UUID REFERENCES items(item_id),
  item_name    TEXT NOT NULL,
  branch_id    UUID REFERENCES branches(id),
  quantity     INTEGER NOT NULL CHECK(quantity > 0),
  cost_price   NUMERIC(12,2) NOT NULL DEFAULT 0,
  sale_price   NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount     NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  sold_by      TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Purchase Orders ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS purchase_orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id     UUID REFERENCES suppliers(id),
  supplier_name   TEXT NOT NULL DEFAULT '',
  invoice_number  TEXT NOT NULL DEFAULT '',
  purchase_date   DATE NOT NULL,
  total_amount    NUMERIC(12,2) NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'RECEIVED'
                    CHECK(status IN ('PENDING','RECEIVED','PARTIAL')),
  notes           TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  item_name         TEXT NOT NULL,
  quantity          INTEGER NOT NULL CHECK(quantity > 0),
  unit_cost         NUMERIC(12,2) NOT NULL DEFAULT 0,
  subtotal          NUMERIC(12,2) NOT NULL DEFAULT 0
);

-- ── Finance Entries ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS finance_entries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type        TEXT NOT NULL CHECK(type IN ('INCOME','EXPENSE')),
  category    TEXT NOT NULL,
  amount      NUMERIC(12,2) NOT NULL CHECK(amount >= 0),
  description TEXT NOT NULL DEFAULT '',
  date        DATE NOT NULL,
  recorded_by TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Foot Count ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS foot_counts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date        DATE UNIQUE NOT NULL,
  count       INTEGER NOT NULL DEFAULT 0 CHECK(count >= 0),
  notes       TEXT NOT NULL DEFAULT '',
  recorded_by TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Returned Products ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS returned_products (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id     UUID REFERENCES items(item_id),
  item_name   TEXT NOT NULL,
  quantity    INTEGER NOT NULL CHECK(quantity > 0),
  reason      TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'PENDING'
                CHECK(status IN ('PENDING','RESTOCKED','DISCARDED')),
  returned_by TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Indexes ──────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_items_name         ON items(name);
CREATE INDEX IF NOT EXISTS idx_items_item_code    ON items(item_code);
CREATE INDEX IF NOT EXISTS idx_items_category     ON items(category);
CREATE INDEX IF NOT EXISTS idx_items_supplier     ON items(supplier_id);
CREATE INDEX IF NOT EXISTS idx_branch_stock_item  ON branch_stock(item_id);
CREATE INDEX IF NOT EXISTS idx_sales_created      ON sales(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_branch       ON sales(branch_id);
CREATE INDEX IF NOT EXISTS idx_finance_date       ON finance_entries(date DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_date     ON purchase_orders(purchase_date DESC);

-- ── RLS Policies ─────────────────────────────────────────────
-- The Next.js server uses SERVICE_ROLE_KEY so RLS is bypassed.
-- Enable RLS anyway as a safety measure (service role bypasses it).
ALTER TABLE branches           ENABLE ROW LEVEL SECURITY;
ALTER TABLE branch_stock       ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales              ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders    ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_entries    ENABLE ROW LEVEL SECURITY;
ALTER TABLE foot_counts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE returned_products  ENABLE ROW LEVEL SECURITY;

-- ── RPC Functions (atomic stock operations) ───────────────────
-- Called by the desktop app invoiceService via supabase.rpc()

CREATE OR REPLACE FUNCTION deduct_item_stock(p_item_id UUID, p_quantity INT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE items
  SET stock = GREATEST(0, stock - p_quantity),
      updated_at = NOW()
  WHERE item_id = p_item_id;
END;
$$;

CREATE OR REPLACE FUNCTION decrement_branch_stock(p_item_id UUID, p_branch_id UUID, p_qty INT)
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE branch_stock
  SET stock = GREATEST(0, stock - p_qty)
  WHERE item_id = p_item_id AND branch_id = p_branch_id;
END;
$$;
