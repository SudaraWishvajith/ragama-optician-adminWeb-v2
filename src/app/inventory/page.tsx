'use client';
import { useEffect, useState, useCallback } from 'react';
import AppLayout from '@/components/AppLayout';
import ProductModal from '@/components/ProductModal';
import { getCategoryPrefix } from '@/lib/barcode';

const CATEGORIES = ['All', 'Frames', 'Lenses', 'Sunglasses', 'Contact Lenses', 'Accessories', 'Other'];
const STOCK_STATUSES = [
  { value: '', label: 'All Stock' },
  { value: 'in', label: 'In Stock' },
  { value: 'low', label: 'Low Stock' },
  { value: 'out', label: 'Out of Stock' },
];

export default function InventoryPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', productCode: '', category: 'Frames', itemType: 'product', costPrice: '', sellingPrice: '', stock: '', lowStockThreshold: '5', supplierId: '', notes: '' });
  const [nextSeq, setNextSeq] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchProducts = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category && category !== 'All') params.set('category', category);
    if (stockStatus) params.set('stockStatus', stockStatus);
    if (selectedSupplier) params.set('supplier', selectedSupplier);
    const res = await fetch(`/api/products?${params}`);
    const data = await res.json();
    setProducts(Array.isArray(data) ? data : []);
    setLoading(false);
  }, [search, category, stockStatus, selectedSupplier]);

  useEffect(() => {
    fetch('/api/suppliers')
      .then(r => r.json())
      .then(data => setSuppliers(Array.isArray(data) ? data : []));
  }, []);

  useEffect(() => {
    if (showAddModal) {
      fetch('/api/products/next-seq').then(r => r.json()).then(d => setNextSeq(d.nextSeq));
    }
  }, [showAddModal]);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(fetchProducts, 300);
    return () => clearTimeout(t);
  }, [fetchProducts]);

  const stockBadge = (p: any) => {
    if (p.stock === 0) return <span className="badge badge-danger">Out of Stock</span>;
    if (p.stock <= p.lowStockThreshold) return <span className="badge badge-warning">Low Stock</span>;
    return <span className="badge badge-success">In Stock</span>;
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...addForm,
          costPrice: parseFloat(addForm.costPrice) || 0,
          sellingPrice: parseFloat(addForm.sellingPrice) || 0,
          stock: parseInt(addForm.stock) || 0,
          lowStockThreshold: parseInt(addForm.lowStockThreshold) || 5,
          supplierId: addForm.supplierId || null,
        }),
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        alert(`Failed to save product: ${errorData.error || res.statusText}`);
        return;
      }

      setShowAddModal(false);
      setAddForm({ name: '', productCode: '', category: 'Frames', itemType: 'product', costPrice: '', sellingPrice: '', stock: '', lowStockThreshold: '5', supplierId: '', notes: '' });
      fetchProducts();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Inventory</h1>
            <p className="page-subtitle">{products.length} products found</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>+ Add Product</button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="toolbar">
        <div className="search-wrap">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" /></svg>
          <input className="search-input" placeholder="Search by name or barcode..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-input" style={{ width: 'auto' }} value={category} onChange={e => setCategory(e.target.value)}>
          {CATEGORIES.map(c => <option key={c} value={c === 'All' ? '' : c}>{c}</option>)}
        </select>
        <select className="form-input" style={{ width: 'auto' }} value={stockStatus} onChange={e => setStockStatus(e.target.value)}>
          {STOCK_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select className="form-input" style={{ width: 'auto' }} value={selectedSupplier} onChange={e => setSelectedSupplier(e.target.value)}>
          <option value="">All Suppliers</option>
          {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="loading-wrap"><div className="spinner" /></div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product Name</th>
                <th>Barcode</th>
                <th>Category</th>
                <th>Cost Price</th>
                <th>Selling Price</th>
                <th>Stock</th>
                <th>Supplier</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr><td colSpan={8} style={{ textAlign: 'center', padding: '48px', color: 'var(--text-muted)' }}>No products found</td></tr>
              ) : products.map((p: any) => (
                <tr key={p.item_id} onClick={() => setSelectedProduct(p)}>
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{p.item_code || '—'}</td>
                  <td>{p.category}</td>
                  <td>LKR {Number(p.cost_price || 0).toFixed(2)}</td>
                  <td>LKR {Number(p.selling_price || 0).toFixed(2)}</td>
                  <td style={{ fontWeight: 700, color: p.stock === 0 ? 'var(--danger)' : p.stock <= p.low_stock_threshold ? 'var(--warning)' : 'var(--success)' }}>{p.stock}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{suppliers.find((s: any) => s.id === p.supplier_id)?.name || '—'}</td>
                  <td>{stockBadge(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          suppliers={suppliers}
          onClose={() => setSelectedProduct(null)}
          onUpdate={() => { setSelectedProduct(null); fetchProducts(); }}
        />
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal modal-lg">
            <div className="modal-header">
              <h2 className="modal-title">Add New Product</h2>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>✕</button>
            </div>
            <form onSubmit={handleAdd}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Product Name *</label>
                    <input className="form-input" required value={addForm.name} onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Ray-Ban RB3025" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Product Code *</label>
                    <input className="form-input" required value={addForm.productCode} onChange={e => setAddForm(f => ({ ...f, productCode: e.target.value }))} placeholder="e.g. E10005" />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Category *</label>
                    <select className="form-input" value={addForm.category} onChange={e => setAddForm(f => ({ ...f, category: e.target.value }))}>
                      {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Barcode (Auto-Generated)</label>
                    <input className="form-input" disabled value={nextSeq ? `${getCategoryPrefix(addForm.category)}-${addForm.productCode || 'XXXX'}-${nextSeq}` : 'Loading...'} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Supplier</label>
                    <select className="form-input" value={addForm.supplierId} onChange={e => setAddForm(f => ({ ...f, supplierId: e.target.value }))}>
                      <option value="">No Supplier</option>
                      {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Item Type *</label>
                    <select className="form-input" value={addForm.itemType} onChange={e => setAddForm(f => ({ ...f, itemType: e.target.value }))}>
                      <option value="product">Product</option>
                      <option value="service">Service</option>
                    </select>
                  </div>
                </div>
                <div className="form-row-3">
                  <div className="form-group">
                    <label className="form-label">Cost Price (LKR) *</label>
                    <input type="number" step="0.01" className="form-input" required value={addForm.costPrice} onChange={e => setAddForm(f => ({ ...f, costPrice: e.target.value }))} placeholder="0.00" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Selling Price (LKR) *</label>
                    <input type="number" step="0.01" className="form-input" required value={addForm.sellingPrice} onChange={e => setAddForm(f => ({ ...f, sellingPrice: e.target.value }))} placeholder="0.00" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Initial Stock *</label>
                    <input type="number" className="form-input" required value={addForm.stock} onChange={e => setAddForm(f => ({ ...f, stock: e.target.value }))} placeholder="0" />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Low Stock Threshold</label>
                    <input type="number" className="form-input" value={addForm.lowStockThreshold} onChange={e => setAddForm(f => ({ ...f, lowStockThreshold: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Notes</label>
                    <input className="form-input" value={addForm.notes} onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional notes..." />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : '+ Add Product'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
