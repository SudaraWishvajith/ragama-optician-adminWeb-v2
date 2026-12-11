'use client';
import { useEffect, useState } from 'react';
import AppLayout from '@/components/AppLayout';
import { getCategoryPrefix } from '@/lib/barcode';

const RETURN_STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  PENDING:  { bg: 'rgba(245,158,11,0.15)',  color: '#d97706' },
  CLAIMED:  { bg: 'rgba(16,185,129,0.15)',  color: '#059669' },
  REJECTED: { bg: 'rgba(239,68,68,0.15)',   color: '#dc2626' },
};
const PO_STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  RECEIVED: { bg: 'rgba(16,185,129,0.15)',  color: '#059669' },
  PENDING:  { bg: 'rgba(245,158,11,0.15)',  color: '#d97706' },
  PARTIAL:  { bg: 'rgba(99,102,241,0.15)',  color: '#6366f1' },
};
const CATEGORIES = ['Frames', 'Lenses', 'Sunglasses', 'Contact Lenses', 'Accessories', 'Other'];
const EMPTY_ITEM = { 
  type: 'existing', 
  itemId: '', 
  productName: '', 
  productCode: '', 
  barcode: '', 
  category: 'Frames', 
  sellingPrice: '', 
  lowStockThreshold: '5', 
  quantity: 1, 
  unitCost: '', 
  notes: '' 
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Add/Edit modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', contact: '', email: '', address: '', notes: '' });
  const [saving, setSaving] = useState(false);

  // Detail modal
  const [detailSupplier, setDetailSupplier] = useState<any>(null);
  const [detailReturns, setDetailReturns] = useState<any[]>([]);
  const [detailPurchases, setDetailPurchases] = useState<any[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'info' | 'returns' | 'purchases'>('info');

  // Purchase form
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const [purchaseItems, setPurchaseItems] = useState([{ ...EMPTY_ITEM }]);
  const [purchaseMeta, setPurchaseMeta] = useState({ invoiceNumber: '', purchaseDate: new Date().toISOString().slice(0, 10), status: 'RECEIVED', notes: '' });
  const [nextSeq, setNextSeq] = useState<number | null>(null);

  useEffect(() => {
    if (showPurchaseForm) {
      fetch('/api/products/next-seq').then(r => r.json()).then(d => setNextSeq(d.nextSeq));
    }
  }, [showPurchaseForm]);
  const [purchaseSaving, setPurchaseSaving] = useState(false);
  const [updatingPOStatus, setUpdatingPOStatus] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null); // return _id being updated

  const handleStatusChange = async (returnId: string, newStatus: string) => {
    setUpdatingStatus(returnId);
    try {
      await fetch(`/api/returns/${returnId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supplierClaimStatus: newStatus }),
      });
      // Update local state instantly — no full reload needed
      setDetailReturns(prev =>
        prev.map(r => r.id === returnId ? { ...r, supplierClaimStatus: newStatus } : r)
      );
    } finally {
      setUpdatingStatus(null);
    }
  };

  const fetch_ = () => {
    setLoading(true);
    Promise.all([
      fetch('/api/suppliers').then(r => r.json()),
      fetch('/api/products').then(r => r.json())
    ]).then(([sData, pData]) => {
      setSuppliers(sData);
      setAllProducts(Array.isArray(pData) ? pData : []);
      setLoading(false);
    });
  };
  useEffect(() => { fetch_(); }, []);

  // Open detail panel — fetch supplier + returns + purchases
  const openDetail = async (s: any) => {
    setDetailTab('info');
    setDetailSupplier(s);
    setDetailReturns([]);
    setDetailPurchases([]);
    setShowPurchaseForm(false);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/suppliers/${s.id}`);
      const data = await res.json();
      setDetailReturns(data.returns ?? []);
      setDetailPurchases(data.purchases ?? []);
    } catch {
      setDetailReturns([]);
      setDetailPurchases([]);
    } finally {
      setDetailLoading(false);
    }
  };

  const handlePOStatusChange = async (poId: string, newStatus: string) => {
    setUpdatingPOStatus(poId);
    try {
      await fetch(`/api/purchases/${poId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      setDetailPurchases(prev => prev.map(p => p.id === poId ? { ...p, status: newStatus } : p));
    } finally {
      setUpdatingPOStatus(null);
    }
  };

  const addItem = () => setPurchaseItems(prev => [...prev, { ...EMPTY_ITEM }]);
  const removeItem = (i: number) => setPurchaseItems(prev => prev.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: string, val: string) =>
    setPurchaseItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: val } : item));

  const purchaseTotal = purchaseItems.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitCost) || 0), 0);

  const handleRecordPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailSupplier) return;
    setPurchaseSaving(true);
    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: detailSupplier.id,
          supplierName: detailSupplier.name,
          ...purchaseMeta,
          items: purchaseItems.map(it => ({
            ...it,
            quantity: Number(it.quantity) || 0,
            unitCost: Number(it.unitCost) || 0,
            subtotal: (Number(it.quantity) || 0) * (Number(it.unitCost) || 0)
          })),
        }),
      });
      const created = await res.json();
      if (!res.ok) {
        alert(`Failed to save purchase: ${created.error}`);
        return;
      }
      setDetailPurchases(prev => [created, ...prev]);
      setShowPurchaseForm(false);
      setPurchaseItems([{ ...EMPTY_ITEM }]);
      setPurchaseMeta({ invoiceNumber: '', purchaseDate: new Date().toISOString().slice(0, 10), status: 'RECEIVED', notes: '' });
    } finally {
      setPurchaseSaving(false);
    }
  };

  const closeDetail = () => { setDetailSupplier(null); setDetailReturns([]); setDetailPurchases([]); setShowPurchaseForm(false); };

  // Open add form
  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', contact: '', email: '', address: '', notes: '' });
    setShowFormModal(true);
  };

  // Open edit form (from inside detail modal)
  const openEdit = (s: any) => {
    setEditing(s);
    setForm({ name: s.name, contact: s.contact, email: s.email, address: s.address, notes: s.notes });
    closeDetail();
    setShowFormModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    if (editing) {
      await fetch(`/api/suppliers/${editing.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    } else {
      await fetch('/api/suppliers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    }
    setSaving(false);
    setShowFormModal(false);
    fetch_();
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete supplier "${name}"?`)) return;
    await fetch(`/api/suppliers/${id}`, { method: 'DELETE' });
    closeDetail();
    fetch_();
  };

  const pendingCount = (returns: any[]) => returns.filter(r => r.supplierClaimStatus === 'PENDING').length;
  const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const fmtLKR = (n: number) => `LKR ${(Number(n) || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <AppLayout>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Suppliers</h1>
            <p className="page-subtitle">{suppliers.length} suppliers registered</p>
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ Add Supplier</button>
        </div>
      </div>

      {loading ? <div className="loading-wrap"><div className="spinner" /></div> : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th><th>Contact</th><th>Email</th><th>Address</th><th>Notes</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>No suppliers yet. Add your first supplier.</td></tr>
              ) : suppliers.map((s: any) => (
                <tr key={s.id} onClick={() => openDetail(s)} style={{ cursor: 'pointer' }}>
                  <td style={{ fontWeight: 600 }}>{s.name}</td>
                  <td>{s.contact || '—'}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{s.email || '—'}</td>
                  <td style={{ color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.address || '—'}</td>
                  <td style={{ color: 'var(--text-muted)', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.notes || '—'}</td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={e => { e.stopPropagation(); openEdit(s); }}>Edit</button>
                    {' '}
                    <button className="btn btn-danger btn-sm" onClick={e => { e.stopPropagation(); handleDelete(s.id, s.name); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ─── SUPPLIER DETAIL MODAL ─── */}
      {detailSupplier && (
        <div className="modal-overlay">
          <div className="modal modal-lg">
            {/* Header */}
            <div className="modal-header">
              <div>
                <h2 className="modal-title">{detailSupplier.name}</h2>
                <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {detailSupplier.contact || ''}{detailSupplier.contact && detailSupplier.email ? ' · ' : ''}{detailSupplier.email || ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openEdit(detailSupplier)}>✏️ Edit</button>
                <button className="modal-close" onClick={closeDetail}>✕</button>
              </div>
            </div>

            {/* Tabs */}
            <div className="tabs" style={{ padding: '0 28px' }}>
              <button className={`tab ${detailTab === 'info' ? 'active' : ''}`} onClick={() => setDetailTab('info')}>📋 Supplier Info</button>
              <button className={`tab ${detailTab === 'purchases' ? 'active' : ''}`} onClick={() => setDetailTab('purchases')}>
                🛒 Purchases
                {!detailLoading && detailPurchases.length > 0 && (
                  <span style={{ marginLeft: 8, background: 'var(--primary)', color: '#fff', borderRadius: 10, padding: '1px 8px', fontSize: '0.75rem', fontWeight: 700 }}>{detailPurchases.length}</span>
                )}
              </button>
              <button className={`tab ${detailTab === 'returns' ? 'active' : ''}`} onClick={() => setDetailTab('returns')}>
                ↩ Returns
                {!detailLoading && detailReturns.length > 0 && (
                  <span style={{ marginLeft: 8, background: pendingCount(detailReturns) > 0 ? '#f59e0b' : 'var(--primary)', color: '#fff', borderRadius: 10, padding: '1px 8px', fontSize: '0.75rem', fontWeight: 700 }}>{detailReturns.length}</span>
                )}
              </button>
            </div>

            <div className="modal-body">

              {/* INFO TAB */}
              {detailTab === 'info' && (
                <div className="grid-2" style={{ gap: 24 }}>
                  <div>
                    <h4 style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>Contact Details</h4>
                    {[
                      ['Phone', detailSupplier.contact || '—'],
                      ['Email', detailSupplier.email || '—'],
                      ['Address', detailSupplier.address || '—'],
                    ].map(([k, v]) => (
                      <div key={k} className="calc-row">
                        <span style={{ color: 'var(--text-secondary)' }}>{k}</span>
                        <span style={{ fontWeight: 600 }}>{v}</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <h4 style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>Notes</h4>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontStyle: detailSupplier.notes ? 'normal' : 'italic' }}>
                      {detailSupplier.notes || 'No notes recorded.'}
                    </p>
                    <div style={{ marginTop: 20 }}>
                      <h4 style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>Return Summary</h4>
                      {detailLoading ? (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Loading…</div>
                      ) : (
                        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                          {[
                            { label: 'Total Returns', value: detailReturns.length, color: 'var(--text-primary)' },
                            { label: 'Pending Claims', value: detailReturns.filter(r => r.supplierClaimStatus === 'PENDING').length, color: '#d97706' },
                            { label: 'Claimed', value: detailReturns.filter(r => r.supplierClaimStatus === 'CLAIMED').length, color: '#059669' },
                            { label: 'Rejected', value: detailReturns.filter(r => r.supplierClaimStatus === 'REJECTED').length, color: '#dc2626' },
                          ].map(({ label, value, color }) => (
                            <div key={label} style={{ flex: 1, minWidth: 100, background: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)', padding: '12px 16px', textAlign: 'center' }}>
                              <div style={{ fontSize: '1.5rem', fontWeight: 700, color }}>{value}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* PURCHASES TAB */}
              {detailTab === 'purchases' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <h4 style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>Purchase History</h4>
                    <button className="btn btn-primary btn-sm" onClick={() => setShowPurchaseForm(v => !v)}>+ Record Purchase</button>
                  </div>

                  {showPurchaseForm && (
                    <div style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)', padding: 20, marginBottom: 20, border: '1px solid var(--border)' }}>
                      <h4 style={{ margin: '0 0 16px', fontSize: '0.9rem' }}>New Purchase</h4>
                      <form onSubmit={handleRecordPurchase}>
                        <div className="form-row">
                          <div className="form-group">
                            <label className="form-label">Invoice # </label>
                            <input className="form-input" value={purchaseMeta.invoiceNumber} onChange={e => setPurchaseMeta(m => ({ ...m, invoiceNumber: e.target.value }))} placeholder="INV-001" />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Purchase Date *</label>
                            <input type="date" className="form-input" required value={purchaseMeta.purchaseDate} onChange={e => setPurchaseMeta(m => ({ ...m, purchaseDate: e.target.value }))} />
                          </div>
                          <div className="form-group">
                            <label className="form-label">Status</label>
                            <select className="form-input" value={purchaseMeta.status} onChange={e => setPurchaseMeta(m => ({ ...m, status: e.target.value }))}>
                              <option value="RECEIVED">Received</option>
                              <option value="PARTIAL">Partial</option>
                              <option value="PENDING">Pending</option>
                            </select>
                          </div>
                        </div>

                        <div style={{ marginBottom: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <label className="form-label" style={{ margin: 0 }}>Items *</label>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>+ Add Row</button>
                          </div>
                          {purchaseItems.map((item, i) => (
                            <div key={i} style={{ border: '1px solid var(--border)', padding: 12, borderRadius: 8, marginBottom: 12, background: 'var(--bg-primary)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                                <div style={{ display: 'flex', gap: 16 }}>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: '0.9rem' }}>
                                    <input type="radio" name={`type-${i}`} checked={item.type === 'existing'} onChange={() => updateItem(i, 'type', 'existing')} />
                                    Existing Product
                                  </label>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: '0.9rem' }}>
                                    <input type="radio" name={`type-${i}`} checked={item.type === 'new'} onChange={() => updateItem(i, 'type', 'new')} />
                                    New Product
                                  </label>
                                </div>
                                <button type="button" onClick={() => removeItem(i)} disabled={purchaseItems.length === 1} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: '1.1rem', padding: '0 4px' }}>✕</button>
                              </div>

                              {item.type === 'existing' ? (
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 100px', gap: 8 }}>
                                  <select className="form-input" required value={item.itemId} onChange={e => {
                                    const prod = allProducts.find(p => p.item_id === e.target.value);
                                    updateItem(i, 'itemId', e.target.value);
                                    if (prod) {
                                      updateItem(i, 'productName', prod.name);
                                      if (!item.unitCost) updateItem(i, 'unitCost', prod.cost_price || '');
                                    }
                                  }}>
                                    <option value="">-- Select Product --</option>
                                    {allProducts.map(p => <option key={p.item_id} value={p.item_id}>{p.name} {p.item_code ? `(${p.item_code})` : ''}</option>)}
                                  </select>
                                  <input type="number" min="1" className="form-input" required placeholder="Qty" value={item.quantity} onChange={e => updateItem(i, 'quantity', e.target.value)} />
                                  <input type="number" min="0" step="0.01" className="form-input" required placeholder="Unit cost" value={item.unitCost} onChange={e => updateItem(i, 'unitCost', e.target.value)} />
                                </div>
                              ) : (
                                <div style={{ display: 'grid', gap: 12 }}>
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                                    <input className="form-input" required placeholder="Product name *" value={item.productName} onChange={e => updateItem(i, 'productName', e.target.value)} />
                                    <input className="form-input" required placeholder="Product Code *" value={item.productCode} onChange={e => updateItem(i, 'productCode', e.target.value)} />
                                    <select className="form-input" required value={item.category} onChange={e => updateItem(i, 'category', e.target.value)}>
                                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                  </div>
                                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr', gap: 8 }}>
                                    <input className="form-input" disabled value={nextSeq ? `${getCategoryPrefix(item.category)}-${item.productCode || 'XXXX'}-${nextSeq + purchaseItems.slice(0, i).filter(x => x.type === 'new').length}` : 'Loading...'} />
                                    <input type="number" min="0" step="0.01" className="form-input" required placeholder="Unit Cost *" value={item.unitCost} onChange={e => updateItem(i, 'unitCost', e.target.value)} />
                                    <input type="number" min="0" step="0.01" className="form-input" required placeholder="Selling Price *" value={item.sellingPrice} onChange={e => updateItem(i, 'sellingPrice', e.target.value)} />
                                    <input type="number" min="1" className="form-input" required placeholder="Quantity *" value={item.quantity} onChange={e => updateItem(i, 'quantity', e.target.value)} />
                                    <input type="number" min="0" className="form-input" required placeholder="Low Stock Thr." value={item.lowStockThreshold} onChange={e => updateItem(i, 'lowStockThreshold', e.target.value)} />
                                  </div>
                                  <input className="form-input" placeholder="Notes (Optional)" value={item.notes} onChange={e => updateItem(i, 'notes', e.target.value)} />
                                </div>
                              )}
                            </div>
                          ))}
                          <div style={{ textAlign: 'right', fontWeight: 700, color: 'var(--primary)', marginTop: 4 }}>
                            Total: {fmtLKR(purchaseTotal)}
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Notes</label>
                          <input className="form-input" value={purchaseMeta.notes} onChange={e => setPurchaseMeta(m => ({ ...m, notes: e.target.value }))} placeholder="Optional notes..." />
                        </div>

                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button type="button" className="btn btn-secondary" onClick={() => setShowPurchaseForm(false)}>Cancel</button>
                          <button type="submit" className="btn btn-primary" disabled={purchaseSaving}>{purchaseSaving ? 'Saving...' : '💾 Save Purchase'}</button>
                        </div>
                      </form>
                    </div>
                  )}

                  {detailLoading ? (
                    <div className="loading-wrap"><div className="spinner" /></div>
                  ) : detailPurchases.length === 0 ? (
                    <div className="empty-state" style={{ padding: '40px 24px' }}>
                      <p style={{ fontSize: '2rem', marginBottom: 8 }}>🛒</p>
                      <p style={{ fontWeight: 600, marginBottom: 4 }}>No purchases recorded</p>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Click "Record Purchase" above to log the first purchase from <strong>{detailSupplier.name}</strong>.</p>
                    </div>
                  ) : (
                    <div className="table-wrapper" style={{ marginTop: 0 }}>
                      <table className="data-table">
                        <thead><tr><th>Date</th><th>Invoice</th><th>Items</th><th>Total</th><th>Status</th><th>Notes</th></tr></thead>
                        <tbody>
                          {detailPurchases.map((po: any) => {
                            const pc = PO_STATUS_COLORS[po.status] ?? PO_STATUS_COLORS.PENDING;
                            return (
                              <tr key={po.id}>
                                <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)', fontSize: '0.85rem' }}>{fmtDate(po.purchase_date || po.purchaseDate)}</td>
                                <td style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{po.invoice_number || po.invoiceNumber || '—'}</td>
                                <td>
                                  {po.items.map((it: any, idx: number) => (
                                    <div key={idx} style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                      {it.item_name || it.productName} × {it.quantity} @ {fmtLKR(it.unit_cost || it.unitCost)}
                                    </div>
                                  ))}
                                </td>
                                <td style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>{fmtLKR(po.total_amount || po.totalAmount)}</td>
                                <td>
                                  <select
                                    value={po.status}
                                    disabled={updatingPOStatus === po.id}
                                    onChange={e => handlePOStatusChange(po.id, e.target.value)}
                                    style={{
                                      appearance: 'none', border: 'none', borderRadius: 20,
                                      padding: '4px 24px 4px 10px', fontSize: '0.78rem', fontWeight: 700,
                                      cursor: updatingPOStatus === po.id ? 'wait' : 'pointer',
                                      background: `${pc.bg} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23888'/%3E%3C/svg%3E") no-repeat right 8px center`,
                                      color: pc.color, outline: 'none',
                                      opacity: updatingPOStatus === po.id ? 0.5 : 1,
                                    }}
                                  >
                                    <option value="RECEIVED">RECEIVED</option>
                                    <option value="PARTIAL">PARTIAL</option>
                                    <option value="PENDING">PENDING</option>
                                  </select>
                                </td>
                                <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{po.notes || '—'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* RETURNS TAB */}
              {detailTab === 'returns' && (
                <div>
                  {detailLoading ? (
                    <div className="loading-wrap"><div className="spinner" /></div>
                  ) : detailReturns.length === 0 ? (
                    <div className="empty-state" style={{ padding: '48px 24px' }}>
                      <p style={{ fontSize: '2rem', marginBottom: 8 }}>📦</p>
                      <p style={{ fontWeight: 600, marginBottom: 4 }}>No returns recorded</p>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                        Returns for products supplied by <strong>{detailSupplier.name}</strong> will appear here once logged.
                      </p>
                    </div>
                  ) : (
                    <div className="table-wrapper" style={{ marginTop: 0 }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Qty</th>
                            <th>Reason</th>
                            <th>Claim Status</th>
                            <th>Notes</th>
                            <th>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detailReturns.map((r: any) => {
                            const sc = RETURN_STATUS_COLORS[r.supplierClaimStatus] ?? RETURN_STATUS_COLORS.PENDING;
                            return (
                              <tr key={r.id}>
                                <td style={{ fontWeight: 600 }}>{r.productName}</td>
                                <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{r.quantity}</td>
                                <td style={{ color: 'var(--text-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                                 <td>
                                   <select
                                     value={r.supplierClaimStatus}
                                     disabled={updatingStatus === r.id}
                                     onChange={e => handleStatusChange(r.id, e.target.value)}
                                     style={{
                                       appearance: 'none',
                                       border: 'none',
                                       borderRadius: 20,
                                       padding: '4px 28px 4px 12px',
                                       fontSize: '0.78rem',
                                       fontWeight: 700,
                                       cursor: updatingStatus === r.id ? 'wait' : 'pointer',
                                       background: `${sc.bg} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23888'/%3E%3C/svg%3E") no-repeat right 10px center`,
                                       color: sc.color,
                                       outline: 'none',
                                       transition: 'opacity 0.15s',
                                       opacity: updatingStatus === r.id ? 0.5 : 1,
                                     }}
                                   >
                                     <option value="PENDING">PENDING</option>
                                     <option value="CLAIMED">CLAIMED</option>
                                     <option value="REJECTED">REJECTED</option>
                                   </select>
                                 </td>
                                <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem', maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.notes || '—'}</td>
                                <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                                  {new Date(r.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── ADD / EDIT FORM MODAL ─── */}
      {showFormModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">{editing ? 'Edit Supplier' : 'Add Supplier'}</h2>
              <button className="modal-close" onClick={() => setShowFormModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Supplier Name *</label>
                  <input className="form-input" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Vision Plus Imports" />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Contact / Phone</label>
                    <input className="form-input" value={form.contact} onChange={e => setForm(f => ({ ...f, contact: e.target.value }))} placeholder="+94 77 123 4567" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input type="email" className="form-input" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="supplier@example.com" />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Address</label>
                  <input className="form-input" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="123 Main St, Colombo" />
                </div>
                <div className="form-group">
                  <label className="form-label">Notes</label>
                  <input className="form-input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any notes about this supplier..." />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowFormModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Supplier'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
