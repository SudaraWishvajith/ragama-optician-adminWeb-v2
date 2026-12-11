'use client';
import { useEffect, useState } from 'react';
import AppLayout from '@/components/AppLayout';

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  notes: string;
  is_active: number;
  branch_name: string;
  branch_code: string;
  created_at: string;
};

const ROLE_COLORS: Record<string, { bg: string; color: string; label: string }> = {
  ADMIN:  { bg: 'rgba(99,102,241,0.15)',  color: '#6366f1', label: 'Admin' },
  USER:   { bg: 'rgba(16,185,129,0.15)',  color: '#10b981', label: 'Employee' },
  DOCTOR: { bg: 'rgba(243,124,44,0.15)', color: '#F37C2C', label: 'Doctor' },
  LAB:    { bg: 'rgba(37,99,235,0.12)',  color: '#2563eb', label: 'Lab Staff' },
};

const EMPTY_FORM = {
  name: '', email: '', password: '', role: 'USER', notes: '',
  branch_name: '', branch_code: '', is_active: 1 as number,
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string; code: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const fetchUsers = () => {
    setLoading(true);
    fetch('/api/users')
      .then(r => r.json())
      .then(d => { setUsers(Array.isArray(d) ? d : []); setLoading(false); });
  };

  const fetchBranches = () => {
    fetch('/api/branches')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setBranches(d); });
  };

  useEffect(() => { fetchUsers(); fetchBranches(); }, []);

  const openAdd = () => {
    setEditUser(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowModal(true);
  };

  const openEdit = (u: User) => {
    setEditUser(u);
    setForm({
      name: u.name, email: u.email, password: '', role: u.role,
      notes: u.notes || '', branch_name: u.branch_name || '',
      branch_code: u.branch_code || '', is_active: u.is_active,
    });
    setError('');
    setShowModal(true);
  };

  const handleBranchSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const code = e.target.value;
    if (code === '__custom__') {
      setForm(f => ({ ...f, branch_code: '', branch_name: '' }));
      return;
    }
    const branch = branches.find(b => b.code === code);
    if (branch) {
      setForm(f => ({ ...f, branch_code: branch.code, branch_name: branch.name }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError('');

    if (!form.branch_code) { setError('Branch code is required.'); setSaving(false); return; }
    if (!form.branch_name) { setError('Branch name is required.'); setSaving(false); return; }

    const payload = {
      ...form,
      branch_code: form.branch_code.toUpperCase().trim(),
      branch_name: form.branch_name.trim(),
      is_active: form.is_active === 1,
    };

    const url = editUser ? `/api/users/${editUser.id}` : '/api/users';
    const method = editUser ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const d = await res.json();
      setError(d.error || 'An error occurred');
      setSaving(false);
      return;
    }

    setSaving(false);
    setShowModal(false);
    fetchUsers();
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete user "${name}"? They will lose access immediately.`)) return;
    await fetch(`/api/users/${id}`, { method: 'DELETE' });
    fetchUsers();
  };

  const handleToggleActive = async (u: User) => {
    await fetch(`/api/users/${u.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: u.name, role: u.role, notes: u.notes,
        branch_name: u.branch_name, branch_code: u.branch_code,
        is_active: u.is_active === 1 ? 0 : 1,
      }),
    });
    fetchUsers();
  };

  const filtered = users.filter(u =>
    !search ||
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.branch_code?.toLowerCase().includes(search.toLowerCase()) ||
    u.branch_name?.toLowerCase().includes(search.toLowerCase())
  );

  const isCustomBranch = !branches.some(b => b.code === form.branch_code) && (form.branch_code !== '');

  return (
    <AppLayout>
      {/* Page Header */}
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 className="page-title">User Management</h1>
            <p className="page-subtitle">Manage employee login accounts and branch assignments</p>
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ Add User</button>
        </div>
      </div>

      {/* Summary chips */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        {(['ADMIN', 'USER', 'DOCTOR', 'LAB'] as const).map(role => {
          const count = users.filter(u => u.role === role && u.is_active === 1).length;
          const cfg = ROLE_COLORS[role];
          return (
            <div key={role} style={{ padding: '6px 14px', borderRadius: 20, background: cfg.bg, color: cfg.color, fontSize: '0.8rem', fontWeight: 600 }}>
              {count} {cfg.label}{count !== 1 ? 's' : ''}
            </div>
          );
        })}
        <div style={{ padding: '6px 14px', borderRadius: 20, background: 'rgba(156,163,175,0.15)', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600 }}>
          {users.filter(u => u.is_active === 0).length} Inactive
        </div>
      </div>

      {/* Search */}
      <div style={{ marginBottom: 16 }}>
        <input
          className="form-input"
          style={{ maxWidth: 360 }}
          placeholder="🔍  Search by name, email or branch…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="loading-wrap"><div className="spinner" /></div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Branch</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
                  {search ? 'No users match your search' : 'No users yet'}
                </td></tr>
              ) : filtered.map(u => {
                const rc = ROLE_COLORS[u.role] ?? ROLE_COLORS.USER;
                return (
                  <tr key={u.id} style={{ opacity: u.is_active === 0 ? 0.55 : 1 }}>
                    {/* User */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 36, height: 36, borderRadius: 10, background: rc.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.9rem', color: rc.color, flexShrink: 0 }}>
                          {u.name?.charAt(0)?.toUpperCase() ?? '?'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{u.name}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    {/* Role */}
                    <td>
                      <span style={{ padding: '3px 10px', borderRadius: 12, background: rc.bg, color: rc.color, fontSize: '0.78rem', fontWeight: 700 }}>
                        {rc.label}
                      </span>
                    </td>
                    {/* Branch */}
                    <td>
                      {u.branch_code ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ padding: '2px 8px', borderRadius: 8, background: 'rgba(243,124,44,0.12)', color: 'var(--accent)', fontSize: '0.75rem', fontWeight: 800, letterSpacing: '0.04em' }}>
                            {u.branch_code}
                          </span>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{u.branch_name}</span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>—</span>
                      )}
                    </td>
                    {/* Status */}
                    <td>
                      <button
                        onClick={() => handleToggleActive(u)}
                        style={{ padding: '3px 10px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, background: u.is_active === 1 ? 'rgba(16,185,129,0.15)' : 'rgba(220,38,38,0.12)', color: u.is_active === 1 ? '#10b981' : '#dc2626' }}
                        title="Click to toggle"
                      >
                        {u.is_active === 1 ? '● Active' : '○ Inactive'}
                      </button>
                    </td>
                    {/* Created */}
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    {/* Actions */}
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEdit(u)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(u.id, u.name)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <h2 className="modal-title">{editUser ? 'Edit User' : 'Add New User'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <form onSubmit={handleSave}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {error && <div className="error-msg" style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--danger-bg)', border: '1px solid var(--danger-border)', color: 'var(--danger)', fontSize: '0.85rem' }}>⚠️ {error}</div>}

                {/* Name + Email row */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Full Name *</label>
                    <input className="form-input" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Kasun Perera" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Email *</label>
                    <input type="email" className="form-input" required disabled={!!editUser} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="staff@optics.com" />
                  </div>
                </div>

                {/* Password + Role row */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">{editUser ? 'New Password' : 'Password *'}</label>
                    <input type="password" className="form-input" required={!editUser} minLength={6} value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder={editUser ? 'Leave blank to keep' : 'Min. 6 characters'} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Role *</label>
                    <select className="form-input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                      <option value="USER">Employee (User)</option>
                      <option value="ADMIN">Admin</option>
                      <option value="DOCTOR">Doctor</option>
                      <option value="LAB">Lab Staff</option>
                    </select>
                  </div>
                </div>

                {/* Branch section */}
                <div style={{ background: 'rgba(243,124,44,0.06)', border: '1px solid rgba(243,124,44,0.2)', borderRadius: 10, padding: '14px 16px' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                    📍 Branch Assignment
                  </div>



                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Branch Name *</label>
                      <input
                        className="form-input"
                        required
                        value={form.branch_name}
                        onChange={e => setForm(f => ({ ...f, branch_name: e.target.value }))}
                        placeholder="e.g. Ragama"
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Branch Code *</label>
                      <input
                        className="form-input"
                        required
                        maxLength={8}
                        value={form.branch_code}
                        onChange={e => setForm(f => ({ ...f, branch_code: e.target.value.toUpperCase() }))}
                        placeholder="e.g. RG"
                        style={{ textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}
                      />
                    </div>
                  </div>
                  <p style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 6 }}>
                    The branch code will be used as prefix for all records created by this user (e.g. <strong>{form.branch_code || 'RG'}-PAT-2026-0001</strong>)
                  </p>
                </div>

                {/* Notes + Active (edit only) */}
                <div style={{ display: 'grid', gridTemplateColumns: editUser ? '1fr auto' : '1fr', gap: 12, alignItems: 'start' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Notes</label>
                    <input className="form-input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional note" />
                  </div>
                  {editUser && (
                    <div className="form-group" style={{ marginBottom: 0, paddingTop: 22 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={form.is_active === 1}
                          onChange={e => setForm(f => ({ ...f, is_active: e.target.checked ? 1 : 0 }))}
                          style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
                        />
                        Active
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
