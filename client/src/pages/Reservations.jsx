import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Eye,
  Edit3,
  LogIn,
  LogOut,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Crown,
  Trash2,
} from 'lucide-react';
import { bookingService } from '../services/bookingService';
import { roomService } from '../services/roomService';
import { guestService } from '../services/guestService';
import { settingsService } from '../services/settingsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getApiError } from '../utils/formatters';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ConfirmModal from '../components/common/ConfirmModal';
import SearchBar from '../components/common/SearchBar';
import Pagination from '../components/common/Pagination';
import StatusBadge from '../components/common/StatusBadge';
import Table from '../components/common/Table';

const todayStr = () => new Date().toISOString().slice(0, 10);
const plusDaysStr = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

const INITIAL_FORM = {
  guest_id: '',
  room_id: '',
  check_in_date: todayStr(),
  check_out_date: plusDaysStr(2),
  adults: 2,
  children: 0,
  discount_amount: 0,
  status: 'confirmed',
  source: 'walk_in',
  special_requests: '',
  initial_payment: 0,
  payment_method: 'credit_card',
};

export default function Reservations() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = branding?.currency_symbol || '$';

  const [reservations, setReservations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const [guests, setGuests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [servicesCatalog, setServicesCatalog] = useState([]);

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [availability, setAvailability] = useState(null);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [saving, setSaving] = useState(false);

  // View details modal
  const [viewItem, setViewItem] = useState(null);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [serviceQty, setServiceQty] = useState(1);

  // Action confirmation
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [gRes, rRes, sRes] = await Promise.all([
        guestService.list({ limit: 100 }),
        roomService.list({ limit: 100 }),
        settingsService.listServices(),
      ]);
      setGuests(gRes.data || []);
      setRooms(rRes.data || []);
      setServicesCatalog(sRes.data || []);
    } catch {
      // Errors surfaced elsewhere
    }
  }, []);

  const loadReservations = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const res = await bookingService.list({
          page,
          limit: 10,
          search: search || undefined,
          status: statusFilter,
        });
        setReservations(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getApiError(err, 'Failed to load reservations.'));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [search, statusFilter]
  );

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    const t = setTimeout(() => loadReservations(1), 220);
    return () => clearTimeout(t);
  }, [loadReservations]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatic availability + live server-side price estimation
  useEffect(() => {
    if (!modalOpen || !form.room_id || !form.check_in_date || !form.check_out_date) {
      setAvailability(null);
      return;
    }
    let active = true;
    setCheckingAvail(true);
    bookingService
      .checkAvailability({
        room_id: form.room_id,
        check_in_date: form.check_in_date,
        check_out_date: form.check_out_date,
        exclude_id: editing?.id || undefined,
      })
      .then((res) => {
        if (active) setAvailability(res);
      })
      .catch((err) => {
        if (active) setAvailability({ available: false, reason: getApiError(err) });
      })
      .finally(() => {
        if (active) setCheckingAvail(false);
      });
    return () => {
      active = false;
    };
  }, [modalOpen, form.room_id, form.check_in_date, form.check_out_date, editing]);

  const openCreateModal = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setAvailability(null);
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditing(item);
    setForm({
      guest_id: item.guest_id,
      room_id: item.room_id,
      check_in_date: String(item.check_in_date).slice(0, 10),
      check_out_date: String(item.check_out_date).slice(0, 10),
      adults: item.adults,
      children: item.children,
      discount_amount: item.discount_amount || 0,
      status: item.status,
      source: item.source || 'walk_in',
      special_requests: item.special_requests || '',
      initial_payment: 0,
      payment_method: 'credit_card',
    });
    setModalOpen(true);
  };

  const openDetails = async (item) => {
    try {
      const res = await bookingService.get(item.id);
      setViewItem(res.data);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.guest_id || !form.room_id) {
      toast.error('Please select both a guest and a room.');
      return;
    }
    if (availability && !availability.available) {
      toast.error(availability.reason || 'Selected room is unavailable for those dates.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await bookingService.update(editing.id, form);
        toast.success(res.message);
      } else {
        const res = await bookingService.create(form);
        toast.success(res.message);
      }
      setModalOpen(false);
      loadReservations(pagination.page);
      loadLookups();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setActionLoading(true);
    try {
      const { type, item } = confirmAction;
      const res =
        type === 'confirm'
          ? await bookingService.confirm(item.id)
          : type === 'check_in'
            ? await bookingService.checkIn(item.id)
            : type === 'check_out'
              ? await bookingService.checkOut(item.id)
              : await bookingService.cancel(item.id);
      toast.success(res.message);
      setConfirmAction(null);
      loadReservations(pagination.page);
      if (viewItem?.id === item.id) {
        const refreshed = await bookingService.get(item.id);
        setViewItem(refreshed.data);
      }
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddService = async () => {
    if (!viewItem || !selectedServiceId) return;
    try {
      const res = await bookingService.addService(viewItem.id, {
        service_id: selectedServiceId,
        quantity: serviceQty,
      });
      toast.success(res.message);
      const refreshed = await bookingService.get(viewItem.id);
      setViewItem(refreshed.data);
      loadReservations(pagination.page);
      setSelectedServiceId('');
      setServiceQty(1);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleRemoveService = async (itemId) => {
    if (!viewItem) return;
    try {
      const res = await bookingService.removeService(viewItem.id, itemId);
      toast.success(res.message);
      const refreshed = await bookingService.get(viewItem.id);
      setViewItem(refreshed.data);
      loadReservations(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const netEstimate = availability?.estimate
    ? Math.max(0, availability.estimate.total_amount - Number(form.discount_amount || 0))
    : 0;

  const columns = [
    {
      key: 'booking_code',
      label: 'Booking #',
      render: (r) => (
        <div>
          <p className="font-bold text-obsidian-950">{r.booking_code}</p>
          <p className="text-[11px] text-neutral-400 uppercase">{r.source?.replace('_', ' ')}</p>
        </div>
      ),
    },
    {
      key: 'guest_name',
      label: 'Guest',
      render: (r) => (
        <div>
          <p className="font-semibold text-neutral-900 inline-flex items-center gap-1">
            {r.guest_name}
            {r.guest_is_vip && <Crown className="w-3.5 h-3.5 text-gold-500 fill-gold-400" />}
          </p>
          <p className="text-xs text-neutral-500">{r.guest_phone}</p>
        </div>
      ),
    },
    {
      key: 'room',
      label: 'Room',
      render: (r) => (
        <div>
          <p className="font-semibold text-obsidian-900">#{r.room_number}</p>
          <p className="text-xs text-neutral-500">{r.room_type_name}</p>
        </div>
      ),
    },
    {
      key: 'dates',
      label: 'Stay Dates',
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-neutral-800">{formatDate(r.check_in_date)}</p>
          <p className="text-neutral-400">
            → {formatDate(r.check_out_date)} ({r.nights} nt)
          </p>
        </div>
      ),
    },
    {
      key: 'totals',
      label: 'Total / Balance',
      render: (r) => (
        <div className="text-xs">
          <p className="font-bold text-obsidian-950">{formatCurrency(r.total_amount, sym)}</p>
          <p className={r.balance_due > 0 ? 'text-amber-700 font-semibold' : 'text-emerald-600'}>
            {r.status === 'cancelled'
              ? 'Void'
              : r.balance_due > 0
                ? `Due: ${formatCurrency(r.balance_due, sym)}`
                : 'Paid in full'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      tdClassName: 'text-right whitespace-nowrap',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <button
            onClick={() => openDetails(r)}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-obsidian-950"
            title="View reservation"
          >
            <Eye className="w-4 h-4" />
          </button>
          {can('reservations', 'update') && r.status === 'pending' && (
            <button
              onClick={() => setConfirmAction({ type: 'confirm', item: r })}
              className="p-1.5 rounded-lg text-gold-700 hover:bg-gold-50"
              title="Confirm booking"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          {can('reservations', 'update') && ['pending', 'confirmed'].includes(r.status) && (
            <button
              onClick={() => setConfirmAction({ type: 'check_in', item: r })}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
              title="Check in guest"
            >
              <LogIn className="w-4 h-4" />
            </button>
          )}
          {can('reservations', 'update') && r.status === 'checked_in' && (
            <button
              onClick={() => setConfirmAction({ type: 'check_out', item: r })}
              className="p-1.5 rounded-lg text-obsidian-900 hover:bg-neutral-200"
              title="Check out guest"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
          {can('reservations', 'update') && !['checked_out', 'cancelled'].includes(r.status) && (
            <>
              <button
                onClick={() => openEditModal(r)}
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-gold-50 hover:text-gold-700"
                title="Edit reservation"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setConfirmAction({ type: 'cancel', item: r })}
                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                title="Cancel reservation"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const actionMeta = {
    confirm: { title: 'Confirm Reservation', msg: 'Confirm this reservation and hold the room?', btn: 'Confirm Booking', danger: false },
    check_in: { title: 'Check-In Guest', msg: 'Mark guest as checked in and set room status to Occupied?', btn: 'Check In', danger: false },
    check_out: { title: 'Check-Out Guest', msg: 'Complete guest check-out and release the room?', btn: 'Check Out', danger: false },
    cancel: { title: 'Cancel Reservation', msg: 'Cancel this reservation and void its invoice balance?', btn: 'Cancel Reservation', danger: true },
  }[confirmAction?.type] || {};

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm text-neutral-500">
            Real-time overlap validation prevents double-booked rooms automatically.
          </p>
        </div>
        {can('reservations', 'create') && (
          <Button icon={Plus} onClick={openCreateModal}>
            New Reservation
          </Button>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search booking #, guest name, email, or room..."
            className="flex-1"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field md:w-48"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="checked_in">Checked In</option>
            <option value="checked_out">Checked Out</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <Table columns={columns} data={reservations} loading={loading} emptyText="No reservations found." />
        <Pagination pagination={pagination} onPageChange={(p) => loadReservations(p)} />
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Reservation ${editing.booking_code}` : 'Create Reservation'}
        subtitle="Automatic availability check & dynamic pricing with hotel tax and service charge"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="reservation-form"
              loading={saving}
              disabled={checkingAvail || (availability && !availability.available)}
            >
              {editing ? 'Update Reservation' : 'Confirm & Create'}
            </Button>
          </>
        }
      >
        <form id="reservation-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">
                Guest <span className="text-red-500">*</span>
              </label>
              <select
                value={form.guest_id}
                onChange={(e) => setForm({ ...form, guest_id: e.target.value })}
                className="input-field"
                required
              >
                <option value="">Select guest...</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.first_name} {g.last_name} {g.is_vip ? '★ VIP' : ''} ({g.phone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">
                Room <span className="text-red-500">*</span>
              </label>
              <select
                value={form.room_id}
                onChange={(e) => setForm({ ...form, room_id: e.target.value })}
                className="input-field"
                required
              >
                <option value="">Select room...</option>
                {rooms.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    #{rm.room_number} — {rm.room_type_name} ({formatCurrency(rm.price_per_night, sym)}/nt) [{rm.status}]
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Check-in Date"
              type="date"
              required
              value={form.check_in_date}
              onChange={(e) => setForm({ ...form, check_in_date: e.target.value })}
            />
            <Input
              label="Check-out Date"
              type="date"
              required
              min={form.check_in_date}
              value={form.check_out_date}
              onChange={(e) => setForm({ ...form, check_out_date: e.target.value })}
            />
            <Input
              label="Adults"
              type="number"
              min="1"
              value={form.adults}
              onChange={(e) => setForm({ ...form, adults: e.target.value })}
            />
            <Input
              label="Children"
              type="number"
              min="0"
              value={form.children}
              onChange={(e) => setForm({ ...form, children: e.target.value })}
            />
            <div>
              <label className="label">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="checked_in">Check In Immediately</option>
                {editing && <option value="checked_out">Checked Out</option>}
                {editing && <option value="cancelled">Cancelled</option>}
              </select>
            </div>
            <div>
              <label className="label">Booking Source</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="input-field"
              >
                <option value="walk_in">Walk-in</option>
                <option value="direct">Direct Phone</option>
                <option value="website">Website</option>
                <option value="ota">OTA (Booking/Expedia)</option>
                <option value="corporate">Corporate</option>
              </select>
            </div>
            <Input
              label={`Discount (${sym})`}
              type="number"
              step="0.01"
              min="0"
              value={form.discount_amount}
              onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
            />
            {!editing && (
              <Input
                label={`Initial Deposit (${sym})`}
                type="number"
                step="0.01"
                min="0"
                value={form.initial_payment}
                onChange={(e) => setForm({ ...form, initial_payment: e.target.value })}
              />
            )}
          </div>

          {!editing && Number(form.initial_payment) > 0 && (
            <div className="sm:w-1/2">
              <label className="label">Deposit Payment Method</label>
              <select
                value={form.payment_method}
                onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                className="input-field"
              >
                <option value="credit_card">Credit Card</option>
                <option value="debit_card">Debit Card</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="online">Online</option>
              </select>
            </div>
          )}

          <div>
            <label className="label">Special Requests</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.special_requests}
              onChange={(e) => setForm({ ...form, special_requests: e.target.value })}
              placeholder="Early check-in, foam pillows, airport shuttle..."
            />
          </div>

          {/* Availability & Live Price Breakdown */}
          {checkingAvail && (
            <div className="rounded-xl bg-neutral-50 border border-neutral-200 px-4 py-3 text-xs text-neutral-500">
              Checking room availability and calculating stay charges...
            </div>
          )}

          {!checkingAvail && availability && !availability.available && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{availability.reason}</span>
            </div>
          )}

          {!checkingAvail && availability?.available && (
            <div className="rounded-xl bg-obsidian-950 text-white p-4 border border-gold-500/30">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gold-400 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Room Available · {availability.nights} Night(s)
                </span>
                <span className="text-xs text-neutral-400">
                  {formatCurrency(availability.room_rate, sym)} / night
                </span>
              </div>
              <div className="space-y-1 text-xs text-neutral-300 border-t border-white/10 pt-2">
                <div className="flex justify-between">
                  <span>Room Subtotal</span>
                  <span>{formatCurrency(availability.estimate.subtotal, sym)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax ({availability.tax_rate}%)</span>
                  <span>{formatCurrency(availability.estimate.tax_amount, sym)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Service Charge ({availability.service_charge_rate}%)</span>
                  <span>{formatCurrency(availability.estimate.service_charge_amount, sym)}</span>
                </div>
                {Number(form.discount_amount) > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Discount</span>
                    <span>-{formatCurrency(form.discount_amount, sym)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-gold-400 pt-1.5 border-t border-white/10">
                  <span>Estimated Total</span>
                  <span>{formatCurrency(netEstimate, sym)}</span>
                </div>
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* View Details & Services Modal */}
      <Modal
        isOpen={Boolean(viewItem)}
        onClose={() => setViewItem(null)}
        title={viewItem ? `Reservation ${viewItem.booking_code}` : ''}
        subtitle={viewItem ? `${viewItem.guest_name} · Room #${viewItem.room_number} (${viewItem.room_type_name})` : ''}
        size="xl"
      >
        {viewItem && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] text-neutral-500 uppercase font-semibold">Status</p>
                <div className="mt-1"><StatusBadge status={viewItem.status} /></div>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] text-neutral-500 uppercase font-semibold">Dates</p>
                <p className="text-xs font-bold text-obsidian-950 mt-1">
                  {formatDate(viewItem.check_in_date)} → {formatDate(viewItem.check_out_date)}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] text-neutral-500 uppercase font-semibold">Total Bill</p>
                <p className="text-base font-bold text-obsidian-950 mt-0.5">{formatCurrency(viewItem.total_amount, sym)}</p>
              </div>
              <div className="rounded-xl bg-obsidian-950 text-white p-3">
                <p className="text-[11px] text-gold-400 uppercase font-semibold">Balance Due</p>
                <p className="text-base font-bold mt-0.5">
                  {formatCurrency(Math.max(0, viewItem.total_amount - viewItem.amount_paid), sym)}
                </p>
              </div>
            </div>

            {/* Extra Hotel Services */}
            <div className="border border-neutral-200 rounded-xl p-4">
              <h4 className="text-sm font-bold text-obsidian-950 mb-3">Room Services & Extra Charges</h4>
              {can('reservations', 'update') && !['cancelled', 'checked_out'].includes(viewItem.status) && (
                <div className="flex flex-col sm:flex-row gap-2 mb-3">
                  <select
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    className="input-field flex-1"
                  >
                    <option value="">Select service to add...</option>
                    {servicesCatalog.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatCurrency(s.price, sym)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={serviceQty}
                    onChange={(e) => setServiceQty(e.target.value)}
                    className="input-field sm:w-24"
                  />
                  <Button size="sm" onClick={handleAddService} disabled={!selectedServiceId}>
                    Add Charge
                  </Button>
                </div>
              )}

              {viewItem.services?.length ? (
                <div className="divide-y divide-neutral-100">
                  {viewItem.services.map((s) => (
                    <div key={s.id} className="flex items-center justify-between py-2 text-xs">
                      <span>
                        <span className="font-semibold text-obsidian-900">{s.service_name}</span> × {s.quantity}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-bold">{formatCurrency(s.total_price, sym)}</span>
                        {can('reservations', 'update') && !['cancelled', 'checked_out'].includes(viewItem.status) && (
                          <button
                            onClick={() => handleRemoveService(s.id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-400">No extra services attached to this booking.</p>
              )}
            </div>

            {/* Financial summary */}
            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 text-xs space-y-1.5">
              <div className="flex justify-between"><span>Room ({viewItem.nights} × {formatCurrency(viewItem.room_rate, sym)})</span><span>{formatCurrency(viewItem.subtotal, sym)}</span></div>
              <div className="flex justify-between"><span>Extra Services</span><span>{formatCurrency(viewItem.services_total, sym)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(viewItem.tax_amount, sym)}</span></div>
              <div className="flex justify-between"><span>Service Charge</span><span>{formatCurrency(viewItem.service_charge_amount, sym)}</span></div>
              {Number(viewItem.discount_amount) > 0 && (
                <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatCurrency(viewItem.discount_amount, sym)}</span></div>
              )}
              <div className="flex justify-between font-bold text-sm text-obsidian-950 pt-2 border-t border-neutral-200">
                <span>Total Amount</span><span>{formatCurrency(viewItem.total_amount, sym)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Total Paid</span><span>{formatCurrency(viewItem.amount_paid, sym)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        loading={actionLoading}
        title={actionMeta.title}
        message={actionMeta.msg}
        confirmText={actionMeta.btn}
        danger={actionMeta.danger}
      />
    </div>
  );
}
