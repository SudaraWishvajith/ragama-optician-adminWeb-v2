// Invoice profit: retail prices come from invoice lines; cost prices are
// entered by the admin per invoice (table invoice_costs), never from stock.
import type { SupabaseClient } from '@supabase/supabase-js';

export interface ProfitRow {
  invoice_id: string;
  date: string;          // invoice_date, yyyy-MM-dd
  invoice_no: string;
  job_no: string | null;
  branch_code: string | null;
  lens_name: string;     // '' when the invoice has no lens
  frame_name: string;    // '' when the invoice has no frame
  lens_retail: number;
  frame_retail: number;
  other_retail: number;  // accessories etc. — shown, not part of profit
  lens_cost: number | null;   // null = not entered yet
  frame_cost: number | null;
  notes: string;
}

export interface InvoiceLine {
  invoice_id: string;
  item_id: string | null;
  item_code: string | null;
  name: string | null;
  total_amount: number | null;
}

type Kind = 'lens' | 'frame' | 'other';

const LENS_CATEGORIES = ['lenses', 'contact lenses'];
const FRAME_CATEGORIES = ['frames', 'sunglasses'];

/** Lens or frame? Custom lenses have no stock item, only code LENS-CUSTOM. */
export function classifyLine(line: InvoiceLine, category: string | undefined): Kind {
  const cat = (category || '').toLowerCase();
  const code = (line.item_code || '').toUpperCase();
  if (LENS_CATEGORIES.includes(cat) || code.startsWith('LENS')) return 'lens';
  if (FRAME_CATEGORIES.includes(cat) || code.startsWith('FR-')) return 'frame';
  // Typed-in lines with no stock item: fall back to the name.
  if (!cat) {
    const name = (line.name || '').toLowerCase();
    if (/\bframe/.test(name)) return 'frame';
    if (/\blen[sz]/.test(name)) return 'lens';
  }
  return 'other';
}

/** "A", "A", "B" → "A ×2 + B" */
function joinNames(names: string[]) {
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  return [...counts].map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)).join(' + ');
}

/** Retail of the lines in scope; profit only once every needed cost is entered. */
export function profitOf(r: Pick<ProfitRow, 'lens_retail' | 'frame_retail' | 'lens_cost' | 'frame_cost' | 'lens_name' | 'frame_name'>) {
  const needLens = !!r.lens_name;
  const needFrame = !!r.frame_name;
  const complete = (!needLens || r.lens_cost !== null) && (!needFrame || r.frame_cost !== null) && (needLens || needFrame);
  const retail = r.lens_retail + r.frame_retail;
  const cost = (r.lens_cost ?? 0) + (r.frame_cost ?? 0);
  return { retail, cost, profit: complete ? retail - cost : null, complete };
}

const CHUNK = 200;   // ids per .in() filter, keeps URLs short
const PAGE = 1000;   // PostgREST default max rows per request

async function fetchAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

async function inChunks<T>(ids: string[], run: (chunk: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) out.push(...(await run(ids.slice(i, i + CHUNK))));
  return out;
}

/** True when the invoice_costs migration has not been run yet. */
export const isMissingTable = (e: any) => {
  const msg: string = e?.message || '';
  return e?.code === '42P01' || e?.code === 'PGRST205'
    || (msg.includes('invoice_costs') && /does not exist|schema cache/.test(msg));
};

export async function loadInvoiceProfit(
  db: SupabaseClient,
  { from, to, branch }: { from: string; to: string; branch?: string | null },
): Promise<{ rows: ProfitRow[]; branches: string[]; costsTableMissing: boolean }> {
  const invoices = await fetchAll<any>((a, b) => {
    let q = db
      .from('invoices')
      .select('id, invoice_no, job_no, invoice_date, branch_code')
      .eq('is_deleted', 0)
      .gte('invoice_date', from)
      .lte('invoice_date', to)
      .order('invoice_date', { ascending: true })
      .order('invoice_no', { ascending: true })
      .range(a, b);
    if (branch && branch !== 'ALL') q = q.eq('branch_code', branch);
    return q;
  });

  const ids = invoices.map(i => i.id);

  const lines = await inChunks<InvoiceLine>(ids, chunk =>
    fetchAll<InvoiceLine>((a, b) =>
      db.from('invoice_items')
        .select('invoice_id, item_id, item_code, name, total_amount')
        .in('invoice_id', chunk)
        .eq('is_deleted', 0)
        .range(a, b)));

  const itemIds = [...new Set(lines.map(l => l.item_id).filter((x): x is string => !!x))];
  const catalog = await inChunks<{ item_id: string; category: string }>(itemIds, async chunk => {
    const { data, error } = await db.from('items').select('item_id, category').in('item_id', chunk);
    if (error) throw error;
    return data ?? [];
  });
  const categoryOf = new Map(catalog.map(c => [c.item_id, c.category]));

  let costsTableMissing = false;
  let costs: any[] = [];
  try {
    costs = await inChunks<any>(ids, async chunk => {
      const { data, error } = await db.from('invoice_costs').select('invoice_id, lens_cost, frame_cost, notes').in('invoice_id', chunk);
      if (error) throw error;
      return data ?? [];
    });
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    costsTableMissing = true;
  }
  const costOf = new Map(costs.map(c => [c.invoice_id, c]));

  const byInvoice = new Map<string, { lens: string[]; frame: string[]; lens_retail: number; frame_retail: number; other_retail: number }>();
  for (const l of lines) {
    const g = byInvoice.get(l.invoice_id) ?? { lens: [], frame: [], lens_retail: 0, frame_retail: 0, other_retail: 0 };
    const amount = Number(l.total_amount) || 0;
    const kind = classifyLine(l, l.item_id ? categoryOf.get(l.item_id) : undefined);
    if (kind === 'lens') { g.lens.push(l.name || 'Lens'); g.lens_retail += amount; }
    else if (kind === 'frame') { g.frame.push(l.name || 'Frame'); g.frame_retail += amount; }
    else g.other_retail += amount;
    byInvoice.set(l.invoice_id, g);
  }

  const num = (v: any) => (v === null || v === undefined ? null : Number(v));
  const rows: ProfitRow[] = invoices.map(inv => {
    const g = byInvoice.get(inv.id);
    const c = costOf.get(inv.id);
    return {
      invoice_id: inv.id,
      date: inv.invoice_date,
      invoice_no: inv.invoice_no,
      job_no: inv.job_no,
      branch_code: inv.branch_code,
      lens_name: g ? joinNames(g.lens) : '',
      frame_name: g ? joinNames(g.frame) : '',
      lens_retail: g?.lens_retail ?? 0,
      frame_retail: g?.frame_retail ?? 0,
      other_retail: g?.other_retail ?? 0,
      lens_cost: num(c?.lens_cost),
      frame_cost: num(c?.frame_cost),
      notes: c?.notes ?? '',
    };
  });

  const { data: br } = await db.from('invoices').select('branch_code').eq('is_deleted', 0).not('branch_code', 'is', null).limit(PAGE);
  const branches = [...new Set((br ?? []).map((b: any) => b.branch_code as string).filter(Boolean))].sort();

  return { rows, branches, costsTableMissing };
}

/** Totals over rows; profit totals only count invoices with all costs entered. */
export function summarize(rows: ProfitRow[]) {
  let retail = 0, cost = 0, profit = 0, complete = 0, completeRetail = 0;
  for (const r of rows) {
    const p = profitOf(r);
    retail += p.retail;
    cost += p.cost;
    if (p.profit !== null) { profit += p.profit; complete++; completeRetail += p.retail; }
  }
  const relevant = rows.filter(r => r.lens_name || r.frame_name).length;
  return { invoices: rows.length, relevant, complete, pending: relevant - complete, retail, cost, profit, margin: completeRetail > 0 ? (profit / completeRetail) * 100 : null };
}
