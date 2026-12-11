'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import ReportShell, { fmtLKR, fetchReportData } from '@/components/ReportShell';

interface Entry {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  description?: string;
  location?: string;
  date: string;
}
interface Location { code: string; name: string }

function FinanceReport() {
  const params = useSearchParams();
  const startDate = params.get('startDate');
  const endDate = params.get('endDate');
  const location = params.get('location') || 'ALL';

  const [entries, setEntries] = useState<Entry[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = new URLSearchParams({ location });
    if (startDate) q.append('from', startDate);
    if (endDate) q.append('to', endDate);
    Promise.all([
      fetchReportData<Entry[]>(`/api/finance?${q}`),
      fetchReportData<Location[]>('/api/locations'),
    ])
      .then(([rows, locs]) => {
        setEntries([...rows].sort((a, b) => a.date.localeCompare(b.date)));
        setNames(Object.fromEntries(locs.map(l => [l.code, l.name || l.code])));
      })
      .catch(e => setError(e.message))
      .finally(() => setReady(true));
  }, [startDate, endDate, location]);

  const label = (code?: string) => (code ? (names[code] ? `${names[code]} (${code})` : code) : 'Unassigned');
  const amount = (e: Entry) => Number(e.amount) || 0;
  const income = entries.filter(e => e.type === 'INCOME').reduce((s, e) => s + amount(e), 0);
  const expense = entries.filter(e => e.type === 'EXPENSE').reduce((s, e) => s + amount(e), 0);
  const net = income - expense;

  const byBranch: Record<string, { income: number; expense: number; count: number }> = {};
  entries.forEach(e => {
    const k = e.location || '';
    byBranch[k] ??= { income: 0, expense: 0, count: 0 };
    byBranch[k].count++;
    if (e.type === 'INCOME') byBranch[k].income += amount(e);
    else byBranch[k].expense += amount(e);
  });
  const branchRows = Object.entries(byBranch).sort((a, b) => (b[1].income + b[1].expense) - (a[1].income + a[1].expense));

  const title = `Finance Report — ${location === 'ALL' ? 'All Locations' : label(location)}`;

  return (
    <ReportShell title={title} startDate={startDate} endDate={endDate} ready={ready} error={error} footerNote="Confidential">
      <div className="report-cards">
        <div className="report-card" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
          <div className="lbl">Total Income</div>
          <div className="val" style={{ color: '#059669' }}>{fmtLKR(income)}</div>
        </div>
        <div className="report-card" style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
          <div className="lbl">Total Expense</div>
          <div className="val" style={{ color: '#dc2626' }}>{fmtLKR(expense)}</div>
        </div>
        <div className="report-card" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
          <div className="lbl">Net Profit · {entries.length} entries</div>
          <div className="val" style={{ color: net >= 0 ? '#059669' : '#dc2626' }}>{fmtLKR(net)}</div>
        </div>
      </div>

      {location === 'ALL' && branchRows.length > 1 && (
        <>
          <h3 className="report-section">Summary by Branch</h3>
          <table style={{ marginBottom: 28 }}>
            <thead>
              <tr>
                {['Branch', 'Entries', 'Income', 'Expense', 'Net'].map(h => (
                  <th key={h} style={{ textAlign: h === 'Branch' ? 'left' : 'right' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {branchRows.map(([code, d]) => {
                const n = d.income - d.expense;
                return (
                  <tr key={code}>
                    <td style={{ fontWeight: 600 }}>{label(code)}</td>
                    <td style={{ textAlign: 'right', color: '#64748b' }}>{d.count}</td>
                    <td style={{ textAlign: 'right', color: '#059669' }}>{fmtLKR(d.income)}</td>
                    <td style={{ textAlign: 'right', color: '#dc2626' }}>{fmtLKR(d.expense)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700, color: n >= 0 ? '#059669' : '#dc2626' }}>{fmtLKR(n)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      <h3 className="report-section">Entries</h3>
      <table>
        <thead>
          <tr>
            <th style={{ textAlign: 'left' }}>Date</th>
            <th style={{ textAlign: 'left' }}>Type</th>
            <th style={{ textAlign: 'left' }}>Category</th>
            {location === 'ALL' && <th style={{ textAlign: 'left' }}>Location</th>}
            <th style={{ textAlign: 'left' }}>Description</th>
            <th style={{ textAlign: 'right' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 ? (
            <tr><td colSpan={6} style={{ textAlign: 'center', color: '#94a3b8', padding: 30 }}>No finance entries found for the selected period.</td></tr>
          ) : (
            entries.map(e => (
              <tr key={e.id}>
                <td style={{ whiteSpace: 'nowrap' }}>{format(new Date(e.date + 'T00:00:00'), 'MMM dd, yyyy')}</td>
                <td style={{ color: e.type === 'INCOME' ? '#059669' : '#dc2626', fontWeight: 600 }}>{e.type === 'INCOME' ? 'Income' : 'Expense'}</td>
                <td>{e.category}</td>
                {location === 'ALL' && <td>{e.location || '—'}</td>}
                <td style={{ color: '#64748b' }}>{e.description || '—'}</td>
                <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap', color: e.type === 'INCOME' ? '#059669' : '#dc2626' }}>
                  {e.type === 'EXPENSE' ? '−' : ''}{fmtLKR(amount(e))}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </ReportShell>
  );
}

export default function FinanceReportPage() {
  return <Suspense><FinanceReport /></Suspense>;
}
