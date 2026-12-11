// Server-only lab workflow logic used by the /api/lab routes.
//
// Rules the desktop app relies on (see eye-care-desktop supabase/schema.sql):
//   * every write keeps branch_code = the job's branch (desktops pull per branch)
//   * updated_at is bumped by a DB trigger on UPDATE; inserts get now()
//   * JSON goes into text columns; event payloads are kept FLAT (string values)
//     so the desktop's history list can show them.
import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from './auth';
import supabase from './supabase';
import { canDo, type LabAction, type LabJob, type LabOrder, type LabStatus } from './lab';

export class LabError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export interface LabUser { id: string; name: string; role: string }

/** Session of an ADMIN user, or an error response. */
export async function requireLabUser(): Promise<LabUser | NextResponse> {
  const session = await getServerSession(authOptions);
  const u = session?.user as any;
  if (!u) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (u.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return { id: u.id, name: u.name || u.email || 'Lab', role: u.role };
}

export function errorResponse(e: unknown) {
  if (e instanceof LabError) return NextResponse.json({ error: e.message }, { status: e.status });
  const msg = e instanceof Error ? e.message : String(e);
  return NextResponse.json({ error: msg }, { status: 500 });
}

// ─── Input helpers ────────────────────────────────────────────
const str = (v: unknown, max = 500): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().slice(0, max);
  return s === '' ? null : s;
};
const requireStr = (v: unknown, what: string, max = 500) => {
  const s = str(v, max);
  if (!s) throw new LabError(`${what} is required.`);
  return s;
};
const isoDate = (v: unknown) => {
  const s = str(v, 10);
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new LabError(`Invalid date: ${s}`);
  return s;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface OrderLineInput {
  supplier_id?: string; supplier_name?: string; eye?: string; item_description?: string;
  quantity?: number | string; unit_cost?: number | string; supplier_ref?: string; expected_at?: string;
}

function parseOrderLines(lines: unknown, { needSupplier }: { needSupplier: boolean }) {
  if (!Array.isArray(lines) || lines.length === 0) throw new LabError('Add at least one lens / item line.');
  if (lines.length > 10) throw new LabError('Too many lines (max 10).');
  return (lines as OrderLineInput[]).map((l, i) => {
    const eye = str(l.eye, 4);
    if (!eye || !['RE', 'LE', 'BOTH'].includes(eye)) throw new LabError(`Line ${i + 1}: choose the eye (RE, LE or Both).`);
    const quantity = Math.round(Number(l.quantity ?? 1));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 20) throw new LabError(`Line ${i + 1}: quantity must be 1–20.`);
    const unit_cost = l.unit_cost === '' || l.unit_cost === undefined || l.unit_cost === null ? 0 : Number(l.unit_cost);
    if (!Number.isFinite(unit_cost) || unit_cost < 0) throw new LabError(`Line ${i + 1}: invalid cost.`);
    const supplier_id = str(l.supplier_id, 36);
    if (supplier_id && !UUID.test(supplier_id)) throw new LabError(`Line ${i + 1}: invalid supplier.`);
    const supplier_name = str(l.supplier_name, 120);
    if (needSupplier && !supplier_name) throw new LabError(`Line ${i + 1}: supplier is required.`);
    return {
      eye: eye as 'RE' | 'LE' | 'BOTH',
      item_description: requireStr(l.item_description, `Line ${i + 1}: lens / item description`, 200),
      quantity,
      unit_cost,
      supplier_id,
      supplier_name,
      supplier_ref: str(l.supplier_ref, 80),
      expected_at: isoDate(l.expected_at),
    };
  });
}

const describeLines = (lines: { eye: string; item_description: string; quantity: number }[]) =>
  lines.map(l => `${l.eye}: ${l.item_description}${l.quantity > 1 ? ` ×${l.quantity}` : ''}`).join('; ');

// ─── Data access ──────────────────────────────────────────────
export async function getJob(id: string): Promise<LabJob> {
  if (!UUID.test(id)) throw new LabError('Lab job not found', 404);
  const { data, error } = await supabase.from('lab_jobs').select('*').eq('id', id).eq('is_deleted', 0).maybeSingle();
  if (error) throw error;
  if (!data) throw new LabError('Lab job not found', 404);
  return data as LabJob;
}

async function getOrders(jobId: string): Promise<LabOrder[]> {
  const { data, error } = await supabase.from('lab_job_orders').select('*')
    .eq('lab_job_id', jobId).eq('is_deleted', 0).order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as LabOrder[];
}

/** Move the job only if it is still in `from`. Throws 409 if someone else moved it. */
async function claimTransition(job: LabJob, to: LabStatus, extra: Record<string, unknown> = {}) {
  const { data, error } = await supabase.from('lab_jobs')
    .update({ status: to, status_changed_at: new Date().toISOString(), ...extra })
    .eq('id', job.id).eq('status', job.status).select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new LabError('This job was just updated by someone else. Reload to see the latest status.', 409);
  }
}

async function addEvent(job: LabJob, user: LabUser, from: string | null, to: string, note: string | null, payload?: Record<string, string | number | null>) {
  const flat: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(payload ?? {})) if (v !== null && v !== undefined && v !== '') flat[k] = v;
  const { error } = await supabase.from('lab_job_events').insert({
    lab_job_id: job.id,
    branch_code: job.branch_code,
    from_status: from,
    to_status: to,
    note,
    payload: Object.keys(flat).length ? JSON.stringify(flat) : null,
    performed_by: user.name,
    performed_by_id: UUID.test(user.id) ? user.id : null,
  });
  if (error) throw error;
}

async function insertOrders(job: LabJob, user: LabUser, lines: ReturnType<typeof parseOrderLines>, extra: Partial<LabOrder> = {}) {
  const now = new Date().toISOString();
  const { error } = await supabase.from('lab_job_orders').insert(lines.map(l => ({
    lab_job_id: job.id,
    branch_code: job.branch_code,
    ...l,
    status: 'ORDERED',
    ordered_at: now,
    ordered_by: user.name,
    ...extra,
  })));
  if (error) throw error;
}

// ─── Actions ──────────────────────────────────────────────────
export async function runAction(jobId: string, action: LabAction, body: any, user: LabUser) {
  const job = await getJob(jobId);

  // The page sends the status it was showing; refuse if the job moved since.
  if (body?.expected_status && body.expected_status !== job.status) {
    throw new LabError(`This job is now "${job.status}". Reload to see the latest status.`, 409);
  }
  if (!canDo(job.status, action)) {
    throw new LabError(`"${action}" is not allowed while the job is ${job.status}.`);
  }
  const note = str(body?.note, 1000);

  switch (action) {
    case 'order': {
      const lines = parseOrderLines(body?.orders, { needSupplier: true });
      await claimTransition(job, 'ORDERED');
      await insertOrders(job, user, lines);
      await addEvent(job, user, job.status, 'ORDERED', note, {
        supplier: [...new Set(lines.map(l => l.supplier_name))].join(', '),
        supplier_ref: lines.map(l => l.supplier_ref).filter(Boolean).join(', ') || null,
        expected_at: lines.map(l => l.expected_at).filter(Boolean).sort()[0] ?? null,
        items: describeLines(lines),
      });
      break;
    }

    case 'use_stock': {
      const lines = parseOrderLines(body?.orders, { needSupplier: false });
      const now = new Date().toISOString();
      await claimTransition(job, 'RECEIVED');
      await insertOrders(job, user, lines.map(l => ({ ...l, supplier_id: null, supplier_name: 'Lab stock', unit_cost: l.unit_cost })), {
        status: 'RECEIVED', received_at: now, received_by: user.name, qc_result: 'PASS',
      } as Partial<LabOrder>);
      await addEvent(job, user, job.status, 'RECEIVED', note, { source: 'Lab stock', items: describeLines(lines) });
      break;
    }

    case 'receive': {
      const orders = await getOrders(job.id);
      const waiting = orders.filter(o => o.status === 'ORDERED');
      if (waiting.length === 0) throw new LabError('No orders are waiting for delivery.');
      const results: { order_id: string; received?: boolean; qc_result?: string; qc_notes?: string; return_reason?: string }[] =
        Array.isArray(body?.results) ? body.results : [];
      const byId = new Map(results.map(r => [r.order_id, r]));

      const received = waiting.filter(o => byId.get(o.id)?.received);
      if (received.length === 0) throw new LabError('Tick at least one order that arrived.');
      const checked = received.map(o => {
        const r = byId.get(o.id)!;
        if (r.qc_result !== 'PASS' && r.qc_result !== 'FAIL') throw new LabError(`Mark "${o.item_description}" as OK or Faulty.`);
        const return_reason = r.qc_result === 'FAIL' ? requireStr(r.return_reason, `Fault / return reason for "${o.item_description}"`) : null;
        return { order: o, qc_result: r.qc_result, qc_notes: str(r.qc_notes), return_reason };
      });

      const failed = checked.filter(c => c.qc_result === 'FAIL');
      const stillWaiting = waiting.length - received.length;
      const next: LabStatus = failed.length > 0 ? 'RETURNED' : stillWaiting > 0 ? 'ORDERED' : 'RECEIVED';

      if (next !== job.status) await claimTransition(job, next);
      const now = new Date().toISOString();
      for (const c of checked) {
        const { error } = await supabase.from('lab_job_orders').update({
          status: c.qc_result === 'FAIL' ? 'RETURNED' : 'RECEIVED',
          received_at: now, received_by: user.name,
          qc_result: c.qc_result, qc_notes: c.qc_notes,
          ...(c.qc_result === 'FAIL' ? { return_reason: c.return_reason, returned_at: now, returned_by: user.name } : {}),
        }).eq('id', c.order.id).eq('status', 'ORDERED');
        if (error) throw error;
      }
      await addEvent(job, user, job.status, next, note, {
        received: describeLines(checked.filter(c => c.qc_result === 'PASS').map(c => ({ eye: c.order.eye || '', item_description: c.order.item_description || '', quantity: c.order.quantity }))) || null,
        returned: failed.map(f => `${f.order.eye}: ${f.order.item_description} (${f.return_reason})`).join('; ') || null,
        still_waiting: stillWaiting > 0 ? String(stillWaiting) : null,
      });
      break;
    }

    case 'start': {
      const technician = requireStr(body?.technician, 'Technician', 80);
      const frame = str(body?.frame_details, 300);
      await claimTransition(job, 'IN_PROGRESS', frame ? { frame_details: frame } : {});
      await addEvent(job, user, job.status, 'IN_PROGRESS', note, { technician, frame });
      break;
    }

    case 'complete': {
      const checks = body?.checks ?? {};
      const required = ['power', 'axis', 'pd', 'fitting', 'finish'];
      const missing = required.filter(k => !checks[k]);
      if (missing.length) throw new LabError('Tick every final check before completing.');
      const completed_by = requireStr(body?.completed_by, 'Checked by', 80);
      await claimTransition(job, 'COMPLETED', { completed_at: new Date().toISOString() });
      await addEvent(job, user, job.status, 'COMPLETED', note, {
        final_check: 'Power, Axis, PD, Fitting height, Finish OK',
        checked_by: completed_by,
      });
      break;
    }

    case 'reorder': {
      const reason = requireStr(body?.reason, 'Reason', 300);
      const lines = parseOrderLines(body?.orders, { needSupplier: true });
      await claimTransition(job, 'ORDERED');
      await insertOrders(job, user, lines);
      await addEvent(job, user, job.status, 'ORDERED', note ?? reason, {
        reason, supplier: [...new Set(lines.map(l => l.supplier_name))].join(', '), items: describeLines(lines),
      });
      break;
    }

    case 'hold': {
      const reason = requireStr(body?.reason, 'Reason', 300);
      await claimTransition(job, 'ON_HOLD');
      await addEvent(job, user, job.status, 'ON_HOLD', reason);
      break;
    }

    case 'resume': {
      // Back to the status the job had before it was put on hold
      const { data, error } = await supabase.from('lab_job_events').select('from_status')
        .eq('lab_job_id', job.id).eq('to_status', 'ON_HOLD').order('created_at', { ascending: false }).limit(1);
      if (error) throw error;
      const prev = (data?.[0]?.from_status as LabStatus) || 'PENDING';
      const target: LabStatus = ['ON_HOLD', 'CANCELLED', 'COLLECTED'].includes(prev) ? 'PENDING' : prev;
      await claimTransition(job, target);
      await addEvent(job, user, 'ON_HOLD', target, note);
      break;
    }

    case 'cancel': {
      const reason = requireStr(body?.reason, 'Reason', 300);
      await claimTransition(job, 'CANCELLED');
      const { error } = await supabase.from('lab_job_orders').update({ status: 'CANCELLED' })
        .eq('lab_job_id', job.id).eq('status', 'ORDERED');
      if (error) throw error;
      await addEvent(job, user, job.status, 'CANCELLED', reason);
      break;
    }

    case 'note': {
      if (!note) throw new LabError('Write a note first.');
      await addEvent(job, user, job.status, job.status, note);
      break;
    }

    default:
      throw new LabError('Unknown action');
  }

  return getJobDetail(job.id);
}

export async function getJobDetail(id: string) {
  const job = await getJob(id);
  const [orders, events, invoice, items] = await Promise.all([
    getOrders(id),
    supabase.from('lab_job_events').select('*').eq('lab_job_id', id).eq('is_deleted', 0).order('created_at', { ascending: true }),
    supabase.from('invoices').select('invoice_no, invoice_date, issued_by, payable_amount, due_balance').eq('id', job.invoice_id).maybeSingle(),
    supabase.from('invoice_items').select('name, item_code, quantity').eq('invoice_id', job.invoice_id).eq('is_deleted', 0),
  ]);
  if (events.error) throw events.error;
  return {
    job,
    orders,
    events: events.data ?? [],
    invoice: invoice.data ?? null,
    invoice_items: items.data ?? [],
  };
}
