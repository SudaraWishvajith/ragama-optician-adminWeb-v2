// Lab workflow: statuses, labels and the allowed actions.
// Shared by the API routes and the pages. Keep the status list in step with
// the CHECK on public.lab_jobs.status (eye-care-desktop/supabase/schema.sql)
// and with the desktop's src/utils/labStatus.jsx.

export type LabStatus =
  | 'PENDING' | 'ORDERED' | 'RECEIVED' | 'RETURNED' | 'IN_PROGRESS'
  | 'COMPLETED' | 'COLLECTED' | 'ON_HOLD' | 'CANCELLED';

export type OrderStatus = 'ORDERED' | 'RECEIVED' | 'RETURNED' | 'CANCELLED';
export type Eye = 'RE' | 'LE' | 'BOTH';

export interface LabJob {
  id: string;
  invoice_id: string;
  invoice_no: string | null;
  job_no: string | null;
  prescription_id: string | null;
  patient_id: string | null;
  patient_name: string | null;
  patient_phone: string | null;
  branch_code: string;
  status: LabStatus;
  priority: 'NORMAL' | 'URGENT';
  due_date: string | null;
  rx_snapshot: string | null;
  lens_type: string | null;
  brand: string | null;
  coating: string | null;
  tint: string | null;
  design: string | null;
  frame_details: string | null;
  lab_notes: string | null;
  requested_by: string | null;
  status_changed_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LabOrder {
  id: string;
  lab_job_id: string;
  supplier_id: string | null;
  supplier_name: string | null;
  eye: Eye | null;
  item_description: string | null;
  quantity: number;
  unit_cost: number | null;
  supplier_ref: string | null;
  status: OrderStatus;
  ordered_at: string | null;
  expected_at: string | null;
  ordered_by: string | null;
  received_at: string | null;
  received_by: string | null;
  qc_result: 'PASS' | 'FAIL' | null;
  qc_notes: string | null;
  return_reason: string | null;
  returned_at: string | null;
  returned_by: string | null;
  created_at: string;
}

export interface LabEvent {
  id: string;
  lab_job_id: string;
  from_status: string | null;
  to_status: string;
  note: string | null;
  payload: string | null;
  performed_by: string | null;
  created_at: string;
}

export const STATUS_INFO: Record<LabStatus, { label: string; badge: string; icon: string }> = {
  PENDING:     { label: 'New / Pending',        badge: 'badge-muted',   icon: '⏳' },
  ORDERED:     { label: 'Ordered from supplier', badge: 'badge-info',    icon: '📦' },
  RECEIVED:    { label: 'Goods received',        badge: 'badge-info',    icon: '📥' },
  RETURNED:    { label: 'Returned to supplier',  badge: 'badge-danger',  icon: '↩️' },
  IN_PROGRESS: { label: 'In production',         badge: 'badge-warning', icon: '🛠️' },
  COMPLETED:   { label: 'Completed',             badge: 'badge-success', icon: '✅' },
  COLLECTED:   { label: 'Collected',             badge: 'badge-muted',   icon: '🤝' },
  ON_HOLD:     { label: 'On hold',               badge: 'badge-warning', icon: '⏸️' },
  CANCELLED:   { label: 'Cancelled',             badge: 'badge-danger',  icon: '✖' },
};

export const OPEN_STATUSES: LabStatus[] = ['PENDING', 'ORDERED', 'RETURNED', 'RECEIVED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'];
export const CLOSED_STATUSES: LabStatus[] = ['COLLECTED', 'CANCELLED'];

// ─── Actions ──────────────────────────────────────────────────
// Each action is one form in the job page. The server decides the resulting
// status (e.g. "receive" ends in RECEIVED, RETURNED or stays ORDERED).
export type LabAction =
  | 'order'        // request lenses from a supplier
  | 'use_stock'    // lenses already in the lab: skip ordering, start production
  | 'receive'      // goods arrived: check each order, return faulty ones
  | 'start'        // start making the glasses
  | 'complete'     // final check passed
  | 'reorder'      // lens damaged during production: order again
  | 'hold'
  | 'resume'
  | 'cancel'
  | 'note';        // add a note without changing status

export const ACTION_INFO: Record<LabAction, { label: string; icon: string; tone: 'primary' | 'secondary' | 'danger' }> = {
  order:     { label: 'Order from Supplier',  icon: '📦', tone: 'primary' },
  use_stock: { label: 'Use Lab Stock',        icon: '🗄️', tone: 'secondary' },
  receive:   { label: 'Receive Goods',        icon: '📥', tone: 'primary' },
  start:     { label: 'Start Production',     icon: '🛠️', tone: 'primary' },
  complete:  { label: 'Mark Completed',       icon: '✅', tone: 'primary' },
  reorder:   { label: 'Re-order (damaged)',   icon: '🔁', tone: 'secondary' },
  hold:      { label: 'Put on Hold',          icon: '⏸️', tone: 'secondary' },
  resume:    { label: 'Resume',               icon: '▶️', tone: 'primary' },
  cancel:    { label: 'Cancel Job',           icon: '✖',  tone: 'danger' },
  note:      { label: 'Add Note',             icon: '📝', tone: 'secondary' },
};

/** Which actions are allowed in each status (the server enforces this). */
export const ALLOWED_ACTIONS: Record<LabStatus, LabAction[]> = {
  PENDING:     ['order', 'use_stock', 'hold', 'cancel', 'note'],
  ORDERED:     ['receive', 'order', 'hold', 'cancel', 'note'],
  RETURNED:    ['order', 'use_stock', 'receive', 'hold', 'cancel', 'note'],
  RECEIVED:    ['start', 'hold', 'cancel', 'note'],
  IN_PROGRESS: ['complete', 'reorder', 'hold', 'note'],
  ON_HOLD:     ['resume', 'cancel', 'note'],
  COMPLETED:   ['note'],
  COLLECTED:   ['note'],
  CANCELLED:   ['note'],
};

export function canDo(status: LabStatus, action: LabAction) {
  return (ALLOWED_ACTIONS[status] || []).includes(action);
}

// ─── Prescription snapshot ────────────────────────────────────
export type Rx = Record<string, string>;

export function parseRx(snapshot: string | null): Rx | null {
  if (!snapshot) return null;
  try {
    const v = JSON.parse(snapshot);
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

export const isOverdue = (job: Pick<LabJob, 'due_date' | 'status'>) =>
  !!job.due_date && !['COMPLETED', 'COLLECTED', 'CANCELLED'].includes(job.status) &&
  job.due_date < new Date().toISOString().slice(0, 10);

export const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const fmtDateTime = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

/** "3d", "5h" — how long a job has been in its current status */
export function ageOf(iso: string | null | undefined) {
  if (!iso) return '—';
  const ms = Date.now() - new Date(iso).getTime();
  const h = Math.floor(ms / 3600000);
  if (h < 1) return `${Math.max(1, Math.floor(ms / 60000))}m`;
  if (h < 48) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
