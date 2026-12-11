'use client';
import { useEffect, useState, useCallback } from 'react';
import AppLayout from '@/components/AppLayout';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const INCOME_CATS = ['Sales Revenue', 'Service Fees', 'Repair Income', 'Other Income'];
const EXPENSE_CATS = ['Stock Purchase', 'Rent', 'Utilities', 'Salaries', 'Marketing', 'Maintenance', 'Other Expense'];

export default function FinancePage() {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ type: 'INCOME', category: 'Sales Revenue', amount: '', description: '', location: '', date: format(new Date(), 'yyyy-MM-dd') });
  const [saving, setSaving] = useState(false);
  const [locations, setLocations] = useState<any[]>([]);
  const [locationFilter, setLocationFilter] = useState('ALL');

  useEffect(() => {
    fetch('/api/locations').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setLocations(data);
      else setLocations([]);
    }).catch(() => setLocations([]));
  }, []);

  const fetchEntries = useCallback(() => {
    setLoading(true);
    fetch(`/api/finance?from=${startDate}&to=${endDate}&location=${locationFilter}`)
      .then(r => r.json())
      .then(d => { setEntries(d); setLoading(false); });
  }, [startDate, endDate, locationFilter]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const income = entries.filter(e => e.type === 'INCOME').reduce((s, e) => s + e.amount, 0);
  const expense = entries.filter(e => e.type === 'EXPENSE').reduce((s, e) => s + e.amount, 0);
  const profit = income - expense;
  const fmt = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

  // Group by date for chart
  const dateMap: Record<string, { income: number; expense: number }> = {};
  entries.forEach(e => {
    if (!dateMap[e.date]) dateMap[e.date] = { income: 0, expense: 0 };
    if (e.type === 'INCOME') dateMap[e.date].income += e.amount;
    else dateMap[e.date].expense += e.amount;
  });
  const dates = Object.keys(dateMap).sort();
  const chartData = {
    labels: dates,
    datasets: [
      { label: 'Income', data: dates.map(d => dateMap[d].income), backgroundColor: 'rgba(16,185,129,0.7)', borderRadius: 4 },
      { label: 'Expense', data: dates.map(d => dateMap[d].expense), backgroundColor: 'rgba(239,68,68,0.7)', borderRadius: 4 },
    ],
  };
  const chartOptions = {
    responsive: true,
    plugins: { legend: { labels: { color: '#94a3b8' } } },
    scales: {
      x: { ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
      y: { ticks: { color: '#94a3b8', callback: (v: any) => `LKR ${v.toLocaleString()}` }, grid: { color: 'rgba(255,255,255,0.05)' } },
    },
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await fetch('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount) }),
    });
    setSaving(false);
    setShowModal(false);
    setForm({ type: 'INCOME', category: 'Sales Revenue', amount: '', description: '', location: '', date: format(new Date(), 'yyyy-MM-dd') });
    fetchEntries();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this entry?')) return;
    await fetch(`/api/finance/${id}`, { method: 'DELETE' });
    fetchEntries();
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Finance Tracker</h1>
            <p className="page-subtitle">Income and expense management</p>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input 
              type="date" 
              className="form-input" 
              value={startDate} 
              onChange={e => setStartDate(e.target.value)}
              title="Start Date"
            />
            <span style={{ color: 'var(--text-muted)' }}>to</span>
            <input 
              type="date" 
              className="form-input" 
              value={endDate} 
              onChange={e => setEndDate(e.target.value)}
              title="End Date"
            />
            <select className="form-input" style={{ width: 160 }} value={locationFilter} onChange={e => setLocationFilter(e.target.value)}>
              <option value="ALL">All Locations</option>
              {locations.map(l => <option key={l.code} value={l.code}>{l.name} - {l.code}</option>)}
            </select>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Add Entry</button>
            <button
              className="btn btn-secondary"
              style={{ whiteSpace: 'nowrap' }}
              onClick={() => {
                const q = new URLSearchParams({ startDate, endDate, location: locationFilter });
                window.open(`/reports/finance?${q}`, '_blank');
              }}
            >
              📄 Export PDF
            </button>
          </div>
        </div>
      </div>

      <div className="stats-grid" style={{ marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-bg)', color: 'var(--success)' }}>📈</div>
          <div className="stat-label">Total Income</div>
          <div className="stat-value" style={{ fontSize: '1.4rem', color: 'var(--success)' }}>{fmt(income)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>📉</div>
          <div className="stat-label">Total Expenses</div>
          <div className="stat-value" style={{ fontSize: '1.4rem', color: 'var(--danger)' }}>{fmt(expense)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: profit >= 0 ? 'var(--success-bg)' : 'var(--danger-bg)', color: profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>💰</div>
          <div className="stat-label">Net Profit</div>
          <div className="stat-value" style={{ fontSize: '1.4rem', color: profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>{fmt(profit)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--info-bg)', color: 'var(--info)' }}>📋</div>
          <div className="stat-label">Total Entries</div>
          <div className="stat-value">{entries.length}</div>
        </div>
      </div>

      <div className="chart-card" style={{ marginBottom: 24 }}>
        <div className="chart-title">Income vs Expenses</div>
        {loading ? <div className="loading-wrap"><div className="spinner" /></div> : <Bar data={chartData} options={chartOptions as any} />}
      </div>

      <div className="card">
        <div className="section-header" style={{ marginBottom: 16 }}>
          <h3 className="section-title">All Entries</h3>
        </div>
        <div className="table-wrapper" style={{ border: 'none' }}>
          <table className="data-table">
            <thead>
              <tr><th>Date</th><th>Type</th><th>Location</th><th>Category</th><th>Description</th><th>Amount</th><th>Recorded By</th><th>Action</th></tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>No entries for this period</td></tr>
              ) : entries.map((e: any) => (
                <tr key={e._id}>
                  <td>{e.date}</td>
                  <td><span className={`badge ${e.type === 'INCOME' ? 'badge-success' : 'badge-danger'}`}>{e.type}</span></td>
                  <td>{e.location || '—'}</td>
                  <td>{e.category}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{e.description || '—'}</td>
                  <td style={{ fontWeight: 700, color: e.type === 'INCOME' ? 'var(--success)' : 'var(--danger)' }}>
                    {e.type === 'INCOME' ? '+' : '-'} {fmt(e.amount)}
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{e.recordedBy}</td>
                  <td><button className="btn btn-danger btn-sm" onClick={() => handleDelete(e._id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">Add Finance Entry</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Type *</label>
                    <select className="form-input" value={form.type} onChange={e => { setForm(f => ({ ...f, type: e.target.value, category: e.target.value === 'INCOME' ? 'Sales Revenue' : 'Stock Purchase' })); }}>
                      <option value="INCOME">Income</option>
                      <option value="EXPENSE">Expense</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category *</label>
                    <select className="form-input" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                      {(form.type === 'INCOME' ? INCOME_CATS : EXPENSE_CATS).map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Amount (LKR) *</label>
                    <input type="number" step="0.01" min="0" className="form-input" required value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Date *</label>
                    <input type="date" className="form-input" required value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Location</label>
                  <select className="form-input" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}>
                    <option value="">Select Location...</option>
                    {locations.map(l => <option key={l.code} value={l.code}>{l.name} - {l.code}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <input className="form-input" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional description..." />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Add Entry'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
