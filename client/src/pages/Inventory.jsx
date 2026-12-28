import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Boxes, AlertTriangle, DollarSign, ArrowDownUp, ShoppingCart } from 'lucide-react';
import { opsService } from '../services/opsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, formatDateTime, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import Table from '../components/common/Table';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';

export default function Inventory() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const sym = branding?.currency_symbol || 'ETB ';

  const [tab, setTab] = useState('items'); // items | purchases | movements | suppliers
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [itemModal, setItemModal] = useState(false);
  const [itemForm, setItemForm] = useState({ name: '', sku: '', category_id: '', supplier_id: '', unit: 'pcs', quantity: 0, min_stock_level: 10, unit_cost: 0, location: 'Main Store' });
  const [movModal, setMovModal] = useState(null);
  const [movForm, setMovForm] = useState({ movement_type: 'out', quantity: '', reason: '' });
  const [purModal, setPurModal] = useState(false);
  const [purForm, setPurForm] = useState({ item_id: '', supplier_id: '', quantity: '', unit_cost: '', purchase_date: new Date().toISOString().slice(0, 10), reference_number: '' });
  const [supModal, setSupModal] = useState(false);
  const [supForm, setSupForm] = useState({ name: '', contact_person: '', phone: '', email: '', address: '' });

  const loadAll = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const [iRes, cRes, sRes, pRes, mRes] = await Promise.all([
        opsService.invItems({ page, limit: 10, search: search || undefined, low_stock: lowOnly ? '1' : undefined }),
        opsService.invCategories(),
        opsService.invSuppliers(),
        opsService.invPurchases(),
        opsService.invMovements(),
      ]);
      setItems(iRes.data || []);
      setSummary(iRes.summary || {});
      setPagination(iRes.pagination);
      setCategories(cRes.data || []);
      setSuppliers(sRes.data || []);
      setPurchases(pRes.data || []);
      setMovements(mRes.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, lowOnly]);

  useEffect(() => {
    const t = setTimeout(() => loadAll(1), 220);
    return () => clearTimeout(t);
  }, [loadAll]);

  const cols = [
    { key: 'name', label: 'Item', render: (i) => <div><p className="font-bold text-obsidian-950">{i.name}</p><p className="text-[11px] text-neutral-400">{i.sku} · {i.location}</p></div> },
    { key: 'category_name', label: 'Category' },
    { key: 'quantity', label: 'Stock', render: (i) => <span className={`font-bold ${i.is_low_stock ? 'text-red-600' : 'text-obsidian-950'}`}>{i.quantity} {i.unit}</span> },
    { key: 'min_stock_level', label: 'Min Level', render: (i) => <span className="text-xs text-neutral-500">{i.min_stock_level} {i.unit}</span> },
    { key: 'unit_cost', label: 'Unit Cost', render: (i) => <span className="text-xs font-semibold">{formatCurrency(i.unit_cost, sym)}</span> },
    { key: 'status', label: 'Status', render: (i) => <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${i.is_low_stock ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'}`}>{i.is_low_stock ? 'Low Stock' : 'In Stock'}</span> },
    {
      key: 'actions', label: 'Actions', className: 'text-right', tdClassName: 'text-right whitespace-nowrap',
      render: (i) => can('inventory', 'update') && (
        <Button size="sm" variant="outline" icon={ArrowDownUp} onClick={() => { setMovModal(i); setMovForm({ movement_type: 'out', quantity: '', reason: '' }); }}>Adjust</Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Inventory Items" value={summary.total_items ?? 0} subtitle={`Value: ${formatCurrency(summary.stock_value, sym)}`} icon={Boxes} accent="dark" />
        <StatCard title="Low Stock Alerts" value={summary.low_stock_count ?? 0} subtitle="At or below minimum" icon={AlertTriangle} accent="red" />
        <StatCard title="Total Purchases" value={formatCurrency(summary.total_purchases, sym)} subtitle="Recorded stock-in expenses" icon={DollarSign} accent="gold" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-neutral-200 p-1 self-start flex-wrap">
          {['items', 'purchases', 'movements', 'suppliers'].map((id) => (
            <button key={id} onClick={() => setTab(id)} className={`px-3.5 py-2 rounded-lg text-xs font-semibold capitalize ${tab === id ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600'}`}>{id}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {can('inventory', 'create') && <Button variant="outline" icon={ShoppingCart} onClick={() => { setPurForm({ item_id: items[0]?.id || '', supplier_id: suppliers[0]?.id || '', quantity: '', unit_cost: '', purchase_date: new Date().toISOString().slice(0, 10), reference_number: '' }); setPurModal(true); }}>Record Purchase</Button>}
          {tab === 'suppliers' && can('inventory', 'create') && <Button icon={Plus} onClick={() => setSupModal(true)}>Add Supplier</Button>}
          {tab !== 'suppliers' && can('inventory', 'create') && <Button icon={Plus} onClick={() => { setItemForm({ name: '', sku: '', category_id: categories[0]?.id || '', supplier_id: '', unit: 'pcs', quantity: 0, min_stock_level: 10, unit_cost: 0, location: 'Main Store' }); setItemModal(true); }}>Add Item</Button>}
        </div>
      </div>

      {tab === 'items' && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-neutral-100 flex flex-col sm:flex-row gap-3 items-center">
            <SearchBar value={search} onChange={setSearch} placeholder="Search SKU, item name, store location..." className="flex-1 w-full" />
            <label className="inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap cursor-pointer">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} className="rounded text-red-600" /> Low Stock Only
            </label>
          </div>
          <Table columns={cols} data={items} loading={loading} emptyText="No inventory items found." />
          <Pagination pagination={pagination} onPageChange={(p) => loadAll(p)} />
        </div>
      )}

      {tab === 'purchases' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 uppercase text-neutral-500"><tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Item</th><th className="px-4 py-3">Supplier</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Date</th></tr></thead>
            <tbody className="divide-y divide-neutral-100">
              {purchases.map((p) => (<tr key={p.id}><td className="px-4 py-3 font-bold">{p.purchase_code}</td><td className="px-4 py-3">{p.item_name}</td><td className="px-4 py-3">{p.supplier_name || '—'}</td><td className="px-4 py-3 font-semibold">{p.quantity} {p.unit}</td><td className="px-4 py-3 font-bold text-gold-700">{formatCurrency(p.total_cost, sym)}</td><td className="px-4 py-3">{formatDate(p.purchase_date)}</td></tr>))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'movements' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 uppercase text-neutral-500"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Item</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Balance</th><th className="px-4 py-3">Reason</th></tr></thead>
            <tbody className="divide-y divide-neutral-100">
              {movements.map((m) => (<tr key={m.id}><td className="px-4 py-3 text-neutral-500 whitespace-nowrap">{formatDateTime(m.created_at)}</td><td className="px-4 py-3 font-semibold">{m.item_name}</td><td className="px-4 py-3 uppercase font-bold"><span className={m.movement_type === 'in' ? 'text-emerald-600' : 'text-red-600'}>{m.movement_type}</span></td><td className="px-4 py-3">{m.quantity} {m.unit}</td><td className="px-4 py-3 font-semibold">{m.balance_after}</td><td className="px-4 py-3 text-neutral-600">{m.reason || '—'}</td></tr>))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <div key={s.id} className="card p-4 space-y-1 text-xs">
              <h4 className="font-bold text-sm text-obsidian-950">{s.name}</h4>
              <p className="text-neutral-600">Contact: {s.contact_person || '—'}</p>
              <p className="text-neutral-600">{s.phone} · {s.email}</p>
              <p className="text-neutral-400">{s.address}</p>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={itemModal} onClose={() => setItemModal(false)} title="Register Inventory Item" footer={<><Button variant="outline" onClick={() => setItemModal(false)}>Cancel</Button><Button type="submit" form="inv-form">Save Item</Button></>}>
        <form id="inv-form" onSubmit={async (e) => { e.preventDefault(); await opsService.invCreateItem(itemForm); toast.success('Item added.'); setItemModal(false); loadAll(1); }} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Item Name" required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} />
            <Input label="SKU (optional)" value={itemForm.sku} onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })} />
            <div><label className="label">Category *</label><select className="input-field" required value={itemForm.category_id} onChange={(e) => setItemForm({ ...itemForm, category_id: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <Input label="Unit" value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} placeholder="pcs, sets, liters, kg" />
            <Input label="Initial Qty" type="number" step="0.01" value={itemForm.quantity} onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })} />
            <Input label="Min Stock Alert" type="number" step="0.01" value={itemForm.min_stock_level} onChange={(e) => setItemForm({ ...itemForm, min_stock_level: e.target.value })} />
            <Input label={`Unit Cost (${sym})`} type="number" step="0.01" value={itemForm.unit_cost} onChange={(e) => setItemForm({ ...itemForm, unit_cost: e.target.value })} />
            <Input label="Storage Location" value={itemForm.location} onChange={(e) => setItemForm({ ...itemForm, location: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(movModal)} onClose={() => setMovModal(null)} title={movModal ? `Stock Adjustment: ${movModal.name}` : ''} footer={<><Button variant="outline" onClick={() => setMovModal(null)}>Cancel</Button><Button type="submit" form="mov-form">Update Stock</Button></>}>
        <form id="mov-form" onSubmit={async (e) => { e.preventDefault(); try { const r = await opsService.invMovement({ item_id: movModal.id, ...movForm }); toast.success(r.message); setMovModal(null); loadAll(pagination.page); } catch (err) { toast.error(getApiError(err)); } }} className="space-y-4">
          <p className="text-xs text-neutral-500">Current Stock: <strong>{movModal?.quantity} {movModal?.unit}</strong></p>
          <div><label className="label">Movement Type</label><select className="input-field" value={movForm.movement_type} onChange={(e) => setMovForm({ ...movForm, movement_type: e.target.value })}><option value="in">Stock In (+)</option><option value="out">Stock Out / Usage (-)</option><option value="adjustment">Set Exact Count</option></select></div>
          <Input label="Quantity" type="number" step="0.01" min="0.01" required value={movForm.quantity} onChange={(e) => setMovForm({ ...movForm, quantity: e.target.value })} />
          <Input label="Reason" value={movForm.reason} onChange={(e) => setMovForm({ ...movForm, reason: e.target.value })} placeholder="Housekeeping issue, damage, count..." />
        </form>
      </Modal>

      <Modal isOpen={purModal} onClose={() => setPurModal(false)} title="Record Stock Purchase" footer={<><Button variant="outline" onClick={() => setPurModal(false)}>Cancel</Button><Button type="submit" form="pur-form">Save Purchase</Button></>}>
        <form id="pur-form" onSubmit={async (e) => { e.preventDefault(); try { const r = await opsService.invPurchase(purForm); toast.success(r.message); setPurModal(false); loadAll(pagination.page); } catch (err) { toast.error(getApiError(err)); } }} className="space-y-4">
          <div><label className="label">Item *</label><select className="input-field" required value={purForm.item_id} onChange={(e) => setPurForm({ ...purForm, item_id: e.target.value })}>{items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.quantity} {i.unit})</option>)}</select></div>
          <div><label className="label">Supplier</label><select className="input-field" value={purForm.supplier_id} onChange={(e) => setPurForm({ ...purForm, supplier_id: e.target.value })}><option value="">Select supplier...</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Quantity" type="number" step="0.01" required value={purForm.quantity} onChange={(e) => setPurForm({ ...purForm, quantity: e.target.value })} />
            <Input label={`Unit Cost (${sym})`} type="number" step="0.01" required value={purForm.unit_cost} onChange={(e) => setPurForm({ ...purForm, unit_cost: e.target.value })} />
            <Input label="Date" type="date" value={purForm.purchase_date} onChange={(e) => setPurForm({ ...purForm, purchase_date: e.target.value })} />
            <Input label="Invoice / Ref #" value={purForm.reference_number} onChange={(e) => setPurForm({ ...purForm, reference_number: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal isOpen={supModal} onClose={() => setSupModal(false)} title="Add Supplier" footer={<><Button variant="outline" onClick={() => setSupModal(false)}>Cancel</Button><Button type="submit" form="sup-form">Save Supplier</Button></>}>
        <form id="sup-form" onSubmit={async (e) => { e.preventDefault(); await opsService.invCreateSupplier(supForm); toast.success('Supplier added.'); setSupModal(false); loadAll(pagination.page); }} className="space-y-4">
          <Input label="Company Name" required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} />
          <Input label="Contact Person" value={supForm.contact_person} onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Phone" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} />
            <Input label="Email" type="email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} />
          </div>
          <Input label="Address" value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} />
        </form>
      </Modal>
    </div>
  );
}
