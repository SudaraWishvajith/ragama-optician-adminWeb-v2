'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppLayout from '@/components/AppLayout';
import { STATUS_INFO, ageOf, fmtDate, isOverdue, type LabJob, type LabStatus } from '@/lib/lab';

type Row = LabJob & { orders_summary: { waiting: number; next_expected: string | null; suppliers: string[] } };

// The stage cards across the top, in workflow order
const STAGES: { status: LabStatus; hint: string }[] = [
  { status: 'PENDING', hint: 'New jobs to order' },
  { status: 'ORDERED', hint: 'Waiting for supplier' },
  { status: 'RETURNED', hint: 'Faulty, re-order' },
  { status: 'RECEIVED', hint: 'Ready to make' },
  { status: 'IN_PROGRESS', hint: 'Being made' },
  { status: 'COMPLETED', hint: 'Waiting for pickup' },
  { status: 'ON_HOLD', hint: 'Paused' },
];

const sortJobs = (a: Row, b: Row) =>
  (a.priority === 'URGENT' ? 0 : 1) - (b.priority === 'URGENT' ? 0 : 1) ||
  (a.due_date || '9999').localeCompare(b.due_date || '9999') ||
  a.created_at.localeCompare(b.created_at);

export default function LabBoardPage() {
  const router = useRouter();
  const [scope, setScope] = useState<'open' | 'closed'>('open');
  const [jobs, setJobs] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [stage, setStage] = useState<LabStatus | 'ALL'>('ALL');
  const [branch, setBranch] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const res = await fetch(`/api/lab/jobs?scope=${scope}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load lab jobs');
      setJobs(data.jobs);
      setError('');
      setUpdatedAt(new Date());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => { load(); }, [load]);
  // New jobs arrive from the branches all day: refresh every minute
  useEffect(() => {
    const t = setInterval(() => load(true), 60000);
    return () => clearInterval(t);
  }, [load]);

  const branches = useMemo(() => [...new Set(jobs.map(j => j.branch_code))].sort(), [jobs]);

  const inBranch = useMemo(() => jobs.filter(j => !branch || j.branch_code === branch), [jobs, branch]);

  const counts = useMemo(() => {
    const c: Record<string, { total: number; overdue: number }> = {};
    for (const j of inBranch) {
      c[j.status] ||= { total: 0, overdue: 0 };
      c[j.status].total++;
      if (isOverdue(j)) c[j.status].overdue++;
    }
    return c;
  }, [inBranch]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inBranch
      .filter(j => stage === 'ALL' || j.status === stage)
      .filter(j => !q || [j.job_no, j.invoice_no, j.patient_name, j.patient_phone].some(v => (v || '').toLowerCase().includes(q)))
      .sort(sortJobs);
  }, [inBranch, stage, search]);

  const overdueTotal = inBranch.filter(isOverdue).length;

  return (
    <AppLayout>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 className="page-title">Lab Jobs</h1>
            <p className="page-subtitle">
              {scope === 'open'
                ? <>{inBranch.length} open job{inBranch.length !== 1 ? 's' : ''}{overdueTotal > 0 && <span style={{ color: 'var(--danger)', fontWeight: 600 }}> · {overdueTotal} overdue</span>}</>
                : 'Collected and cancelled jobs from the last 60 days'}
              {updatedAt && <span style={{ color: 'var(--text-muted)' }}> · updated {updatedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="tabs" style={{ marginBottom: 0, borderBottom: 'none' }}>
              <button className={`tab ${scope === 'open' ? 'active' : ''}`} onClick={() => { setScope('open'); setStage('ALL'); }}>Open</button>
              <button className={`tab ${scope === 'closed' ? 'active' : ''}`} onClick={() => { setScope('closed'); setStage('ALL'); }}>Closed</button>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => load()}>↻ Refresh</button>
          </div>
        </div>
      </div>

      {/* Stage cards */}
      {scope === 'open' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12, marginBottom: 24 }}>
          {STAGES.map(({ status, hint }) => {
            const info = STATUS_INFO[status];
            const c = counts[status] ?? { total: 0, overdue: 0 };
            const active = stage === status;
            return (
              <button
                key={status}
                onClick={() => setStage(active ? 'ALL' : status)}
                className="stat-card"
                style={{
                  padding: '14px 16px', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
                  borderColor: active ? 'var(--accent)' : undefined,
                  boxShadow: active ? '0 0 0 3px var(--accent-glow)' : undefined,
                  opacity: c.total === 0 && !active ? 0.6 : 1,
                }}
              >
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {info.icon} {info.label}
                </div>
                <div style={{ fontSize: '1.7rem', fontWeight: 800, marginTop: 4 }}>{c.total}</div>
                <div style={{ fontSize: '0.75rem', color: c.overdue ? 'var(--danger)' : 'var(--text-muted)', fontWeight: c.overdue ? 600 : 400 }}>
                  {c.overdue ? `${c.overdue} overdue` : hint}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Toolbar */}
      <div className="toolbar">
        <div className="search-wrap">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" /></svg>
          <input className="search-input" placeholder="Search job no, invoice no, patient, phone…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-input" style={{ width: 180 }} value={branch} onChange={e => setBranch(e.target.value)}>
          <option value="">All branches</option>
          {branches.map(b => <option key={b} value={b}>{b}</option>)}
        </select>
        {stage !== 'ALL' && (
          <button className="btn btn-secondary btn-sm" onClick={() => setStage('ALL')}>✕ {STATUS_INFO[stage].label}</button>
        )}
      </div>

      {error && <div className="error-msg">⚠ {error}</div>}

      {loading ? <div className="loading-wrap"><div className="spinner" /></div> : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Job</th><th>Patient</th><th>Branch</th><th>Lens</th><th>Status</th><th>Supplier</th><th>Needed by</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr><td colSpan={7} className="empty-state"><p>{jobs.length === 0 ? (scope === 'open' ? 'No open lab jobs. New jobs appear here when a branch sends an invoice to the lab.' : 'No closed jobs in the last 60 days.') : 'No jobs match these filters.'}</p></td></tr>
              ) : visible.map(j => {
                const info = STATUS_INFO[j.status];
                const overdue = isOverdue(j);
                const lens = [j.lens_type, j.brand, j.coating].filter(Boolean).join(' · ');
                return (
                  <tr key={j.id} onClick={() => router.push(`/lab/${j.id}`)} style={overdue ? { background: 'var(--danger-bg)' } : undefined}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{j.job_no || '—'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{j.invoice_no}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{j.patient_name || '—'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{j.patient_phone || ''}</div>
                    </td>
                    <td><span className="badge badge-accent">{j.branch_code}</span></td>
                    <td style={{ maxWidth: 220, color: lens ? undefined : 'var(--text-muted)' }}>{lens || 'Not specified'}</td>
                    <td>
                      <span className={`badge ${info.badge}`}>{info.icon} {info.label}</span>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }} title={j.status_changed_at || ''}>for {ageOf(j.status_changed_at || j.created_at)}</div>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      {j.orders_summary.suppliers.length ? j.orders_summary.suppliers.join(', ') : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      {j.orders_summary.waiting > 0 && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {j.orders_summary.waiting} awaiting{j.orders_summary.next_expected ? `, expected ${fmtDate(j.orders_summary.next_expected)}` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      {j.priority === 'URGENT' && <span className="badge badge-danger" style={{ marginBottom: 4 }}>URGENT</span>}
                      <div style={{ color: overdue ? 'var(--danger)' : undefined, fontWeight: overdue ? 700 : 400 }}>
                        {overdue && '⚠ '}{fmtDate(j.due_date)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AppLayout>
  );
}
