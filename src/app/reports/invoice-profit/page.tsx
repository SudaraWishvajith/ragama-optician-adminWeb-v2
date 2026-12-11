'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import ReportShell, { fmtLKR, fetchReportData } from '@/components/ReportShell';
import { profitOf, summarize, type ProfitRow } from '@/lib/invoiceProfit';

const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d: string) => format(new Date(d + 'T00:00:00'), 'dd MMM yyyy');
const FILTER_LABEL: Record<string, string> = { PENDING: 'Invoices needing cost', DONE: 'Costed invoices only' };

function InvoiceProfitReport() {
  const params = useSearchParams();
  const from = params.get('from') || format(startOfMonth(new Date()), 'yyyy-MM-dd');
  const to = params.get('to') || format(endOfMonth(new Date()), 'yyyy-MM-dd');
  const branch = params.get('branch') || 'ALL';
  const filter = params.get('filter') || 'ALL';

  const [rows, setRows] = useState<ProfitRow[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchReportData<{ rows: ProfitRow[] }>(`/api/invoice-profit?${new URLSearchParams({ from, to, branch })}`)
      .then(d => setRows(d.rows.filter(r => {
        if (!r.lens_name && !r.frame_name) return false;
        const done = profitOf(r).complete;
        return filter === 'PENDING' ? !done : filter === 'DONE' ? done : true;
      })))
      .catch(e => setError(e.message))
      .finally(() => setReady(true));
  }, [from, to, branch, filter]);

  const t = summarize(rows);

  const byDay = new Map<string, ProfitRow[]>();
  rows.forEach(r => byDay.set(r.date, [...(byDay.get(r.date) ?? []), r]));

  const scope = [branch === 'ALL' ? 'All Branches' : `Branch ${branch}`, FILTER_LABEL[filter]].filter(Boolean).join(' · ');
  const right = { textAlign: 'right' as const, whiteSpace: 'nowrap' as const };

  return (
    <ReportShell title={`Invoice Profit Report — ${scope}`} startDate={from} endDate={to} ready={ready} error={error} footerNote="Confidential" landscape>
      <div className="report-cards" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="report-card">
          <div className="lbl">Invoices costed</div>
          <div className="val" style={{ color: '#0f172a' }}>{t.complete} / {t.relevant}</div>
        </div>
        <div className="report-card">
          <div className="lbl">Retail (lens + frame)</div>
          <div className="val" style={{ color: '#0f172a' }}>{fmtLKR(t.retail)}</div>
        </div>
        <div className="report-card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <div className="lbl">Cost entered</div>
          <div className="val" style={{ color: '#dc2626' }}>{fmtLKR(t.cost)}</div>
        </div>
        <div className="report-card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <div className="lbl">Profit (costed){t.margin !== null ? ` · ${t.margin.toFixed(1)}% margin` : ''}</div>
          <div className="val" style={{ color: t.profit >= 0 ? '#059669' : '#dc2626' }}>{fmtLKR(t.profit)}</div>
        </div>
      </div>

      {t.pending > 0 && (
        <p style={{ margin: '-12px 0 20px', color: '#b45309', fontSize: 12 }}>
          ⚠️ {t.pending} invoice{t.pending > 1 ? 's are' : ' is'} missing cost prices and {t.pending > 1 ? 'are' : 'is'} not counted in the profit.
        </p>
      )}

      {byDay.size > 1 && (
        <>
          <h3 className="report-section">Summary by Day</h3>
          <table style={{ marginBottom: 26 }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left' }}>Date</th>
                <th style={right}>Costed / Invoices</th>
                <th style={right}>Retail (all)</th>
                <th style={right}>Cost entered</th>
                <th style={right}>Profit (costed)</th>
              </tr>
            </thead>
            <tbody>
              {[...byDay].map(([d, list]) => {
                const s = summarize(list);
                return (
                  <tr key={d}>
                    <td>{day(d)}</td>
                    <td style={right}>{s.complete} / {s.relevant}</td>
                    <td style={right}>{money(s.retail)}</td>
                    <td style={right}>{money(s.cost)}</td>
                    <td style={{ ...right, fontWeight: 700, color: s.profit >= 0 ? '#059669' : '#dc2626' }}>{money(s.profit)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      <h3 className="report-section">Invoices</h3>
      <table style={{ fontSize: 11.5 }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>Date</th>
            <th style={{ textAlign: 'left' }}>Order No</th>
            <th style={{ textAlign: 'left' }}>Lens</th>
            <th style={right}>Lens Retail</th>
            <th style={right}>Lens Cost</th>
            <th style={{ textAlign: 'left' }}>Frame</th>
            <th style={right}>Frame Retail</th>
            <th style={right}>Frame Cost</th>
            <th style={right}>Profit</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={9} style={{ textAlign: 'center', color: '#94a3b8', padding: 30 }}>No invoices found for the selected period.</td></tr>
          ) : rows.map(r => {
            const p = profitOf(r);
            const cost = (has: string, v: number | null) => (!has ? '' : v === null ? <span style={{ color: '#b45309' }}>—</span> : money(v));
            return (
              <tr key={r.invoice_id}>
                <td style={{ whiteSpace: 'nowrap' }}>{day(r.date)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <b>{r.invoice_no}</b>
                  <div style={{ color: '#94a3b8', fontSize: 10 }}>{r.job_no || ''}{r.branch_code ? ` · ${r.branch_code}` : ''}</div>
                </td>
                <td>{r.lens_name || '—'}</td>
                <td style={right}>{r.lens_name ? money(r.lens_retail) : ''}</td>
                <td style={right}>{cost(r.lens_name, r.lens_cost)}</td>
                <td>{r.frame_name || '—'}</td>
                <td style={right}>{r.frame_name ? money(r.frame_retail) : ''}</td>
                <td style={right}>{cost(r.frame_name, r.frame_cost)}</td>
                <td style={{ ...right, fontWeight: 700, color: p.profit === null ? '#b45309' : p.profit >= 0 ? '#059669' : '#dc2626' }}>
                  {p.profit === null ? 'Pending' : money(p.profit)}
                </td>
              </tr>
            );
          })}
        </tbody>
        {rows.length > 0 && (
          <tfoot>
            <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
              <td colSpan={3}>Total</td>
              <td style={right}>{money(rows.reduce((a, r) => a + r.lens_retail, 0))}</td>
              <td style={right}>{money(rows.reduce((a, r) => a + (r.lens_cost ?? 0), 0))}</td>
              <td></td>
              <td style={right}>{money(rows.reduce((a, r) => a + r.frame_retail, 0))}</td>
              <td style={right}>{money(rows.reduce((a, r) => a + (r.frame_cost ?? 0), 0))}</td>
              <td style={{ ...right, color: t.profit >= 0 ? '#059669' : '#dc2626' }}>{money(t.profit)}</td>
            </tr>
          </tfoot>
        )}
      </table>
      <p style={{ marginTop: 10, color: '#94a3b8', fontSize: 10.5 }}>
        Retail = invoice line totals after discount. Cost = wholesale prices entered by the admin. Profit is counted only for invoices with every cost entered.
      </p>
    </ReportShell>
  );
}

export default function InvoiceProfitReportPage() {
  return <Suspense><InvoiceProfitReport /></Suspense>;
}
