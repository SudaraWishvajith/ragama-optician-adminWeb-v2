'use client';
import { useEffect, useState } from 'react';
import AppLayout from '@/components/AppLayout';

export default function StaffPage() {
  const [staffList, setStaffList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modals state
  const [showFormModal, setShowFormModal] = useState(false);
  const [viewingStaff, setViewingStaff] = useState<any>(null); // For read-only view
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const initialFormState = {
    // General & Employment Details
    reg_date: new Date().toISOString().slice(0, 10),
    status: 'Active',
    epf_or_casual: '',
    epf_no: '',
    full_name: '',
    short_name: '',
    address: '',
    id_no: '',
    contact_no: '',
    civil_status: '',
    sex: '',
    staff_group: '',
    branch_code: '',
    pay_sheet_order_no: '',
    designation: '',
    // Salary & Financial Details
    basic_salary: 0,
    incentive: 0,
    budgetary_allowance: 0,
    allowance: 0,
    target_allowance: 0,
    monthly_sales_target: 0,
    outdoor_commission: 0,
    other: 0,
    ot_rate: 0,
    pay_mode: 'Cash',
  };

  const [form, setForm] = useState(initialFormState);

  const fetchStaff = async () => {
    setLoading(true);
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    try {
      const res = await fetch(`/api/staff${query}`);
      const data = await res.json();
      setStaffList(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchStaff, 300); // debounce search
    return () => clearTimeout(timer);
  }, [search]);

  const openAdd = () => {
    setEditing(null);
    setForm(initialFormState);
    setShowFormModal(true);
  };

  const openEdit = (staff: any) => {
    setEditing(staff);
    setForm({
      reg_date: staff.reg_date || '',
      status: staff.status || 'Active',
      epf_or_casual: staff.epf_or_casual || '',
      epf_no: staff.epf_no || '',
      full_name: staff.full_name || '',
      short_name: staff.short_name || '',
      address: staff.address || '',
      id_no: staff.id_no || '',
      contact_no: staff.contact_no || '',
      civil_status: staff.civil_status || '',
      sex: staff.sex || '',
      staff_group: staff.staff_group || '',
      branch_code: staff.branch_code || '',
      pay_sheet_order_no: staff.pay_sheet_order_no || '',
      designation: staff.designation || '',
      basic_salary: staff.basic_salary || 0,
      incentive: staff.incentive || 0,
      budgetary_allowance: staff.budgetary_allowance || 0,
      allowance: staff.allowance || 0,
      target_allowance: staff.target_allowance || 0,
      monthly_sales_target: staff.monthly_sales_target || 0,
      outdoor_commission: staff.outdoor_commission || 0,
      other: staff.other || 0,
      ot_rate: staff.ot_rate || 0,
      pay_mode: staff.pay_mode || 'Cash',
    });
    setShowFormModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/staff/${editing.id}` : '/api/staff';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const d = await res.json();
        alert(`Error: ${d.error}`);
        setSaving(false);
        return;
      }

      setShowFormModal(false);
      fetchStaff();
    } catch (err: any) {
      alert(`Error saving staff: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete staff member "${name}"?`)) return;
    try {
      const res = await fetch(`/api/staff/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json();
        alert(`Error: ${d.error}`);
        return;
      }
      fetchStaff();
    } catch (err: any) {
      alert(`Error deleting staff: ${err.message}`);
    }
  };

  const fmtLKR = (n: number) => `LKR ${Number(n).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <AppLayout>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Staff Management</h1>
            <p className="page-subtitle">{staffList.length} staff members registered</p>
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ Add Staff</button>
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <input 
          className="form-input" 
          placeholder="Search by name, reg no or group..." 
          value={search} 
          onChange={(e) => setSearch(e.target.value)} 
          style={{ maxWidth: 400 }}
        />
      </div>

      {loading ? (
        <div className="loading-wrap"><div className="spinner" /></div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Reg No</th>
                <th>Full Name</th>
                <th>Designation</th>
                <th>Group</th>
                <th>Status</th>
                <th>Pay Mode</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffList.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>
                    No staff found.
                  </td>
                </tr>
              ) : (
                staffList.map((s) => (
                  <tr key={s.id} onClick={() => setViewingStaff(s)} style={{ cursor: 'pointer' }} className="hover-row">
                    <td style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{s.reg_no}</td>
                    <td style={{ fontWeight: 600 }}>{s.full_name}</td>
                    <td>{s.designation || '—'}</td>
                    <td>{s.staff_group || '—'}</td>
                    <td>
                      <span className={`badge ${s.status === 'Active' ? 'badge-success' : 'badge-danger'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td>{s.pay_mode}</td>
                    <td>
                      <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); openEdit(s); }}>Edit</button>
                      {' '}
                      <button className="btn btn-danger btn-sm" onClick={(e) => { e.stopPropagation(); handleDelete(s.id, s.full_name); }}>Delete</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW MODAL */}
      {viewingStaff && (
        <div className="modal-overlay">
          <div className="modal modal-lg">
            <div className="modal-header">
              <h2 className="modal-title">Staff Details</h2>
              <button className="modal-close" onClick={() => setViewingStaff(null)}>✕</button>
            </div>
            
            <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '24px' }}>
                <div className="card">
                  <h3 style={{ marginBottom: '16px', color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '8px' }}>Profile</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '12px', fontSize: '0.9rem' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Full Name</div>
                    <div style={{ fontWeight: 500 }}>{viewingStaff.full_name}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Short Name</div>
                    <div>{viewingStaff.short_name || '—'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>ID No</div>
                    <div>{viewingStaff.id_no || '—'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Contact No</div>
                    <div>{viewingStaff.contact_no || '—'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Sex</div>
                    <div>{viewingStaff.sex || '—'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Civil Status</div>
                    <div>{viewingStaff.civil_status || '—'}</div>

                    <div style={{ color: 'var(--text-muted)' }}>Branch Code</div>
                    <div>{viewingStaff.branch_code || 'All Branches'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Address</div>
                    <div>{viewingStaff.address || '—'}</div>
                  </div>
                </div>

                <div className="card">
                  <h3 style={{ marginBottom: '16px', color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '8px' }}>Employment</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '12px', fontSize: '0.9rem' }}>
                    <div style={{ color: 'var(--text-muted)' }}>Status</div>
                    <div><span className={`badge ${viewingStaff.status === 'Active' ? 'badge-success' : 'badge-danger'}`}>{viewingStaff.status}</span></div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Reg No</div>
                    <div style={{ fontFamily: 'monospace' }}>{viewingStaff.reg_no}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Designation</div>
                    <div>{viewingStaff.designation || '—'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Group</div>
                    <div>{viewingStaff.staff_group || '—'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Reg Date</div>
                    <div>{viewingStaff.reg_date || '—'}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>EPF/Casual</div>
                    <div>{viewingStaff.epf_or_casual || '—'} {viewingStaff.epf_no && `(${viewingStaff.epf_no})`}</div>
                    
                    <div style={{ color: 'var(--text-muted)' }}>Pay Sheet Order</div>
                    <div>{viewingStaff.pay_sheet_order_no || '—'}</div>
                  </div>
                </div>
              </div>

              <div className="card" style={{ marginBottom: '16px' }}>
                <h3 style={{ marginBottom: '16px', color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: '8px' }}>Payroll Details</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', fontSize: '0.9rem' }}>
                  <div><span style={{ color: 'var(--text-muted)' }}>Pay Mode:</span> <br/><b>{viewingStaff.pay_mode}</b></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Basic Salary:</span> <br/><b>Rs. {Number(viewingStaff.basic_salary).toLocaleString()}</b></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Budgetary Allowance:</span> <br/><b>Rs. {Number(viewingStaff.budgetary_allowance).toLocaleString()}</b></div>
                  
                  <div><span style={{ color: 'var(--text-muted)' }}>Allowance:</span> <br/><b>Rs. {Number(viewingStaff.allowance).toLocaleString()}</b></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Target Allowance:</span> <br/><b>Rs. {Number(viewingStaff.target_allowance).toLocaleString()}</b></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Outdoor Comm.:</span> <br/><b>Rs. {Number(viewingStaff.outdoor_commission).toLocaleString()}</b></div>
                  
                  <div><span style={{ color: 'var(--text-muted)' }}>Incentive:</span> <br/><b>Rs. {Number(viewingStaff.incentive).toLocaleString()}</b></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>Other:</span> <br/><b>Rs. {Number(viewingStaff.other).toLocaleString()}</b></div>
                  <div><span style={{ color: 'var(--text-muted)' }}>OT Rate:</span> <br/><b>Rs. {Number(viewingStaff.ot_rate).toLocaleString()}</b></div>
                </div>
              </div>
            </div>
            <div className="modal-footer" style={{ borderTop: '1px solid var(--border)', padding: '16px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button className="btn btn-secondary" onClick={() => setViewingStaff(null)}>Close</button>
              <button className="btn btn-primary" onClick={() => { setViewingStaff(null); openEdit(viewingStaff); }}>Edit Details</button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT MODAL */}
      {showFormModal && (
        <div className="modal-overlay">
          <div className="modal modal-lg">
            <div className="modal-header">
              <h2 className="modal-title">{editing ? 'Edit Staff Member' : 'Add Staff Member'}</h2>
              <button className="modal-close" onClick={() => setShowFormModal(false)}>✕</button>
            </div>
            
            <form onSubmit={handleSave}>
              <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                
                {/* Panel 1: General & Employment Details */}
                <h3 style={{ marginBottom: 16, color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
                  General & Employment Details
                </h3>
                
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Reg Date</label>
                    <input type="date" className="form-input" value={form.reg_date} onChange={(e) => setForm(f => ({ ...f, reg_date: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Status *</label>
                    <select className="form-input" required value={form.status} onChange={(e) => setForm(f => ({ ...f, status: e.target.value }))}>
                      <option value="Active">Active</option>
                      <option value="Deactivated">Deactivated</option>
                    </select>
                  </div>
                  {editing && (
                    <div className="form-group">
                      <label className="form-label">Reg No</label>
                      <input className="form-input" value={editing.reg_no} disabled style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)' }} />
                    </div>
                  )}
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">EPF or Casual</label>
                    <select className="form-input" value={form.epf_or_casual} onChange={(e) => setForm(f => ({ ...f, epf_or_casual: e.target.value }))}>
                      <option value="">Select...</option>
                      <option value="EPF">EPF</option>
                      <option value="Casual">Casual</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">EPF No</label>
                    <input className="form-input" value={form.epf_no} onChange={(e) => setForm(f => ({ ...f, epf_no: e.target.value }))} placeholder="e.g. 123456" />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input className="form-input" required value={form.full_name} onChange={(e) => setForm(f => ({ ...f, full_name: e.target.value }))} placeholder="Kasun Perera" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Short Name</label>
                    <input className="form-input" value={form.short_name} onChange={(e) => setForm(f => ({ ...f, short_name: e.target.value }))} placeholder="Kasun" />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Address</label>
                  <input className="form-input" value={form.address} onChange={(e) => setForm(f => ({ ...f, address: e.target.value }))} placeholder="123 Main St, Colombo" />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">ID No</label>
                    <input className="form-input" value={form.id_no} onChange={(e) => setForm(f => ({ ...f, id_no: e.target.value }))} placeholder="NIC / Passport" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Contact No</label>
                    <input className="form-input" value={form.contact_no} onChange={(e) => setForm(f => ({ ...f, contact_no: e.target.value }))} placeholder="+94 77 123 4567" />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Civil Status</label>
                    <select className="form-input" value={form.civil_status} onChange={(e) => setForm(f => ({ ...f, civil_status: e.target.value }))}>
                      <option value="">Select...</option>
                      <option value="Married">Married</option>
                      <option value="Unmarried">Unmarried</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Sex</label>
                    <select className="form-input" value={form.sex} onChange={(e) => setForm(f => ({ ...f, sex: e.target.value }))}>
                      <option value="">Select...</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Group</label>
                    <select className="form-input" value={form.staff_group} onChange={(e) => setForm(f => ({ ...f, staff_group: e.target.value }))}>
                      <option value="">Select...</option>
                      <option value="Executive Staff">Executive Staff</option>
                      <option value="Office Staff">Office Staff</option>
                      <option value="Factory Staff">Factory Staff</option>
                      <option value="Mechanical Staff">Mechanical Staff</option>
                      <option value="Route Managers">Route Managers</option>
                      <option value="Drivers">Drivers</option>
                      <option value="Bungalow Allowance">Bungalow Allowance</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Branch Code</label>
                    <input className="form-input" value={form.branch_code} onChange={(e) => setForm(f => ({ ...f, branch_code: e.target.value.toUpperCase() }))} placeholder="e.g. MB" />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Designation</label>
                    <input className="form-input" value={form.designation} onChange={(e) => setForm(f => ({ ...f, designation: e.target.value }))} placeholder="e.g. Optometrist" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pay Sheet Order No</label>
                    <input className="form-input" value={form.pay_sheet_order_no} onChange={(e) => setForm(f => ({ ...f, pay_sheet_order_no: e.target.value }))} />
                  </div>
                </div>

                {/* Panel 2: Salary & Financial Details */}
                <h3 style={{ marginTop: 32, marginBottom: 16, color: 'var(--primary)', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
                  Salary & Financial Details
                </h3>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Basic Salary</label>
                    <input type="number" step="0.01" className="form-input" value={form.basic_salary} onChange={(e) => setForm(f => ({ ...f, basic_salary: parseFloat(e.target.value) || 0 }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Incentive</label>
                    <input type="number" step="0.01" className="form-input" value={form.incentive} onChange={(e) => setForm(f => ({ ...f, incentive: parseFloat(e.target.value) || 0 }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Budgetary Allowance</label>
                    <input type="number" step="0.01" className="form-input" value={form.budgetary_allowance} onChange={(e) => setForm(f => ({ ...f, budgetary_allowance: parseFloat(e.target.value) || 0 }))} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Allowance</label>
                    <input type="number" step="0.01" className="form-input" value={form.allowance} onChange={(e) => setForm(f => ({ ...f, allowance: parseFloat(e.target.value) || 0 }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Target Allowance</label>
                    <input type="number" step="0.01" className="form-input" value={form.target_allowance} onChange={(e) => setForm(f => ({ ...f, target_allowance: parseFloat(e.target.value) || 0 }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Outdoor Commission</label>
                    <input type="number" step="0.01" className="form-input" value={form.outdoor_commission} onChange={(e) => setForm(f => ({ ...f, outdoor_commission: parseFloat(e.target.value) || 0 }))} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Monthly Sales Target</label>
                    <input type="number" step="0.01" className="form-input" value={form.monthly_sales_target} onChange={(e) => setForm(f => ({ ...f, monthly_sales_target: parseFloat(e.target.value) || 0 }))} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Other</label>
                    <input type="number" step="0.01" className="form-input" value={form.other} onChange={(e) => setForm(f => ({ ...f, other: parseFloat(e.target.value) || 0 }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">OT Rate (Per H)</label>
                    <input type="number" step="0.01" className="form-input" value={form.ot_rate} onChange={(e) => setForm(f => ({ ...f, ot_rate: parseFloat(e.target.value) || 0 }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pay Mode *</label>
                    <select className="form-input" required value={form.pay_mode} onChange={(e) => setForm(f => ({ ...f, pay_mode: e.target.value }))}>
                      <option value="Cash">Cash</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>

              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowFormModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
