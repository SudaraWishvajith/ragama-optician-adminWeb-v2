'use client';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/AppLayout';

type StaffSaleRow = {
  staff_name: string;
  invoice_count: number;
  total_payable: number;
  total_paid: number;
  total_due: number;
  monthly_sales_target: number;
};

type SummaryData = {
  summary: StaffSaleRow[];
  grand: Omit<StaffSaleRow, 'staff_name'>;
  year: number;
  month: number;
  startDate: string;
  endDate: string;
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function fmt(n: number) {
  return `Rs. ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pct(part: number, total: number) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export default function StaffSalesPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [data, setData] = useState<SummaryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/staff-sales?year=${year}&month=${month}`);
      if (!res.ok) throw new Error((await res.json()).error ?? 'Failed');
      setData(await res.json());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [year, month]);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - i);

  return (
    <AppLayout>
      <div className="animate-fade-in">
        {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">📈 Staff Sales Summary</h1>
          <p className="page-subtitle">Monthly invoice totals by issuing staff member</p>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 28, alignItems: 'center', flexWrap: 'wrap' }}>
        <select
          className="form-input"
          value={month}
          onChange={e => setMonth(Number(e.target.value))}
          style={{ width: 150 }}
        >
          {MONTHS.map((m, i) => (
            <option key={i + 1} value={i + 1}>{m}</option>
          ))}
        </select>
        <select
          className="form-input"
          value={year}
          onChange={e => setYear(Number(e.target.value))}
          style={{ width: 110 }}
        >
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <button className="btn btn-primary" onClick={fetchData} disabled={loading}>
          {loading ? 'Loading…' : '🔄 Refresh'}
        </button>
      </div>

      {error && (
        <div style={{ padding: '14px 20px', borderRadius: 10, background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', color: 'var(--danger)', marginBottom: 20 }}>
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Period Banner */}
          <div style={{
            padding: '14px 20px', borderRadius: 12, marginBottom: 24,
            background: 'linear-gradient(135deg, var(--accent), var(--accent-dark))',
            color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span style={{ fontWeight: 600, fontSize: '1rem' }}>
              {MONTHS[data.month - 1]} {data.year}
            </span>
            <span style={{ fontSize: '0.875rem', opacity: 0.9 }}>
              {data.startDate} → {data.endDate}
            </span>
          </div>

          {/* Grand Total Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 28 }}>
            {[
              { label: 'Total Invoices', value: data.grand.invoice_count.toString(), color: 'var(--info)', bg: 'var(--info-bg)', icon: '🧾' },
              { label: 'Total Payable', value: fmt(data.grand.total_payable), color: 'var(--accent)', bg: 'var(--accent-light)', icon: '💳' },
              { label: 'Total Collected', value: fmt(data.grand.total_paid), color: 'var(--success)', bg: 'var(--success-bg)', icon: '✅' },
              { label: 'Total Outstanding', value: fmt(data.grand.total_due), color: 'var(--danger)', bg: 'var(--danger-bg)', icon: '⏳' },
            ].map(c => (
              <div key={c.label} className="card" style={{ borderLeft: `4px solid ${c.color}`, background: c.bg }}>
                <div style={{ fontSize: '1.4rem', marginBottom: 6 }}>{c.icon}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>{c.label}</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: c.color }}>{c.value}</div>
              </div>
            ))}
          </div>

          {/* Staff Table */}
          {data.summary.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>📭</div>
              <div style={{ fontWeight: 600 }}>No invoices found for this period</div>
              <div style={{ fontSize: '0.875rem', marginTop: 6 }}>Try a different month or check that invoices have an "Issued By" value.</div>
            </div>
          ) : (
            <div className="card">
              <h3 style={{ marginBottom: 18, fontWeight: 700, fontSize: '1rem' }}>Breakdown by Staff Member</h3>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Staff Name</th>
                      <th style={{ textAlign: 'center' }}>Invoices</th>
                      <th style={{ textAlign: 'right' }}>Target</th>
                      <th style={{ textAlign: 'center' }}>Target %</th>
                      <th style={{ textAlign: 'right' }}>Total Payable</th>
                      <th style={{ textAlign: 'right' }}>Collected</th>
                      <th style={{ textAlign: 'right' }}>Outstanding</th>
                      <th style={{ textAlign: 'center' }}>Share %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.summary.map((row, idx) => (
                      <tr key={row.staff_name}>
                        <td style={{ color: 'var(--text-muted)', width: 36 }}>{idx + 1}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{row.staff_name}</div>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className="badge badge-info">{row.invoice_count}</span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(row.monthly_sales_target)}</td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: pct(row.total_payable, row.monthly_sales_target) >= 100 ? 'var(--success)' : (pct(row.total_payable, row.monthly_sales_target) >= 50 ? 'var(--warning)' : 'var(--danger)') }}>
                              {pct(row.total_payable, row.monthly_sales_target)}%
                            </div>
                            <div style={{ width: 60, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                              <div style={{
                                height: '100%',
                                width: `${Math.min(100, pct(row.total_payable, row.monthly_sales_target))}%`,
                                background: pct(row.total_payable, row.monthly_sales_target) >= 100 ? 'var(--success)' : (pct(row.total_payable, row.monthly_sales_target) >= 50 ? 'var(--warning)' : 'var(--danger)'),
                                borderRadius: 3,
                                transition: 'width 0.6s ease',
                              }} />
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{fmt(row.total_payable)}</td>
                        <td style={{ textAlign: 'right', color: 'var(--success)', fontWeight: 500 }}>{fmt(row.total_paid)}</td>
                        <td style={{ textAlign: 'right', color: row.total_due > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                          {fmt(row.total_due)}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent)' }}>
                              {pct(row.total_payable, data.grand.total_payable)}%
                            </div>
                            {/* Mini bar */}
                            <div style={{ width: 60, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                              <div style={{
                                height: '100%',
                                width: `${pct(row.total_payable, data.grand.total_payable)}%`,
                                background: 'var(--accent)',
                                borderRadius: 3,
                                transition: 'width 0.6s ease',
                              }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: 'var(--accent-light)', fontWeight: 700 }}>
                      <td colSpan={2} style={{ paddingLeft: 12, color: 'var(--accent)' }}>Grand Total</td>
                      <td style={{ textAlign: 'center', color: 'var(--accent)' }}>{data.grand.invoice_count}</td>
                      <td style={{ textAlign: 'right', color: 'var(--accent)' }}>{fmt(data.grand.monthly_sales_target)}</td>
                      <td style={{ textAlign: 'center', color: 'var(--accent)' }}>{pct(data.grand.total_payable, data.grand.monthly_sales_target)}%</td>
                      <td style={{ textAlign: 'right', color: 'var(--accent)' }}>{fmt(data.grand.total_payable)}</td>
                      <td style={{ textAlign: 'right', color: 'var(--success)' }}>{fmt(data.grand.total_paid)}</td>
                      <td style={{ textAlign: 'right', color: data.grand.total_due > 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {fmt(data.grand.total_due)}
                      </td>
                      <td style={{ textAlign: 'center', color: 'var(--accent)' }}>100%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
    </AppLayout>
  );
}
