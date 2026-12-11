import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';
import { loadInvoiceProfit, isMissingTable } from '@/lib/invoiceProfit';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MISSING_TABLE_MSG =
  'The invoice_costs table does not exist yet. Run supabase/migrations/007_invoice_costs.sql in the Supabase SQL editor.';

async function admin() {
  const session = await getServerSession(authOptions);
  const u = session?.user as any;
  return u?.role === 'ADMIN' ? u : null;
}

/** GET ?from=yyyy-MM-dd&to=yyyy-MM-dd&branch=CODE|ALL */
export async function GET(req: NextRequest) {
  try {
    if (!(await admin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const sp = new URL(req.url).searchParams;
    const from = sp.get('from') || format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const to = sp.get('to') || format(endOfMonth(new Date()), 'yyyy-MM-dd');
    if (!DATE.test(from) || !DATE.test(to)) {
      return NextResponse.json({ error: 'Dates must be yyyy-MM-dd.' }, { status: 400 });
    }

    const data = await loadInvoiceProfit(supabase, { from, to, branch: sp.get('branch') });
    return NextResponse.json({ from, to, ...data });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

const cost = (v: unknown): number | null | 'bad' => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 1e10 ? Math.round(n * 100) / 100 : 'bad';
};

/** PUT { invoice_id, lens_cost, frame_cost, notes } — empty costs clear the entry. */
export async function PUT(req: NextRequest) {
  try {
    const user = await admin();
    if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const invoiceId = String(body.invoice_id || '');
    const lens = cost(body.lens_cost);
    const frame = cost(body.frame_cost);
    const notes = String(body.notes ?? '').slice(0, 500);
    if (!invoiceId) return NextResponse.json({ error: 'invoice_id is required.' }, { status: 400 });
    if (lens === 'bad' || frame === 'bad') {
      return NextResponse.json({ error: 'Cost prices must be positive numbers.' }, { status: 400 });
    }

    const { data: inv } = await supabase.from('invoices').select('id').eq('id', invoiceId).maybeSingle();
    if (!inv) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });

    const { error } = lens === null && frame === null && !notes
      ? await supabase.from('invoice_costs').delete().eq('invoice_id', invoiceId)
      : await supabase.from('invoice_costs').upsert({
          invoice_id: invoiceId,
          lens_cost: lens,
          frame_cost: frame,
          notes,
          updated_by: user.name || user.email || '',
          updated_at: new Date().toISOString(),
        }, { onConflict: 'invoice_id' });

    if (error) {
      if (isMissingTable(error)) return NextResponse.json({ error: MISSING_TABLE_MSG }, { status: 503 });
      throw error;
    }
    return NextResponse.json({ invoice_id: invoiceId, lens_cost: lens, frame_cost: frame, notes });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
