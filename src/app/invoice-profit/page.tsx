'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import AppLayout from '@/components/AppLayout';
import { profitOf, summarize, type ProfitRow } from '@/lib/invoiceProfit';

type Filter = 'ALL' | 'PENDING' | 'DONE';
type SaveState = { state: 'saving' | 'saved' | 'error'; message?: string };

const today = () => format(new Date(), 'yyyy-MM-dd');
const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const parseCost = (s: string): number | null | 'bad' => {
  const t = s.replace(/,/g, '').trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 'bad';
};

export default function InvoiceProfitPage() {
  const [from, setFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [branch, setBranch] = useState('ALL');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');

  const [rows, setRows] = useState<ProfitRow[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Text typed into cost inputs, keyed `${invoice_id}:lens|frame`, until saved.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saves, setSaves] = useState<Record<string, SaveState>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({ from, to, branch });
      const res = await fetch(`/api/invoice-profit?${q}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load invoices.');
      setRows(data.rows);
      setBranches(data.branches);
      setTableMissing(data.costsTableMissing);
      setDrafts({});
      setSaves({});
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [from, to, branch]);

  useEffect(() => { load(); }, [load]);

  // Rows as they look with any unsaved typing applied, so profit updates live.
  const live = useMemo(() => rows.map(r => {
    const pick = (kind: 'lens' | 'frame', saved: number | null) => {
      const d = drafts[`${r.invoice_id}:${kind}`];
      if (d === undefined) return saved;
      const p = parseCost(d);
      return p === 'bad' ? saved : p;
    };
    return { ...r, lens_cost: pick('lens', r.lens_cost), frame_cost: pick('frame', r.frame_cost) };
  }), [rows, drafts]);

  const relevant = live.filter(r => r.lens_name || r.frame_name);
  const s = search.trim().toLowerCase();
  const visible = relevant.filter(r => {
    const done = profitOf(r).complete;
    if (filter === 'PENDING' && done) return false;
    if (filter === 'DONE' && !done) return false;
    return !s || [r.invoice_no, r.job_no, r.lens_name, r.frame_name, r.branch_code].some(v => (v || '').toLowerCase().includes(s));
  });
  const totals = summarize(relevant);
  const shownTotals = summarize(visible);

  const save = async (row: ProfitRow) => {
    const key = row.invoice_id;
    const lens = parseCost(drafts[`${key}:lens`] ?? (row.lens_cost === null ? '' : String(row.lens_cost)));
    const frame = parseCost(drafts[`${key}:frame`] ?? (row.frame_cost === null ? '' : String(row.frame_cost)));
    if (lens === 'bad' || frame === 'bad') {
      setSaves(p => ({ ...p, [key]: { state: 'error', message: 'Enter a positive number' } }));
      return;
    }
    if (lens === row.lens_cost && frame === row.frame_cost) {
      setDrafts(p => { const n = { ...p }; delete n[`${key}:lens`]; delete n[`${key}:frame`]; return n; });
      return;
    }
    setSaves(p => ({ ...p, [key]: { state: 'saving' } }));
    try {
      const res = await fetch('/api/invoice-profit', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoice_id: key, lens_cost: lens, frame_cost: frame, notes: row.notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setRows(p => p.map(r => (r.invoice_id === key ? { ...r, lens_cost: data.lens_cost, frame_cost: data.frame_cost } : r)));
      setDrafts(p => { const n = { ...p }; delete n[`${key}:lens`]; delete n[`${key}:frame`]; return n; });
      setSaves(p => ({ ...p, [key]: { state: 'saved' } }));
    } catch (e: any) {
      setSaves(p => ({ ...p, [key]: { state: 'error', message: e.message } }));
    }
  };

  const costInput = (row: ProfitRow, kind: 'lens' | 'frame') => {
    const saved = rows.find(r => r.invoice_id === row.invoice_id)!;
    const savedVal = kind === 'lens' ? saved.lens_cost : saved.frame_cost;
    const key = `${row.invoice_id}:${kind}`;
    const value = drafts[key] ?? (savedVal === null ? '' : String(savedVal));
    const bad = parseCost(value) === 'bad';
    return (
      <input
        className="form-input cost-input"
        inputMode="decimal"
        placeholder="Enter cost"
        aria-label={`${kind === 'lens' ? 'Lens' : 'Frame'} cost for ${row.invoice_no}`}
        value={value}
        disabled={tableMissing}
        style={bad ? { borderColor: 'var(--danger)' } : undefined}
        onChange={e => setDrafts(p => ({ ...p, [key]: e.target.value }))}
        onBlur={() => save(saved)}
        onFocus={e => e.target.select()}
        onKeyDown={e => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          // Enter → next cost box, Shift+Enter → previous. Leaving this box saves it.
          const boxes = Array.from(document.querySelectorAll<HTMLInputElement>('input.cost-input:not(:disabled)'));
          const next = boxes[boxes.indexOf(e.currentTarget) + (e.shiftKey ? -1 : 1)];
          if (next) next.focus();
          else e.currentTarget.blur();
        }}
      />
    );
  };

  const setRange = (a: string, b: string) => { setFrom(a); setTo(b); };

  return (
    <AppLayout>
      <style>{`
        .profit-table td { padding: 10px 12px; }
        .profit-table th { padding: 10px 12px; }
        .profit-table tbody tr { cursor: default; }
        .profit-table .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .profit-table .grp-lens { background: #fbfaff; }
        .profit-table .grp-frame { background: #fffbf7; }
        .profit-table th.grp-lens { background: #f3f1ff; }
        .profit-table th.grp-frame { background: #fff3e8; }
        .profit-table .item-name { max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .cost-input { width: 112px; padding: 6px 8px; text-align: right; font-size: 0.85rem; }
        .profit-filters { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
      `}</style>

      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h1 className="page-title">Invoice Profit</h1>
            <p className="page-subtitle">
              Enter wholesale / cost prices per invoice to see profit. These costs are separate from stock cost prices.
            </p>
          </div>
          <button
            className="btn btn-secondary"
            style={{ whiteSpace: 'nowrap' }}
            onClick={() => window.open(`/reports/invoice-profit?${new URLSearchParams({ from, to, branch, filter })}`, '_blank')}
          >
            📄 Export PDF
          </button>
        </div>
      </div>

      {tableMissing && (
        <div className="card" style={{ marginBottom: 20, background: 'var(--warning-bg)', borderColor: 'var(--warning-border)', color: 'var(--warning)' }}>
          ⚠️ Cost prices can’t be saved yet: the <b>invoice_costs</b> table is missing. Run
          {' '}<code>supabase/migrations/007_invoice_costs.sql</code> in the Supabase SQL editor, then reload this page.
        </div>
      )}

      <div className="card" style={{ marginBottom: 20, padding: 16 }}>
        <div className="profit-filters">
          <input type="date" className="form-input" style={{ width: 150 }} value={from} max={to} onChange={e => setFrom(e.target.value)} title="From" />
          <span style={{ color: 'var(--text-muted)' }}>to</span>
          <input type="date" className="form-input" style={{ width: 150 }} value={to} min={from} onChange={e => setTo(e.target.value)} title="To" />
          <button className="btn btn-secondary btn-sm" onClick={() => setRange(today(), today())}>Today</button>
          <button className="btn btn-secondary btn-sm" onClick={() => setRange(format(startOfMonth(new Date()), 'yyyy-MM-dd'), format(endOfMonth(new Date()), 'yyyy-MM-dd'))}>This month</button>
          <select className="form-input" style={{ width: 150 }} value={branch} onChange={e => setBranch(e.target.value)}>
            <option value="ALL">All branches</option>
            {branches.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <div className="search-wrap" style={{ minWidth: 220 }}>
            <input className="form-input" placeholder="Search order no, lens, frame…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--info-bg)', color: 'var(--info)' }}>🧾</div>
          <div className="stat-label">Invoices costed</div>
          <div className="stat-value">{totals.complete} / {totals.relevant}</div>
          <div className="stat-sub">{totals.pending > 0 ? `${totals.pending} still need cost prices` : 'All invoices costed'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-light)', color: 'var(--accent)' }}>💵</div>
          <div className="stat-label">Retail (lens + frame)</div>
          <div className="stat-value" style={{ fontSize: '1.35rem' }}>LKR {money(totals.retail)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>🏷️</div>
          <div className="stat-label">Cost entered</div>
          <div className="stat-value" style={{ fontSize: '1.35rem' }}>LKR {money(totals.cost)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-bg)', color: 'var(--success)' }}>📈</div>
          <div className="stat-label">Profit (costed invoices)</div>
          <div className="stat-value" style={{ fontSize: '1.35rem', color: totals.profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
            LKR {money(totals.profit)}
          </div>
          <div className="stat-sub">{totals.margin === null ? 'No costed invoices yet' : `${totals.margin.toFixed(1)}% margin`}</div>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="tabs" style={{ padding: '0 16px', marginBottom: 0 }}>
          {([['ALL', `All (${relevant.length})`], ['PENDING', `Needs cost (${totals.pending})`], ['DONE', `Costed (${totals.complete})`]] as [Filter, string][]).map(([k, label]) => (
            <button key={k} className={`tab ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>

        {loading ? (
          <div className="loading-wrap" style={{ padding: 40 }}><div className="spinner" /></div>
        ) : error ? (
          <div className="error-msg" style={{ margin: 20 }}>⚠️ {error}</div>
        ) : visible.length === 0 ? (
          <div className="empty-state" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            {relevant.length === 0 ? 'No lens or frame invoices in this period.' : 'No invoices match this filter.'}
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', overflowX: 'auto' }}>
            <table className="data-table profit-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Order No</th>
                  <th className="grp-lens">Lens</th>
                  <th className="grp-lens num">Lens retail</th>
                  <th className="grp-lens num">Lens cost</th>
                  <th className="grp-frame">Frame</th>
                  <th className="grp-frame num">Frame retail</th>
                  <th className="grp-frame num">Frame cost</th>
                  <th className="num">Profit</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visible.map(r => {
                  const p = profitOf(r);
                  const st = saves[r.invoice_id];
                  return (
                    <tr key={r.invoice_id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{format(new Date(r.date + 'T00:00:00'), 'dd MMM yyyy')}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 700 }}>{r.invoice_no}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {r.job_no || '—'}{r.branch_code ? ` · ${r.branch_code}` : ''}
                        </div>
                      </td>
                      <td className="grp-lens"><div className="item-name" title={r.lens_name}>{r.lens_name || <span style={{ color: 'var(--text-muted)' }}>—</span>}</div></td>
                      <td className="grp-lens num">{r.lens_name ? money(r.lens_retail) : ''}</td>
                      <td className="grp-lens num">{r.lens_name ? costInput(r, 'lens') : ''}</td>
                      <td className="grp-frame"><div className="item-name" title={r.frame_name}>{r.frame_name || <span style={{ color: 'var(--text-muted)' }}>—</span>}</div></td>
                      <td className="grp-frame num">{r.frame_name ? money(r.frame_retail) : ''}</td>
                      <td className="grp-frame num">{r.frame_name ? costInput(r, 'frame') : ''}</td>
                      <td className="num" style={{ fontWeight: 700, color: p.profit === null ? 'var(--text-muted)' : p.profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                        {p.profit === null ? 'Pending' : money(p.profit)}
                        {p.profit !== null && p.retail > 0 && (
                          <div style={{ fontSize: '0.72rem', fontWeight: 500 }}>{((p.profit / p.retail) * 100).toFixed(1)}%</div>
                        )}
                      </td>
                      <td style={{ width: 28, fontSize: '0.8rem' }} title={st?.message}>
                        {st?.state === 'saving' ? '⏳' : st?.state === 'saved' ? '✅' : st?.state === 'error' ? '⚠️' : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: '#fafafa', fontWeight: 700 }}>
                  <td colSpan={3}>Total ({visible.length} invoices)</td>
                  <td className="num">{money(visible.reduce((a, r) => a + r.lens_retail, 0))}</td>
                  <td className="num">{money(visible.reduce((a, r) => a + (r.lens_cost ?? 0), 0))}</td>
                  <td></td>
                  <td className="num">{money(visible.reduce((a, r) => a + r.frame_retail, 0))}</td>
                  <td className="num">{money(visible.reduce((a, r) => a + (r.frame_cost ?? 0), 0))}</td>
                  <td className="num" style={{ color: shownTotals.profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>{money(shownTotals.profit)}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <p style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        Retail prices are invoice line totals after discount. Profit = (lens retail + frame retail) − (lens cost + frame cost), shown once every cost on the invoice is entered.
        Costs save automatically when you leave the box. Press Enter to save and jump to the next box (Shift+Enter goes back). Accessories and other items are not included.
      </p>
    </AppLayout>
  );
}
