'use client';
import { useEffect, useState, useCallback } from 'react';
import AppLayout from '@/components/AppLayout';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler } from 'chart.js';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

export default function FootCountPage() {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<'week' | 'month'>('week');

  const from = range === 'week'
    ? format(subDays(new Date(), 6), 'yyyy-MM-dd')
    : format(startOfMonth(new Date()), 'yyyy-MM-dd');
  const to = range === 'week'
    ? format(new Date(), 'yyyy-MM-dd')
    : format(endOfMonth(new Date()), 'yyyy-MM-dd');

  const fetchRecords = useCallback(() => {
    setLoading(true);
    fetch(`/api/foot-count?from=${from}&to=${to}`)
      .then(r => r.json())
      .then(d => { setRecords(d); setLoading(false); });
  }, [from, to]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const total = records.reduce((s, r) => s + r.count, 0);

  const groupedByDate = records.reduce((acc: any, r: any) => {
    acc[r.date] = (acc[r.date] || 0) + r.count;
    return acc;
  }, {});
  const sortedDates = Object.keys(groupedByDate).sort();
  
  const avg = sortedDates.length ? Math.round(total / sortedDates.length) : 0;
  const peak = sortedDates.length ? Math.max(...Object.values(groupedByDate) as number[]) : 0;

  const chartData = {
    labels: sortedDates,
    datasets: [{
      label: 'Foot Count',
      data: sortedDates.map(d => groupedByDate[d]),
      fill: true,
      borderColor: '#6366f1',
      backgroundColor: 'rgba(99,102,241,0.1)',
      pointBackgroundColor: '#6366f1',
      tension: 0.4,
    }],
  };
  const chartOptions = {
    responsive: true,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c: any) => ` ${c.raw} visitors` } } },
    scales: {
      x: { ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true },
    },
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Foot Count Analytics</h1>
            <p className="page-subtitle">Daily visitor traffic analysis</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={`btn ${range === 'week' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setRange('week')}>This Week</button>
            <button className={`btn ${range === 'month' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setRange('month')}>This Month</button>
          </div>
        </div>
      </div>

      <div className="stats-grid" style={{ marginBottom: 24 }}>
        {[
          { label: 'Total Visitors', value: total, icon: '👥' },
          { label: 'Daily Average', value: avg, icon: '📊' },
          { label: 'Peak Day', value: peak, icon: '🏆' },
          { label: 'Days Recorded', value: sortedDates.length, icon: '📅' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(99,102,241,0.12)', color: 'var(--accent)' }}>{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="chart-card" style={{ marginBottom: 24 }}>
        <div className="chart-title">Visitor Trend</div>
        {loading ? <div className="loading-wrap"><div className="spinner" /></div> : <Line data={chartData} options={chartOptions} />}
      </div>

      <div className="card">
        <div className="section-header">
          <h3 className="section-title">Daily Records</h3>
        </div>
        <div className="table-wrapper" style={{ border: 'none' }}>
          <table className="data-table">
            <thead>
              <tr><th>Date</th><th>Location</th><th>Foot Count</th><th>Notes</th></tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr><td colSpan={4} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>No records for this period</td></tr>
              ) : [...records].sort((a,b) => b.date.localeCompare(a.date)).map((r: any) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.date}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{r.location || '—'}</td>
                  <td style={{ fontWeight: 700, color: 'var(--accent)' }}>{r.count} visitors</td>
                  <td style={{ color: 'var(--text-muted)' }}>{r.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
