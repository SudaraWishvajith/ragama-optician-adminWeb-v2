'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import ReportShell, { fmtLKR, fetchReportData } from '@/components/ReportShell';

interface BranchStat { branch_code: string; total_sales: number; invoice_count: number }

function SalesReport() {
  const params = useSearchParams();
  // Same default as the dashboard and /api/branch-analytics: the current month.
  const startDate = params.get('startDate') || format(startOfMonth(new Date()), 'yyyy-MM-dd');
  const endDate = params.get('endDate') || format(endOfMonth(new Date()), 'yyyy-MM-dd');

  const [stats, setStats] = useState<BranchStat[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = new URLSearchParams();
    if (startDate) q.append('startDate', startDate);
    if (endDate) q.append('endDate', endDate);
    fetchReportData<{ stats: BranchStat[] }>(`/api/branch-analytics?${q}`)
      .then(d => setStats(d.stats ?? []))
      .catch(e => setError(e.message))
      .finally(() => setReady(true));
  }, [startDate, endDate]);

  const totalInvoices = stats.reduce((s, b) => s + b.invoice_count, 0);
  const totalRevenue = stats.reduce((s, b) => s + b.total_sales, 0);

  return (
    <ReportShell title="Branch Sales Analytics Report" startDate={startDate} endDate={endDate} ready={ready} error={error}>
      <div className="report-cards">
        <div className="report-card">
          <div className="lbl">Active Branches</div>
          <div className="val" style={{ color: '#0f172a' }}>{stats.length}</div>
        </div>
        <div className="report-card">
          <div className="lbl">Total Invoices</div>
          <div className="val" style={{ color: '#0f172a' }}>{totalInvoices.toLocaleString()}</div>
        </div>
        <div className="report-card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <div className="lbl">Total Revenue</div>
          <div className="val" style={{ color: '#15803d' }}>{fmtLKR(totalRevenue)}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>Branch Code</th>
            <th style={{ textAlign: 'center' }}>Invoices</th>
            <th style={{ textAlign: 'right' }}>Share</th>
            <th style={{ textAlign: 'right' }}>Sales Revenue</th>
          </tr>
        </thead>
        <tbody>
          {stats.length === 0 ? (
            <tr><td colSpan={4} style={{ textAlign: 'center', color: '#94a3b8', padding: 30 }}>No sales data found for the selected period.</td></tr>
          ) : (
            stats.map(b => (
              <tr key={b.branch_code}>
                <td style={{ fontWeight: 600 }}>{b.branch_code}</td>
                <td style={{ textAlign: 'center' }}>{b.invoice_count}</td>
                <td style={{ textAlign: 'right', color: '#64748b' }}>
                  {totalRevenue > 0 ? `${((b.total_sales / totalRevenue) * 100).toFixed(1)}%` : '—'}
                </td>
                <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmtLKR(b.total_sales)}</td>
              </tr>
            ))
          )}
        </tbody>
        {stats.length > 0 && (
          <tfoot>
            <tr style={{ background: '#f8fafc', fontWeight: 700 }}>
              <td>Total</td>
              <td style={{ textAlign: 'center' }}>{totalInvoices}</td>
              <td style={{ textAlign: 'right' }}>100%</td>
              <td style={{ textAlign: 'right', color: '#15803d' }}>{fmtLKR(totalRevenue)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </ReportShell>
  );
}

export default function SalesReportPage() {
  return <Suspense><SalesReport /></Suspense>;
}
