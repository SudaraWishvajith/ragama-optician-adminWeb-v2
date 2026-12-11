'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import AppLayout from '@/components/AppLayout';
import {
  ACTION_INFO, ALLOWED_ACTIONS, STATUS_INFO, fmtDate, fmtDateTime, isOverdue, parseRx,
  type LabAction, type LabEvent, type LabJob, type LabOrder, type LabStatus, type Rx,
} from '@/lib/lab';

interface Detail {
  job: LabJob;
  orders: LabOrder[];
  events: LabEvent[];
  invoice: { invoice_no: string; invoice_date: string; issued_by: string | null } | null;
  invoice_items: { name: string; item_code: string | null; quantity: number }[];
}
interface Supplier { id: string; name: string }
interface SupplierPick { id: string; name: string; ref: string; expected: string; other: boolean }
const EMPTY_PICK: SupplierPick = { id: '', name: '', ref: '', expected: '', other: false };

// The workflow path shown as a progress bar
const PATH: LabStatus[] = ['PENDING', 'ORDERED', 'RECEIVED', 'IN_PROGRESS', 'COMPLETED', 'COLLECTED'];
const pathIndex = (s: LabStatus) => (s === 'RETURNED' ? 1 : PATH.indexOf(s));

const humanize = (k: string) => k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const sectionLabel: React.CSSProperties = { fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700, marginBottom: 10 };

// ─── Prescription ─────────────────────────────────────────────
function RxTable({ rx, prefix, title }: { rx: Rx; prefix: '' | 'sub_'; title: string }) {
  const rows: [string, string][] = [['SPH', 'sph'], ['CYL', 'cyl'], ['AXIS', 'axis'], ['ADD', 'add'], ['VA', 'va_pres'], ['N PD', 'npd'], ['M PD', 'mpd']];
  const present = rows.filter(([, f]) => rx[`${prefix}${f}_re`] || rx[`${prefix}${f}_le`]);
  if (present.length === 0) return null;
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={sectionLabel}>{title}</div>
      <table className="data-table" style={{ border: '1px solid var(--border)', borderRadius: 8 }}>
        <thead><tr><th style={{ width: 90 }}></th>{present.map(([l]) => <th key={l} style={{ textAlign: 'center' }}>{l}</th>)}</tr></thead>
        <tbody>
          {(['re', 'le'] as const).map(eye => (
            <tr key={eye} style={{ cursor: 'default' }}>
              <td style={{ fontWeight: 700 }}>{eye === 're' ? 'RIGHT (RE)' : 'LEFT (LE)'}</td>
              {present.map(([l, f]) => (
                <td key={l} style={{ textAlign: 'center', fontFamily: 'monospace', fontSize: '0.95rem', fontWeight: 600 }}>{rx[`${prefix}${f}_${eye}`] || '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Order lines editor (order / reorder / use stock) ─────────
interface Line { eye: string; item_description: string; quantity: string; unit_cost: string }

function OrderForm({ job, suppliers, withSupplier, lines, setLines, supplier, setSupplier }: {
  job: LabJob; suppliers: Supplier[]; withSupplier: boolean;
  lines: Line[]; setLines: (l: Line[]) => void;
  supplier: SupplierPick; setSupplier: (s: any) => void;
}) {
  const upd = (i: number, k: keyof Line, v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  return (
    <>
      {withSupplier && (
        <>
          <div className="form-group">
            <label className="form-label">Supplier *</label>
            <select className="form-input" value={supplier.other ? '__other' : supplier.id}
              onChange={e => {
                const v = e.target.value;
                if (v === '__other') setSupplier({ ...supplier, other: true, id: '', name: '' });
                else setSupplier({ ...supplier, other: false, id: v, name: suppliers.find(s => s.id === v)?.name || '' });
              }}>
              <option value="">— Select supplier —</option>
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              <option value="__other">Other (type name)…</option>
            </select>
            {supplier.other && (
              <input className="form-input" style={{ marginTop: 8 }} placeholder="Supplier name" autoFocus value={supplier.name}
                onChange={e => setSupplier({ ...supplier, name: e.target.value })} />
            )}
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Supplier Ref / PO No</label>
              <input className="form-input" value={supplier.ref} onChange={e => setSupplier({ ...supplier, ref: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Expected Delivery</label>
              <input className="form-input" type="date" value={supplier.expected} onChange={e => setSupplier({ ...supplier, expected: e.target.value })} />
            </div>
          </div>
        </>
      )}
      <label className="form-label">{withSupplier ? 'Lenses / Items to Order *' : 'Lenses Taken from Stock *'}</label>
      {lines.map((l, i) => (
        <div key={i} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10, marginBottom: 8, background: 'var(--bg-primary)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: 8, marginBottom: 8 }}>
            <select className="form-input" value={l.eye} onChange={e => upd(i, 'eye', e.target.value)}>
              <option value="BOTH">Both</option><option value="RE">RE</option><option value="LE">LE</option>
            </select>
            <input className="form-input" placeholder="e.g. Hoya Progressive 1.6 HC" value={l.item_description} onChange={e => upd(i, 'item_description', e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, alignItems: 'center' }}>
            <input className="form-input" type="number" min={1} max={20} placeholder="Qty" value={l.quantity} onChange={e => upd(i, 'quantity', e.target.value)} />
            <input className="form-input" type="number" min={0} step="0.01" placeholder="Unit cost (LKR)" value={l.unit_cost} onChange={e => upd(i, 'unit_cost', e.target.value)} />
            {lines.length > 1
              ? <button type="button" className="btn btn-danger btn-sm" onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>
              : <span />}
          </div>
        </div>
      ))}
      {lines.length < 4 && (
        <button type="button" className="btn btn-secondary btn-sm" style={{ marginBottom: 16 }}
          onClick={() => setLines([...lines, { eye: 'RE', item_description: defaultLensText(job), quantity: '1', unit_cost: '' }])}>
          + Add line
        </button>
      )}
    </>
  );
}

const defaultLensText = (job: LabJob) => [job.brand, job.lens_type, job.design, job.coating, job.tint].filter(Boolean).join(' ');

// ─── Page ─────────────────────────────────────────────────────
export default function LabJobPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loadError, setLoadError] = useState('');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [action, setAction] = useState<LabAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [flash, setFlash] = useState('');
  const [showHab, setShowHab] = useState(false);

  // Form state (shared by the action forms; reset when an action is opened)
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [supplier, setSupplier] = useState<SupplierPick>(EMPTY_PICK);
  const [receive, setReceive] = useState<Record<string, { received: boolean; qc_result: '' | 'PASS' | 'FAIL'; return_reason: string; qc_notes: string }>>({});
  const [technician, setTechnician] = useState('');
  const [frame, setFrame] = useState('');
  const [checks, setChecks] = useState({ power: false, axis: false, pd: false, fitting: false, finish: false });
  const [checkedBy, setCheckedBy] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/lab/jobs/${id}`, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok) { setLoadError(data.error || 'Failed to load'); return; }
    setDetail(data);
    setLoadError('');
    setConflict(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetch('/api/suppliers').then(r => (r.ok ? r.json() : [])).then(d => setSuppliers(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  const job = detail?.job;
  const rx = useMemo(() => parseRx(job?.rx_snapshot ?? null), [job?.rx_snapshot]);
  const waitingOrders = (detail?.orders || []).filter(o => o.status === 'ORDERED');

  const openAction = (a: LabAction) => {
    if (!job) return;
    setAction(a);
    setFormError('');
    setNote(''); setReason('');
    setSupplier(EMPTY_PICK);
    const both = { eye: 'BOTH', item_description: defaultLensText(job), quantity: '2', unit_cost: '' };
    setLines([both]);
    setReceive(Object.fromEntries(waitingOrders.map(o => [o.id, { received: true, qc_result: '', return_reason: '', qc_notes: '' }])));
    setTechnician(''); setFrame(job.frame_details || '');
    setChecks({ power: false, axis: false, pd: false, fitting: false, finish: false });
    setCheckedBy(session?.user?.name || '');
  };

  const submit = async () => {
    if (!job || !action) return;
    const body: any = { action, expected_status: job.status, note };
    const orderLines = () => lines.map(l => ({
      eye: l.eye, item_description: l.item_description, quantity: l.quantity, unit_cost: l.unit_cost,
      supplier_id: supplier.id || undefined, supplier_name: supplier.name, supplier_ref: supplier.ref, expected_at: supplier.expected,
    }));
    if (action === 'order') body.orders = orderLines();
    if (action === 'reorder') { body.orders = orderLines(); body.reason = reason; }
    if (action === 'use_stock') body.orders = lines.map(l => ({ eye: l.eye, item_description: l.item_description, quantity: l.quantity, unit_cost: l.unit_cost }));
    if (action === 'receive') body.results = Object.entries(receive).map(([order_id, r]) => ({ order_id, ...r }));
    if (action === 'start') { body.technician = technician; body.frame_details = frame; }
    if (action === 'complete') { body.checks = checks; body.completed_by = checkedBy; }
    if (action === 'hold' || action === 'cancel') body.reason = reason;

    setBusy(true); setFormError('');
    try {
      const res = await fetch(`/api/lab/jobs/${job.id}/actions`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Something went wrong');
        if (res.status === 409) setConflict(true);
        return;
      }
      setDetail(data);
      setFlash(`${ACTION_INFO[action].label}: saved`);
      setTimeout(() => setFlash(''), 4000);
      setAction(null);
    } catch (e: any) {
      setFormError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loadError) {
    return (
      <AppLayout>
        <Link href="/lab" className="btn btn-secondary btn-sm">← Lab Jobs</Link>
        <div className="error-msg" style={{ marginTop: 16 }}>⚠ {loadError}</div>
      </AppLayout>
    );
  }
  if (!detail || !job) {
    return <AppLayout><div className="loading-wrap"><div className="spinner" /></div></AppLayout>;
  }

  const info = STATUS_INFO[job.status];
  const overdue = isOverdue(job);
  const allowed = ALLOWED_ACTIONS[job.status];
  const stepIdx = pathIndex(job.status);
  const off = job.status === 'ON_HOLD' || job.status === 'CANCELLED';

  return (
    <AppLayout>
      <Link href="/lab" style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', textDecoration: 'none' }}>← Lab Jobs</Link>

      {/* Header */}
      <div className="page-header" style={{ marginTop: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 className="page-title">{job.job_no || job.invoice_no || 'Lab job'}</h1>
            <p className="page-subtitle">
              {job.patient_name}{job.patient_phone ? ` · ${job.patient_phone}` : ''} · Branch <strong>{job.branch_code}</strong> · Invoice {job.invoice_no}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {job.priority === 'URGENT' && <span className="badge badge-danger">URGENT</span>}
            <span className={`badge ${info.badge}`} style={{ fontSize: '0.85rem', padding: '6px 14px' }}>{info.icon} {info.label}</span>
            <span style={{ fontSize: '0.85rem', color: overdue ? 'var(--danger)' : 'var(--text-secondary)', fontWeight: overdue ? 700 : 500 }}>
              {overdue ? '⚠ Overdue: ' : 'Needed by '}{fmtDate(job.due_date)}
            </span>
          </div>
        </div>
      </div>

      {/* Progress */}
      <div className="card" style={{ padding: '18px 24px', marginBottom: 20 }}>
        {off ? (
          <div style={{ color: 'var(--text-secondary)' }}>{info.icon} {job.status === 'ON_HOLD' ? 'This job is on hold.' : 'This job was cancelled.'}</div>
        ) : (
          <div style={{ display: 'flex' }}>
            {PATH.map((s, i) => {
              const done = i < stepIdx, current = i === stepIdx;
              const returned = current && job.status === 'RETURNED';
              const color = returned ? 'var(--danger)' : done || current ? 'var(--accent)' : 'var(--border-light)';
              return (
                <div key={s} style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {i > 0 && <div style={{ position: 'absolute', top: 11, right: '50%', width: '100%', height: 3, background: done || current ? 'var(--accent)' : 'var(--border)' }} />}
                  <div style={{ zIndex: 1, width: 24, height: 24, borderRadius: '50%', background: done || current ? color : '#fff', border: `3px solid ${color}`, color: '#fff', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: current ? '0 0 0 4px var(--accent-glow)' : 'none' }}>
                    {done ? '✓' : returned ? '!' : ''}
                  </div>
                  <div style={{ marginTop: 6, fontSize: '0.75rem', textAlign: 'center', fontWeight: current ? 700 : 500, color: current ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                    {returned ? 'Returned, re-order' : STATUS_INFO[s].label}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {flash && <div className="calc-warning" style={{ background: 'var(--success-bg)', color: 'var(--success)', borderColor: 'var(--success-border)', marginBottom: 16 }}>✓ {flash}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: 20, alignItems: 'start' }}>
        {/* ── Left column ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Prescription */}
          <div className="card">
            <div className="section-header"><h2 className="section-title">👓 Prescription to Make</h2>
              {rx?.pres_date && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Tested {fmtDate(rx.pres_date)}{rx.tested_by ? ` by ${rx.tested_by}` : ''}</span>}
            </div>
            {!rx ? (
              <div className="calc-warning">⚠ No prescription was attached to this job. Check with branch {job.branch_code} before ordering.</div>
            ) : (
              <>
                <RxTable rx={rx} prefix="sub_" title="SUB (new prescription)" />
                {(rx.sub_d_pd || rx.sub_sh || rx.d_pd || rx.sh) && (
                  <div style={{ display: 'flex', gap: 24, marginBottom: 12, fontSize: '0.95rem' }}>
                    {(rx.sub_d_pd || rx.d_pd) && <div><span style={{ color: 'var(--text-secondary)' }}>PD:</span> <strong style={{ fontFamily: 'monospace' }}>{rx.sub_d_pd || rx.d_pd} mm</strong></div>}
                    {(rx.sub_sh || rx.sh) && <div><span style={{ color: 'var(--text-secondary)' }}>Fitting height (SH):</span> <strong style={{ fontFamily: 'monospace' }}>{rx.sub_sh || rx.sh} mm</strong></div>}
                  </div>
                )}
                {rx.notes && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 8 }}>📝 {rx.notes}</div>}
                <button className="btn btn-secondary btn-sm" onClick={() => setShowHab(v => !v)}>{showHab ? 'Hide' : 'Show'} HAB (current glasses)</button>
                {showHab && <div style={{ marginTop: 12 }}><RxTable rx={rx} prefix="" title="HAB (current glasses)" /></div>}
              </>
            )}
          </div>

          {/* Lens, frame, notes */}
          <div className="card">
            <h2 className="section-title" style={{ marginBottom: 14 }}>🔍 Lens &amp; Frame</h2>
            <div className="grid-3" style={{ gap: 12, marginBottom: 12 }}>
              {([['Lens type', job.lens_type], ['Brand', job.brand], ['Design', job.design], ['Coating', job.coating], ['Tint', job.tint], ['Frame', job.frame_details]] as const).map(([k, v]) => (
                <div key={k}><div style={sectionLabel}>{k}</div><div style={{ fontWeight: 600 }}>{v || <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>—</span>}</div></div>
              ))}
            </div>
            {job.lab_notes && (
              <div className="calc-warning" style={{ background: 'var(--info-bg)', color: 'var(--info)', borderColor: 'var(--info-border)' }}>💬 From branch: {job.lab_notes}</div>
            )}
            {detail.invoice_items.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div style={sectionLabel}>On the invoice</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {detail.invoice_items.map((it, i) => <span key={i}>{i > 0 && ' · '}{it.name}{it.quantity > 1 ? ` ×${it.quantity}` : ''}</span>)}
                </div>
              </div>
            )}
          </div>

          {/* Supplier orders */}
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '20px 24px 12px' }}><h2 className="section-title">📦 Supplier Orders</h2></div>
            {detail.orders.length === 0 ? (
              <div style={{ padding: '0 24px 20px', color: 'var(--text-muted)', fontSize: '0.875rem' }}>Nothing ordered yet.</div>
            ) : (
              <table className="data-table">
                <thead><tr><th>Eye</th><th>Item</th><th>Supplier</th><th>Ordered</th><th>Status</th><th>Check</th></tr></thead>
                <tbody>
                  {detail.orders.map(o => (
                    <tr key={o.id} style={{ cursor: 'default' }}>
                      <td style={{ fontWeight: 700 }}>{o.eye}</td>
                      <td>{o.item_description}{o.quantity > 1 ? ` ×${o.quantity}` : ''}{o.unit_cost ? <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>LKR {Number(o.unit_cost).toLocaleString()} each</div> : null}</td>
                      <td>{o.supplier_name}{o.supplier_ref && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Ref {o.supplier_ref}</div>}</td>
                      <td style={{ fontSize: '0.8rem' }}>{fmtDate(o.ordered_at)}{o.status === 'ORDERED' && o.expected_at && <div style={{ color: 'var(--text-muted)' }}>expected {fmtDate(o.expected_at)}</div>}</td>
                      <td><span className={`badge ${o.status === 'RECEIVED' ? 'badge-success' : o.status === 'RETURNED' ? 'badge-danger' : o.status === 'CANCELLED' ? 'badge-muted' : 'badge-info'}`}>{humanize(o.status.toLowerCase())}</span></td>
                      <td style={{ fontSize: '0.8rem' }}>
                        {o.qc_result === 'FAIL' ? <span style={{ color: 'var(--danger)' }}>✖ {o.return_reason}</span>
                          : o.qc_result === 'PASS' ? <span style={{ color: 'var(--success)' }}>✓ OK{o.qc_notes ? `: ${o.qc_notes}` : ''}</span> : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* History */}
          <div className="card">
            <h2 className="section-title" style={{ marginBottom: 14 }}>🕘 History</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[...detail.events].reverse().map(ev => {
                let payload: [string, string][] = [];
                try { payload = Object.entries(JSON.parse(ev.payload || '{}')).map(([k, v]) => [k, String(v)]); } catch { /* ignore */ }
                const changed = ev.from_status !== ev.to_status;
                return (
                  <div key={ev.id} style={{ display: 'flex', gap: 14 }}>
                    <div style={{ width: 120, flexShrink: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>{fmtDateTime(ev.created_at)}</div>
                    <div style={{ fontSize: '0.875rem' }}>
                      <div><strong>{changed ? STATUS_INFO[ev.to_status as LabStatus]?.label ?? ev.to_status : 'Note'}</strong>{ev.performed_by && <span style={{ color: 'var(--text-muted)' }}> · {ev.performed_by}</span>}</div>
                      {ev.note && <div>{ev.note}</div>}
                      {payload.length > 0 && <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{payload.map(([k, v]) => `${humanize(k)}: ${v}`).join(' · ')}</div>}
                    </div>
                  </div>
                );
              })}
              <div style={{ display: 'flex', gap: 14 }}>
                <div style={{ width: 120, flexShrink: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>{fmtDateTime(job.created_at)}</div>
                <div style={{ fontSize: '0.875rem' }}><strong>Sent to lab</strong><span style={{ color: 'var(--text-muted)' }}> · {job.requested_by || 'branch'} ({job.branch_code})</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Right column: actions ── */}
        <div className="card" style={{ position: 'sticky', top: 16 }}>
          <h2 className="section-title" style={{ marginBottom: 14 }}>Next Step</h2>

          {!action && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {allowed.filter(a => a !== 'note' && !(a === 'receive' && waitingOrders.length === 0)).map(a => {
                const ai = ACTION_INFO[a];
                return (
                  <button key={a} className={`btn ${ai.tone === 'primary' ? 'btn-primary' : ai.tone === 'danger' ? 'btn-danger' : 'btn-secondary'}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => openAction(a)}>
                    {ai.icon} {ai.label}
                  </button>
                );
              })}
              {allowed.filter(a => a !== 'note').length === 0 && (
                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {job.status === 'COMPLETED' ? 'Done. The branch marks it collected when the patient picks it up.' : 'No further steps for this job.'}
                </div>
              )}
              <button className="btn btn-secondary btn-sm" style={{ marginTop: 6, alignSelf: 'flex-start' }} onClick={() => openAction('note')}>📝 Add Note</button>
            </div>
          )}

          {action && (
            <div>
              <div style={{ fontWeight: 700, marginBottom: 14 }}>{ACTION_INFO[action].icon} {ACTION_INFO[action].label}</div>

              {(action === 'order' || action === 'reorder' || action === 'use_stock') && (
                <>
                  {action === 'reorder' && (
                    <div className="form-group">
                      <label className="form-label">What happened? *</label>
                      <input className="form-input" value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. RE lens chipped during edging" />
                    </div>
                  )}
                  <OrderForm job={job} suppliers={suppliers} withSupplier={action !== 'use_stock'} lines={lines} setLines={setLines} supplier={supplier} setSupplier={setSupplier} />
                </>
              )}

              {action === 'receive' && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 10 }}>Tick what arrived and check each item. Faulty items are marked returned to the supplier.</div>
                  {waitingOrders.map(o => {
                    const r = receive[o.id] || { received: false, qc_result: '', return_reason: '', qc_notes: '' };
                    const set = (patch: Partial<typeof r>) => setReceive({ ...receive, [o.id]: { ...r, ...patch } });
                    return (
                      <div key={o.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, marginBottom: 10, background: r.qc_result === 'FAIL' ? 'var(--danger-bg)' : 'var(--bg-primary)' }}>
                        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600, cursor: 'pointer' }}>
                          <input type="checkbox" checked={r.received} onChange={e => set({ received: e.target.checked })} />
                          {o.eye}: {o.item_description}{o.quantity > 1 ? ` ×${o.quantity}` : ''}
                        </label>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '2px 0 8px 24px' }}>{o.supplier_name}{o.supplier_ref ? ` · Ref ${o.supplier_ref}` : ''}</div>
                        {r.received && (
                          <div style={{ marginLeft: 24 }}>
                            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                              <button type="button" className={`btn btn-sm ${r.qc_result === 'PASS' ? 'btn-success' : 'btn-secondary'}`} style={r.qc_result === 'PASS' ? { background: 'var(--success)', color: '#fff' } : undefined} onClick={() => set({ qc_result: 'PASS' })}>✓ OK</button>
                              <button type="button" className={`btn btn-sm ${r.qc_result === 'FAIL' ? 'btn-danger' : 'btn-secondary'}`} style={r.qc_result === 'FAIL' ? { background: 'var(--danger)', color: '#fff' } : undefined} onClick={() => set({ qc_result: 'FAIL' })}>✖ Faulty</button>
                            </div>
                            {r.qc_result === 'FAIL' && (
                              <input className="form-input" placeholder="Fault / return reason *" value={r.return_reason} onChange={e => set({ return_reason: e.target.value })} />
                            )}
                            {r.qc_result === 'PASS' && (
                              <input className="form-input" placeholder="Check notes (optional)" value={r.qc_notes} onChange={e => set({ qc_notes: e.target.value })} />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {action === 'start' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Technician *</label>
                    <input className="form-input" value={technician} onChange={e => setTechnician(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Frame</label>
                    <input className="form-input" value={frame} onChange={e => setFrame(e.target.value)} placeholder="Frame model / colour / customer's own" />
                  </div>
                </>
              )}

              {action === 'complete' && (
                <>
                  <div className="form-label">Final check *</div>
                  {([['power', 'Power (SPH / CYL / ADD) verified'], ['axis', 'Axis correct'], ['pd', 'PD / centration correct'], ['fitting', 'Fitting height correct'], ['finish', 'No scratches, frame fits and is cleaned']] as const).map(([k, label]) => (
                    <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0', fontSize: '0.875rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={checks[k]} onChange={e => setChecks({ ...checks, [k]: e.target.checked })} /> {label}
                    </label>
                  ))}
                  <div className="form-group" style={{ marginTop: 10 }}>
                    <label className="form-label">Checked by *</label>
                    <input className="form-input" value={checkedBy} onChange={e => setCheckedBy(e.target.value)} />
                  </div>
                </>
              )}

              {(action === 'hold' || action === 'cancel') && (
                <div className="form-group">
                  <label className="form-label">Reason *</label>
                  <input className="form-input" value={reason} onChange={e => setReason(e.target.value)}
                    placeholder={action === 'hold' ? 'e.g. Waiting for customer to confirm frame' : 'e.g. Branch cancelled the order'} />
                </div>
              )}

              {action !== 'hold' && action !== 'cancel' && (
                <div className="form-group">
                  <label className="form-label">{action === 'note' ? 'Note *' : 'Note (optional)'}</label>
                  <textarea className="form-input" rows={action === 'note' ? 3 : 2} value={note} onChange={e => setNote(e.target.value)} />
                </div>
              )}

              {formError && (
                <div className="error-msg">
                  ⚠ {formError}
                  {conflict && <div><button className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => { setAction(null); load(); }}>Reload job</button></div>}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button className="btn btn-secondary" onClick={() => setAction(null)} disabled={busy}>Back</button>
                <button className={`btn ${action === 'cancel' ? 'btn-danger' : 'btn-primary'}`} onClick={submit} disabled={busy}>
                  {busy ? 'Saving…' : action === 'cancel' ? 'Cancel Job' : 'Save'}
                </button>
              </div>
            </div>
          )}

          {detail.invoice && (
            <>
              <hr className="divider" />
              <div style={sectionLabel}>Invoice</div>
              <div style={{ fontSize: '0.85rem', lineHeight: 1.7 }}>
                <div>{detail.invoice.invoice_no} · {fmtDate(detail.invoice.invoice_date)}</div>
                {detail.invoice.issued_by && <div style={{ color: 'var(--text-secondary)' }}>Issued by {detail.invoice.issued_by}</div>}
                <div style={{ color: 'var(--text-secondary)' }}>Sent to lab {fmtDateTime(job.created_at)}</div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
