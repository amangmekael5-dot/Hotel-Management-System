import React, { useCallback, useEffect, useState } from 'react';
import { Plus, UtensilsCrossed, Receipt, Trash2, Upload, ShoppingBag, DollarSign } from 'lucide-react';
import { opsService } from '../services/opsService';
import { bookingService } from '../services/bookingService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime, humanizeLabel, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';

const ORDER_STATUS_BADGE = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  preparing: 'bg-sky-50 text-sky-700 border-sky-200',
  ready: 'bg-gold-50 text-gold-800 border-gold-300',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};

export default function Restaurant() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const sym = branding?.currency_symbol || 'ETB ';

  const [tab, setTab] = useState('orders'); // orders | menu
  const [orders, setOrders] = useState([]);
  const [sales, setSales] = useState({});
  const [categories, setCategories] = useState([]);
  const [menu, setMenu] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [catFilter, setCatFilter] = useState('all');

  const [orderModal, setOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({ order_type: 'room_service', reservation_id: '', customer_name: '', notes: '' });
  const [cart, setCart] = useState([]);

  const [menuModal, setMenuModal] = useState(false);
  const [menuForm, setMenuForm] = useState({ category_id: '', name: '', price: '', preparation_minutes: 20, description: '', is_available: true });
  const [menuImg, setMenuImg] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [oRes, cRes, mRes, rRes] = await Promise.all([
        opsService.ordersList({ limit: 40 }),
        opsService.menuCategories(),
        opsService.menuItems({ category_id: catFilter }),
        bookingService.list({ limit: 50, status: 'checked_in' }),
      ]);
      setOrders(oRes.data || []);
      setSales(oRes.summary || {});
      setCategories(cRes.data || []);
      setMenu(mRes.data || []);
      setReservations(rRes.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const addToCart = (item) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menu_item_id === item.id);
      if (existing) return prev.map((c) => c.menu_item_id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      return [...prev, { menu_item_id: item.id, name: item.name, price: Number(item.price), quantity: 1 }];
    });
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (!cart.length) return toast.error('Add at least one menu item.');
    setSaving(true);
    try {
      const res = await opsService.ordersCreate({ ...orderForm, items: cart });
      toast.success(res.message);
      setOrderModal(false);
      setCart([]);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateMenu = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(menuForm).forEach(([k, v]) => fd.append(k, v));
      if (menuImg) fd.append('image', menuImg);
      const res = await opsService.menuCreateItem(fd);
      toast.success(res.message);
      setMenuModal(false);
      setMenuImg(null);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const cartTotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Restaurant Revenue" value={formatCurrency(sales.total_revenue, sym)} subtitle="All non-cancelled orders" icon={DollarSign} accent="dark" />
        <StatCard title="Today's Sales" value={formatCurrency(sales.today_revenue, sym)} subtitle="Dining & room service" icon={UtensilsCrossed} accent="gold" />
        <StatCard title="Active Orders" value={sales.active_orders ?? 0} subtitle="Pending, preparing & ready" icon={ShoppingBag} accent="amber" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-neutral-200 p-1 self-start">
          <button onClick={() => setTab('orders')} className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === 'orders' ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600'}`}>Orders ({orders.length})</button>
          <button onClick={() => setTab('menu')} className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === 'menu' ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600'}`}>Menu Items ({menu.length})</button>
        </div>
        <div className="flex gap-2">
          {can('restaurant', 'create') && <Button variant="outline" icon={Plus} onClick={() => { setMenuForm({ category_id: categories[0]?.id || '', name: '', price: '', preparation_minutes: 20, description: '', is_available: true }); setMenuModal(true); }}>Add Menu Item</Button>}
          {can('restaurant', 'create') && <Button icon={Plus} onClick={() => { setCart([]); setOrderForm({ order_type: 'room_service', reservation_id: '', customer_name: '', notes: '' }); setOrderModal(true); }}>New Order</Button>}
        </div>
      </div>

      {tab === 'orders' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orders.map((o) => (
            <div key={o.id} className="card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-obsidian-950">{o.order_code} · {o.room_number ? `Room #${o.room_number}` : humanizeLabel(o.order_type)}</p>
                  <p className="text-xs text-neutral-500">{o.customer_name} · {formatDateTime(o.created_at)}</p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${ORDER_STATUS_BADGE[o.status] || ''}`}>{o.status}</span>
              </div>
              <div className="border-y border-neutral-100 py-2 space-y-1 text-xs">
                {(o.items || []).map((it) => (
                  <div key={it.id} className="flex justify-between">
                    <span>{it.item_name} × {it.quantity}</span>
                    <span className="font-semibold">{formatCurrency(it.total_price, sym)}</span>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-obsidian-950 text-sm">Total: {formatCurrency(o.total_amount, sym)}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {can('restaurant', 'update') && (
                    <select value={o.status} onChange={(e) => opsService.ordersStatus(o.id, e.target.value).then((r) => { toast.success(r.message); loadAll(); })} className="text-xs border border-neutral-300 rounded-lg px-2 py-1 bg-white">
                      {['pending', 'preparing', 'ready', 'delivered', 'cancelled'].map((s) => <option key={s} value={s}>{humanizeLabel(s)}</option>)}
                    </select>
                  )}
                  {o.reservation_id && !o.charged_to_invoice && o.status !== 'cancelled' && (
                    <Button size="sm" icon={Receipt} onClick={() => opsService.ordersChargeInvoice(o.id).then((r) => { toast.success(r.message); loadAll(); }).catch((err) => toast.error(getApiError(err)))}>Post to Bill</Button>
                  )}
                  {o.charged_to_invoice && <span className="text-[11px] font-semibold text-emerald-700">✓ Billed</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setCatFilter('all')} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${catFilter === 'all' ? 'bg-obsidian-950 text-gold-400' : 'bg-white border border-neutral-200 text-neutral-700'}`}>All</button>
            {categories.map((c) => (
              <button key={c.id} onClick={() => setCatFilter(String(c.id))} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${catFilter === String(c.id) ? 'bg-obsidian-950 text-gold-400' : 'bg-white border border-neutral-200 text-neutral-700'}`}>{c.name}</button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {menu.map((m) => (
              <div key={m.id} className="card overflow-hidden flex flex-col">
                <img src={m.image_url || '/rooms/standard.jpg'} alt={m.name} className="h-36 w-full object-cover" />
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex justify-between gap-2">
                      <h4 className="font-bold text-obsidian-950">{m.name}</h4>
                      <span className="font-bold text-gold-700 text-sm whitespace-nowrap">{formatCurrency(m.price, sym)}</span>
                    </div>
                    <p className="text-[11px] text-neutral-400">{m.category_name} · ~{m.preparation_minutes} min</p>
                    <p className="text-xs text-neutral-600 mt-1">{m.description}</p>
                  </div>
                  {can('restaurant', 'delete') && (
                    <button onClick={() => opsService.menuDeleteItem(m.id).then(() => { toast.success('Removed.'); loadAll(); })} className="self-end text-red-500 hover:bg-red-50 p-1.5 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Order Modal */}
      <Modal isOpen={orderModal} onClose={() => setOrderModal(false)} title="Create Food / Room Service Order" size="lg" footer={<><Button variant="outline" onClick={() => setOrderModal(false)}>Cancel</Button><Button type="submit" form="ord-form" loading={saving}>Submit Order ({formatCurrency(cartTotal, sym)})</Button></>}>
        <form id="ord-form" onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div><label className="label">Order Type</label><select className="input-field" value={orderForm.order_type} onChange={(e) => setOrderForm({ ...orderForm, order_type: e.target.value })}><option value="room_service">Room Service</option><option value="dine_in">Dine In</option><option value="takeaway">Takeaway</option></select></div>
            <div><label className="label">Link Room / Reservation</label><select className="input-field" value={orderForm.reservation_id} onChange={(e) => setOrderForm({ ...orderForm, reservation_id: e.target.value })}><option value="">Walk-in Guest</option>{reservations.map((r) => <option key={r.id} value={r.id}>#{r.room_number} — {r.guest_name}</option>)}</select></div>
            <Input label="Customer Name" value={orderForm.customer_name} onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })} placeholder="Auto from room" />
          </div>
          <div>
            <p className="label">Tap Menu Items to Add</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1">
              {menu.map((m) => (
                <button key={m.id} type="button" onClick={() => addToCart(m)} className="text-left p-2.5 rounded-xl border border-neutral-200 hover:border-gold-400 hover:bg-gold-50 text-xs transition">
                  <p className="font-bold truncate">{m.name}</p>
                  <p className="text-gold-700 font-semibold">{formatCurrency(m.price, sym)}</p>
                </button>
              ))}
            </div>
          </div>
          {cart.length > 0 && (
            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 space-y-1.5 text-xs">
              {cart.map((c) => (
                <div key={c.menu_item_id} className="flex items-center justify-between">
                  <span>{c.name} × {c.quantity}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{formatCurrency(c.price * c.quantity, sym)}</span>
                    <button type="button" onClick={() => setCart(cart.filter((x) => x.menu_item_id !== c.menu_item_id))} className="text-red-500">✕</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Input label="Special Notes" value={orderForm.notes} onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })} />
        </form>
      </Modal>

      {/* Add Menu Item Modal */}
      <Modal isOpen={menuModal} onClose={() => setMenuModal(false)} title="Add Menu Item" footer={<><Button variant="outline" onClick={() => setMenuModal(false)}>Cancel</Button><Button type="submit" form="menu-form" loading={saving}>Save Item</Button></>}>
        <form id="menu-form" onSubmit={handleCreateMenu} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Item Name" required value={menuForm.name} onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })} />
            <div><label className="label">Category *</label><select className="input-field" required value={menuForm.category_id} onChange={(e) => setMenuForm({ ...menuForm, category_id: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <Input label={`Price (${sym})`} type="number" step="0.01" required value={menuForm.price} onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })} />
            <Input label="Prep Time (min)" type="number" value={menuForm.preparation_minutes} onChange={(e) => setMenuForm({ ...menuForm, preparation_minutes: e.target.value })} />
          </div>
          <textarea rows={2} className="input-field" placeholder="Description..." value={menuForm.description} onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })} />
          <label className="btn-outline !py-1.5 !px-3 text-xs cursor-pointer"><Upload className="w-3.5 h-3.5" /> {menuImg ? menuImg.name : 'Upload Food Photo'}<input type="file" accept="image/*" className="hidden" onChange={(e) => setMenuImg(e.target.files?.[0] || null)} /></label>
        </form>
      </Modal>
    </div>
  );
}
