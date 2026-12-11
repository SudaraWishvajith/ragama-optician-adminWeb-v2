-- Admin-entered wholesale / cost prices per invoice, used by the
-- Invoice Profit page. Kept apart from items.cost_price (stock cost),
-- so editing these never changes inventory values.
CREATE TABLE IF NOT EXISTS invoice_costs (
  invoice_id  UUID PRIMARY KEY REFERENCES invoices(id) ON DELETE CASCADE,
  lens_cost   NUMERIC(12,2) CHECK (lens_cost  IS NULL OR lens_cost  >= 0),
  frame_cost  NUMERIC(12,2) CHECK (frame_cost IS NULL OR frame_cost >= 0),
  notes       TEXT NOT NULL DEFAULT '',
  updated_by  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Only the server (service role key) reads and writes this table.
ALTER TABLE invoice_costs ENABLE ROW LEVEL SECURITY;

-- Reload schema cache so the API sees the new table right away
NOTIFY pgrst, 'reload schema';
