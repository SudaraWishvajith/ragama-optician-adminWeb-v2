'use client';
import { useState } from 'react';

interface Props {
  product: any;
  suppliers: any[];
  onClose: () => void;
  onUpdate: () => void;
}

type Tab = 'details' | 'discount' | 'return' | 'edit';

export default function ProductModal({ product, suppliers, onClose, onUpdate }: Props) {
  const [tab, setTab] = useState<Tab>('details');
  const supplier = suppliers?.find(s => s.id === product.supplier_id || s.id === product.supplierId);

  const [editForm, setEditForm] = useState<Record<string, any>>({ 
    ...product, 
    barcode: product.item_code,
    itemType: product.item_type || 'product',
    costPrice: product.cost_price,
    sellingPrice: product.selling_price,
    lowStockThreshold: product.low_stock_threshold,
    supplierId: product.supplier_id || '' 
  });
  const [editSaving, setEditSaving] = useState(false);

  // Print Label state
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printQty, setPrintQty] = useState(1);

  const handlePrint = () => {
    window.open(`/print-labels?id=${product.item_id}&qty=${printQty}`, '_blank');
    setShowPrintModal(false);
  };

  // Discount calculator
  const [discountPct, setDiscountPct] = useState('');
  const [discountAmt, setDiscountAmt] = useState('');
  const [finalPrice, setFinalPrice] = useState('');

  const costPrice = Number(product.cost_price || 0);
  const sellingPrice = Number(product.selling_price || 0);

  const calcFromPct = (pct: string) => {
    const p = parseFloat(pct) || 0;
    const discounted = sellingPrice * (1 - p / 100);
    setDiscountAmt((sellingPrice - discounted).toFixed(2));
    setFinalPrice(discounted.toFixed(2));
    setDiscountPct(pct);
  };

  const calcFromAmt = (amt: string) => {
    const a = parseFloat(amt) || 0;
    const discounted = sellingPrice - a;
    const pct = (a / sellingPrice) * 100;
    setDiscountPct(pct.toFixed(1));
    setFinalPrice(discounted.toFixed(2));
    setDiscountAmt(amt);
  };

  const calcFromFinal = (fp: string) => {
    const f = parseFloat(fp) || 0;
    const a = sellingPrice - f;
    const pct = (a / sellingPrice) * 100;
    setDiscountAmt(a.toFixed(2));
    setDiscountPct(pct.toFixed(1));
    setFinalPrice(fp);
  };

  const finalNum = parseFloat(finalPrice) || sellingPrice;
  const isBelowCost = finalNum < costPrice;
  const profitMargin = ((finalNum - costPrice) / costPrice * 100).toFixed(1);

  // Return form
  const [returnForm, setReturnForm] = useState({ quantity: 1, reason: '', notes: '', supplierClaimStatus: 'PENDING' });
  const [returnSaving, setReturnSaving] = useState(false);
  const [returnSuccess, setReturnSuccess] = useState(false);

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setReturnSaving(true);
    await fetch('/api/returns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
          productId: product.item_id,
          productName: product.name,
          supplierId: supplier?.id || null,
          supplierName: supplier?.name || '',
          ...returnForm,
        }),
    });
    setReturnSaving(false);
    setReturnSuccess(true);
    setTimeout(() => setReturnSuccess(false), 3000);
    setReturnForm({ quantity: 1, reason: '', notes: '', supplierClaimStatus: 'PENDING' });
  };

  // Edit save
  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditSaving(true);
    await fetch(`/api/products/${product.item_id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...editForm, costPrice: parseFloat(editForm.costPrice), sellingPrice: parseFloat(editForm.sellingPrice), stock: parseInt(editForm.stock), lowStockThreshold: parseInt(editForm.lowStockThreshold), supplierId: editForm.supplierId || null }),
    });
    setEditSaving(false);
    onUpdate();
  };

  const handleDelete = async () => {
    if (!confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    await fetch(`/api/products/${product.item_id}`, { method: 'DELETE' });
    onUpdate();
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{product.name}</h2>
            <div style={{ marginTop: 4, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="badge badge-info">{product.category}</span>
              {product.stock === 0 ? <span className="badge badge-danger">Out of Stock</span> :
                product.stock <= product.lowStockThreshold ? <span className="badge badge-warning">Low Stock ({product.stock})</span> :
                <span className="badge badge-success">In Stock ({product.stock})</span>}
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="tabs" style={{ padding: '0 28px' }}>
          {(['details', 'discount', 'return', 'edit'] as Tab[]).map(t => (
            <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t === 'details' ? '📋 Details' : t === 'discount' ? '🏷 Discount Calc' : t === 'return' ? '↩ Returns' : '✏️ Edit'}
            </button>
          ))}
        </div>

        <div className="modal-body">

          {/* DETAILS TAB */}
          {tab === 'details' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                <button className="btn btn-secondary" onClick={() => setShowPrintModal(true)}>🖨️ Print Labels</button>
              </div>
              <div className="grid-2" style={{ marginBottom: 20 }}>
                <div>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 12, letterSpacing: '0.05em' }}>Product Info</h4>
                  {[
                    ['Barcode', product.item_code || '—'],
                    ['Category', product.category],
                    ['Cost Price', `LKR ${Number(product.cost_price || 0).toFixed(2)}`],
                    ['Selling Price', `LKR ${Number(product.selling_price || 0).toFixed(2)}`],
                    ['Stock Qty', product.stock],
                    ['Low Stock Alert', `≤ ${product.low_stock_threshold} units`],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="calc-row">
                      <span style={{ color: 'var(--text-secondary)' }}>{k}</span>
                      <span style={{ fontWeight: 600 }}>{String(v)}</span>
                    </div>
                  ))}
                  {product.notes && <p style={{ marginTop: 12, fontSize: '0.85rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>📝 {product.notes}</p>}
                </div>

                <div>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 12, letterSpacing: '0.05em' }}>Supplier Info</h4>
                  {supplier ? (
                    <div className="calc-result">
                      {[
                        ['Name', supplier.name],
                        ['Contact', supplier.contact || '—'],
                        ['Email', supplier.email || '—'],
                        ['Address', supplier.address || '—'],
                      ].map(([k, v]) => (
                        <div key={String(k)} className="calc-row">
                          <span style={{ color: 'var(--text-secondary)' }}>{k}</span>
                          <span style={{ fontWeight: 600 }}>{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state" style={{ padding: '20px' }}>
                      <p>No supplier linked</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* DISCOUNT CALCULATOR TAB */}
          {tab === 'discount' && (
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: 20 }}>
                Calculate discount for <strong>{product.name}</strong>. The calculator will warn you if the final price goes below cost.
              </p>
              <div className="form-row-3">
                <div className="form-group">
                  <label className="form-label">Discount %</label>
                  <input type="number" className="form-input" min="0" max="100" step="0.1"
                    value={discountPct} onChange={e => calcFromPct(e.target.value)} placeholder="e.g. 10" />
                </div>
                <div className="form-group">
                  <label className="form-label">Discount Amount (LKR)</label>
                  <input type="number" className="form-input" min="0" step="0.01"
                    value={discountAmt} onChange={e => calcFromAmt(e.target.value)} placeholder="e.g. 500" />
                </div>
                <div className="form-group">
                  <label className="form-label">Final Price (LKR)</label>
                  <input type="number" className="form-input" min="0" step="0.01"
                    value={finalPrice} onChange={e => calcFromFinal(e.target.value)} placeholder={sellingPrice.toFixed(2)} />
                </div>
              </div>

              <div className="calc-result">
                <div className="calc-row"><span>Original Price</span><span>LKR {sellingPrice.toFixed(2)}</span></div>
                <div className="calc-row"><span>Discount</span><span style={{ color: 'var(--danger)' }}>- LKR {(parseFloat(discountAmt) || 0).toFixed(2)} ({parseFloat(discountPct) || 0}%)</span></div>
                <div className="calc-row"><span>Cost Price</span><span style={{ color: 'var(--text-muted)' }}>LKR {costPrice.toFixed(2)}</span></div>
                <div className="calc-row total">
                  <span>Final Price</span>
                  <span style={{ color: isBelowCost ? 'var(--danger)' : 'var(--success)' }}>
                    LKR {finalNum.toFixed(2)}
                  </span>
                </div>
                <div className="calc-row" style={{ marginTop: 8 }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Profit Margin</span>
                  <span style={{ fontSize: '0.8rem', color: isBelowCost ? 'var(--danger)' : parseFloat(profitMargin) > 0 ? 'var(--success)' : 'var(--warning)' }}>
                    {profitMargin}%
                  </span>
                </div>
              </div>

              {isBelowCost && (
                <div className="calc-error">
                  🚫 <strong>Cannot sell below cost price!</strong> Final price (LKR {finalNum.toFixed(2)}) is below cost (LKR {costPrice.toFixed(2)}).
                </div>
              )}
              {!isBelowCost && finalNum < sellingPrice && (
                <div className="calc-warning">
                  ⚠️ Discount applied. Selling {((1 - finalNum / sellingPrice) * 100).toFixed(1)}% below original price.
                </div>
              )}
            </div>
          )}

          {/* RETURN TAB */}
          {tab === 'return' && (
            <div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: 20 }}>
                Log a customer return for <strong>{product.name}</strong>. This will track items to be claimed from the supplier.
              </p>
              {returnSuccess && (
                <div style={{ background: 'var(--success-bg)', border: '1px solid rgba(16,185,129,0.3)', color: 'var(--success)', padding: '12px 16px', borderRadius: 'var(--radius-sm)', marginBottom: 16, fontSize: '0.875rem' }}>
                  ✅ Return logged successfully!
                </div>
              )}
              <form onSubmit={handleReturn}>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Return Quantity *</label>
                    <input type="number" min="1" className="form-input" required
                      value={returnForm.quantity} onChange={e => setReturnForm(f => ({ ...f, quantity: parseInt(e.target.value) }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Supplier Claim Status</label>
                    <select className="form-input" value={returnForm.supplierClaimStatus} onChange={e => setReturnForm(f => ({ ...f, supplierClaimStatus: e.target.value }))}>
                      <option value="PENDING">Pending</option>
                      <option value="CLAIMED">Claimed</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Reason for Return *</label>
                  <input className="form-input" required placeholder="e.g. Defective lens, wrong frame size..."
                    value={returnForm.reason} onChange={e => setReturnForm(f => ({ ...f, reason: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Additional Notes</label>
                  <input className="form-input" placeholder="Optional notes about the return..."
                    value={returnForm.notes} onChange={e => setReturnForm(f => ({ ...f, notes: e.target.value }))} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={returnSaving}>
                  {returnSaving ? 'Logging...' : '↩ Log Return'}
                </button>
              </form>
            </div>
          )}

          {/* EDIT TAB */}
          {tab === 'edit' && (
            <form onSubmit={handleEditSave}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Product Name *</label>
                  <input className="form-input" required value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Barcode</label>
                  <input className="form-input" value={editForm.barcode} onChange={e => setEditForm(f => ({ ...f, barcode: e.target.value }))} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select className="form-input" value={editForm.category} onChange={e => setEditForm(f => ({ ...f, category: e.target.value }))}>
                    {['Frames','Lenses','Sunglasses','Contact Lenses','Accessories','Other'].map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Supplier</label>
                  <select className="form-input" value={editForm.supplierId} onChange={e => setEditForm(f => ({ ...f, supplierId: e.target.value }))}>
                    <option value="">No Supplier</option>
                    {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Item Type</label>
                  <select className="form-input" value={editForm.itemType} onChange={e => setEditForm(f => ({ ...f, itemType: e.target.value }))}>
                    <option value="product">Product</option>
                    <option value="service">Service</option>
                  </select>
                </div>
              </div>
              <div className="form-row-3">
                <div className="form-group">
                  <label className="form-label">Cost Price</label>
                  <input type="number" step="0.01" className="form-input" value={editForm.costPrice} onChange={e => setEditForm(f => ({ ...f, costPrice: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Selling Price</label>
                  <input type="number" step="0.01" className="form-input" value={editForm.sellingPrice} onChange={e => setEditForm(f => ({ ...f, sellingPrice: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Stock</label>
                  <input type="number" className="form-input" value={editForm.stock} onChange={e => setEditForm(f => ({ ...f, stock: e.target.value }))} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Low Stock Threshold</label>
                  <input type="number" className="form-input" value={editForm.lowStockThreshold} onChange={e => setEditForm(f => ({ ...f, lowStockThreshold: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Notes</label>
                  <input className="form-input" value={editForm.notes} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between' }}>
                <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>🗑 Delete Product</button>
                <button type="submit" className="btn btn-primary" disabled={editSaving}>{editSaving ? 'Saving...' : '💾 Save Changes'}</button>
              </div>
            </form>
          )}
        </div>
      </div>

      {showPrintModal && (
        <div className="modal-overlay" style={{ zIndex: 9999 }}>
          <div className="modal" style={{ width: 400 }}>
            <div className="modal-header">
              <h2 className="modal-title">Print Labels</h2>
              <button className="modal-close" onClick={() => setShowPrintModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Number of copies</label>
                <input type="number" min="1" max="1000" className="form-input" value={printQty} onChange={e => setPrintQty(parseInt(e.target.value) || 1)} autoFocus />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
                <button className="btn btn-secondary" onClick={() => setShowPrintModal(false)}>Cancel</button>
                <button className="btn btn-primary" onClick={handlePrint}>Print</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
