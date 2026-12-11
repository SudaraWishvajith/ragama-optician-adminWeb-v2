'use client';
import { useEffect, useState } from 'react';
import AppLayout from '@/components/AppLayout';

interface Stats {
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  todayRevenue: number;
  todaySalesCount: number;
  monthIncome: number;
  monthExpense: number;
  monthProfit: number;
  todayFootCount: number;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  // Channel Analytics State
  const [channelStats, setChannelStats] = useState<any>(null);
  const [channelDoctors, setChannelDoctors] = useState<any[]>([]);
  const [channelLoading, setChannelLoading] = useState(true);
  const [channelFilters, setChannelFilters] = useState({
    startDate: '',
    endDate: '',
    doctorId: 'ALL'
  });

  // Finance Analytics State
  const [financeStats, setFinanceStats] = useState<any>(null);
  const [financeLocations, setFinanceLocations] = useState<any[]>([]);
  const [financeLoading, setFinanceLoading] = useState(true);
  const [financeFilters, setFinanceFilters] = useState({
    startDate: '',
    endDate: '',
    location: 'ALL'
  });

  // Branch Analytics State
  const [branchStats, setBranchStats] = useState<any[]>([]);
  const [branchLoading, setBranchLoading] = useState(true);
  const [branchFilters, setBranchFilters] = useState({
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((data) => { setStats(data); setLoading(false); });
  }, []);

  useEffect(() => {
    setChannelLoading(true);
    const params = new URLSearchParams();
    if (channelFilters.startDate) params.append('startDate', channelFilters.startDate);
    if (channelFilters.endDate) params.append('endDate', channelFilters.endDate);
    if (channelFilters.doctorId !== 'ALL') params.append('doctorId', channelFilters.doctorId);

    fetch(`/api/channel-analytics?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.stats) setChannelStats(data.stats);
        if (data.doctors) setChannelDoctors(data.doctors);
        setChannelLoading(false);
      });
  }, [channelFilters]);

  useEffect(() => {
    setFinanceLoading(true);
    const params = new URLSearchParams();
    if (financeFilters.startDate) params.append('startDate', financeFilters.startDate);
    if (financeFilters.endDate) params.append('endDate', financeFilters.endDate);
    if (financeFilters.location !== 'ALL') params.append('location', financeFilters.location);

    fetch(`/api/finance-analytics?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.stats) setFinanceStats(data.stats);
        if (data.locations) setFinanceLocations(data.locations);
        setFinanceLoading(false);
      });
  }, [financeFilters]);

  useEffect(() => {
    setBranchLoading(true);
    const params = new URLSearchParams();
    if (branchFilters.startDate) params.append('startDate', branchFilters.startDate);
    if (branchFilters.endDate) params.append('endDate', branchFilters.endDate);

    fetch(`/api/branch-analytics?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.stats) setBranchStats(data.stats);
        setBranchLoading(false);
      });
  }, [branchFilters]);

  const fmt = (n: number) => `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <AppLayout>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Ragama Opticians (Pvt) Ltd. — Here&apos;s what&apos;s happening today.</p>
      </div>

      {loading ? (
        <div className="loading-wrap"><div className="spinner" /></div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-glow" style={{ background: '#6366f1' }} />
              <div className="stat-icon" style={{ background: 'rgba(99,102,241,0.15)', color: '#6366f1' }}>📦</div>
              <div className="stat-label">Total Products</div>
              <div className="stat-value">{stats?.totalProducts ?? 0}</div>
              <div className="stat-sub">In inventory</div>
            </div>

            <div className="stat-card">
              <div className="stat-glow" style={{ background: '#f59e0b' }} />
              <div className="stat-icon" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>⚠️</div>
              <div className="stat-label">Low Stock</div>
              <div className="stat-value">{stats?.lowStockProducts ?? 0}</div>
              <div className="stat-sub">{stats?.outOfStockProducts ?? 0} out of stock</div>
            </div>

            <div className="stat-card">
              <div className="stat-glow" style={{ background: '#10b981' }} />
              <div className="stat-icon" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>💰</div>
              <div className="stat-label">Today&apos;s Revenue</div>
              <div className="stat-value" style={{ fontSize: '1.4rem' }}>{fmt(stats?.todayRevenue ?? 0)}</div>
              <div className="stat-sub">{stats?.todaySalesCount ?? 0} sales today</div>
            </div>

            <div className="stat-card">
              <div className="stat-glow" style={{ background: '#3b82f6' }} />
              <div className="stat-icon" style={{ background: 'rgba(59,130,246,0.15)', color: '#3b82f6' }}>👣</div>
              <div className="stat-label">Today&apos;s Foot Count</div>
              <div className="stat-value">{stats?.todayFootCount ?? 0}</div>
              <div className="stat-sub">Visitors today</div>
            </div>
          </div>

          <div className="grid-3" style={{ marginBottom: 28 }}>
            <div className="stat-card">
              <div className="stat-label">Monthly Income</div>
              <div className="stat-value" style={{ fontSize: '1.3rem', color: '#10b981' }}>{fmt(stats?.monthIncome ?? 0)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Monthly Expenses</div>
              <div className="stat-value" style={{ fontSize: '1.3rem', color: '#ef4444' }}>{fmt(stats?.monthExpense ?? 0)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Net Profit (Month)</div>
              <div className="stat-value" style={{ fontSize: '1.3rem', color: (stats?.monthProfit ?? 0) >= 0 ? '#10b981' : '#ef4444' }}>
                {fmt(stats?.monthProfit ?? 0)}
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 className="section-title" style={{ marginBottom: 16 }}>Quick Actions</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { label: '📦 Manage Inventory', href: '/inventory' },
                  { label: '🏭 View Suppliers', href: '/suppliers' },
                  { label: '💰 Finance Tracker', href: '/finance' },
                  { label: '👣 Foot Count Analytics', href: '/foot-count' },
                  { label: '👥 Manage Users', href: '/users' },
                ].map((a) => (
                  <a key={a.href} href={a.href} className="btn btn-secondary" style={{ justifyContent: 'flex-start' }}>
                    {a.label}
                  </a>
                ))}
              </div>
            </div>

            <div className="card">
              <h3 className="section-title" style={{ marginBottom: 16 }}>Stock Alerts</h3>
              {(stats?.outOfStockProducts ?? 0) === 0 && (stats?.lowStockProducts ?? 0) === 0 ? (
                <div className="empty-state">
                  <p>✅ All products are well stocked!</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(stats?.outOfStockProducts ?? 0) > 0 && (
                    <div style={{ padding: '16px', background: 'var(--danger-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(239,68,68,0.2)' }}>
                      <div style={{ color: 'var(--danger)', fontWeight: 600, fontSize: '0.9rem' }}>🚨 Out of Stock</div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 4 }}>
                        {stats?.outOfStockProducts} product(s) have zero stock
                      </div>
                      <a href="/inventory?stockStatus=out" className="btn btn-danger btn-sm" style={{ marginTop: 10 }}>View Products →</a>
                    </div>
                  )}
                  {(stats?.lowStockProducts ?? 0) > 0 && (
                    <div style={{ padding: '16px', background: 'var(--warning-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(245,158,11,0.2)' }}>
                      <div style={{ color: 'var(--warning)', fontWeight: 600, fontSize: '0.9rem' }}>⚠️ Low Stock</div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 4 }}>
                        {stats?.lowStockProducts} product(s) are running low
                      </div>
                      <a href="/inventory?stockStatus=low" className="btn btn-sm" style={{ marginTop: 10, background: 'var(--warning-bg)', color: 'var(--warning)', border: '1px solid rgba(245,158,11,0.3)' }}>View Products →</a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ marginTop: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h3 className="section-title" style={{ margin: 0 }}>Branch Sales Analytics</h3>
              <div style={{ display: 'flex', gap: 12 }}>
                <input 
                  type="date" 
                  className="form-control" 
                  style={{ width: 140 }}
                  value={branchFilters.startDate} 
                  onChange={e => setBranchFilters(prev => ({ ...prev, startDate: e.target.value }))}
                />
                <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-secondary)' }}>to</span>
                <input 
                  type="date" 
                  className="form-control" 
                  style={{ width: 140 }}
                  value={branchFilters.endDate} 
                  onChange={e => setBranchFilters(prev => ({ ...prev, endDate: e.target.value }))}
                />
                <button
                  className="btn btn-secondary"
                  style={{ whiteSpace: 'nowrap' }}
                  onClick={() => {
                    const q = new URLSearchParams();
                    if (branchFilters.startDate) q.append('startDate', branchFilters.startDate);
                    if (branchFilters.endDate) q.append('endDate', branchFilters.endDate);
                    window.open(`/reports/sales?${q}`, '_blank');
                  }}
                >
                  📄 Export PDF
                </button>
              </div>
            </div>

            {branchLoading ? (
              <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
            ) : (
              <div className="stats-grid">
                {branchStats.map((branch, idx) => (
                  <div key={idx} className="stat-card" style={{ borderLeft: '4px solid #6366f1' }}>
                    <div className="stat-label">Branch: {branch.branch_code}</div>
                    <div className="stat-value" style={{ color: '#6366f1', fontSize: '1.4rem' }}>{fmt(branch.total_sales)}</div>
                    <div className="stat-sub">{branch.invoice_count} invoices</div>
                  </div>
                ))}
                {branchStats.length === 0 && (
                  <div className="empty-state" style={{ gridColumn: '1 / -1' }}>No sales data found for the selected period.</div>
                )}
              </div>
            )}
          </div>

          <div className="card" style={{ marginTop: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h3 className="section-title" style={{ margin: 0 }}>Channeling Analytics</h3>
              <div style={{ display: 'flex', gap: 12 }}>
                <input 
                  type="date" 
                  className="form-control" 
                  style={{ width: 140 }}
                  value={channelFilters.startDate} 
                  onChange={e => setChannelFilters(prev => ({ ...prev, startDate: e.target.value }))}
                />
                <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-secondary)' }}>to</span>
                <input 
                  type="date" 
                  className="form-control" 
                  style={{ width: 140 }}
                  value={channelFilters.endDate} 
                  onChange={e => setChannelFilters(prev => ({ ...prev, endDate: e.target.value }))}
                />
                <select 
                  className="form-control" 
                  style={{ width: 180 }}
                  value={channelFilters.doctorId}
                  onChange={e => setChannelFilters(prev => ({ ...prev, doctorId: e.target.value }))}
                >
                  <option value="ALL">All Doctors</option>
                  {channelDoctors.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {channelLoading ? (
              <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
            ) : (
              <div className="stats-grid">
                <div className="stat-card" style={{ borderLeft: '4px solid #6366f1' }}>
                  <div className="stat-label">Total Channels</div>
                  <div className="stat-value">{channelStats?.totalChannels || 0}</div>
                </div>
                <div className="stat-card" style={{ borderLeft: '4px solid #3b82f6' }}>
                  <div className="stat-label">Total Appointments</div>
                  <div className="stat-value">{channelStats?.totalAppointments || 0}</div>
                </div>
                <div className="stat-card" style={{ borderLeft: '4px solid #10b981' }}>
                  <div className="stat-label">Total Revenue</div>
                  <div className="stat-value" style={{ color: '#10b981' }}>{fmt(channelStats?.totalAppointmentRevenue || 0)}</div>
                </div>
                <div className="stat-card" style={{ borderLeft: '4px solid #f59e0b' }}>
                  <div className="stat-label">Center Income</div>
                  <div className="stat-value" style={{ color: '#f59e0b' }}>{fmt(channelStats?.totalCenterIncome || 0)}</div>
                </div>
              </div>
            )}
          </div>

          <div className="card" style={{ marginTop: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h3 className="section-title" style={{ margin: 0 }}>Finance Analytics</h3>
              <div style={{ display: 'flex', gap: 12 }}>
                <input 
                  type="date" 
                  className="form-control" 
                  style={{ width: 140 }}
                  value={financeFilters.startDate} 
                  onChange={e => setFinanceFilters(prev => ({ ...prev, startDate: e.target.value }))}
                />
                <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-secondary)' }}>to</span>
                <input 
                  type="date" 
                  className="form-control" 
                  style={{ width: 140 }}
                  value={financeFilters.endDate} 
                  onChange={e => setFinanceFilters(prev => ({ ...prev, endDate: e.target.value }))}
                />
                <select 
                  className="form-control" 
                  style={{ width: 180 }}
                  value={financeFilters.location}
                  onChange={e => setFinanceFilters(prev => ({ ...prev, location: e.target.value }))}
                >
                  <option value="ALL">All Locations</option>
                  {financeLocations.map((loc, idx) => (
                    <option key={idx} value={loc.code}>{loc.name} - {loc.code}</option>
                  ))}
                </select>
              </div>
            </div>

            {financeLoading ? (
              <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
            ) : (
              <div className="stats-grid">
                <div className="stat-card" style={{ borderLeft: '4px solid #10b981' }}>
                  <div className="stat-label">Total Income</div>
                  <div className="stat-value" style={{ color: '#10b981' }}>{fmt(financeStats?.totalIncome || 0)}</div>
                </div>
                <div className="stat-card" style={{ borderLeft: '4px solid #ef4444' }}>
                  <div className="stat-label">Total Expense</div>
                  <div className="stat-value" style={{ color: '#ef4444' }}>{fmt(financeStats?.totalExpense || 0)}</div>
                </div>
                <div className="stat-card" style={{ borderLeft: `4px solid ${(financeStats?.netProfit || 0) >= 0 ? '#10b981' : '#ef4444'}` }}>
                  <div className="stat-label">Net Profit</div>
                  <div className="stat-value" style={{ color: (financeStats?.netProfit || 0) >= 0 ? '#10b981' : '#ef4444' }}>
                    {fmt(financeStats?.netProfit || 0)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </AppLayout>
  );
}
