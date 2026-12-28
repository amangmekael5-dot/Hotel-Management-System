import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Edit3, Trash2, Printer, CreditCard, Wallet, Clock, AlertCircle } from 'lucide-react';
import { paymentService } from '../services/paymentService';
import { bookingService } from '../services/bookingService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, formatDateTime, humanizeLabel, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ConfirmModal from '../components/common/ConfirmModal';
import SearchBar from '../components/common/SearchBar';
import Pagination from '../components/common/Pagination';
import StatusBadge from '../components/common/StatusBadge';
import Table from '../components/common/Table';

const METHODS = ['cash', 'credit_card', 'debit_card', 'bank_transfer', 'mobile_money', 'online'];
const STATUSES = ['completed', 'partial', 'pending', 'refunded', 'failed'];

const INITIAL_FORM = {
  reservation_id: '',
  amount: '',
  payment_method: 'credit_card',
  status: '',
  reference_number: '',
  notes: '',
};

export default function Payments() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = branding?.currency_symbol || '$';

  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ total_collected: 0, total_outstanding: 0, total_pending: 0, total_refunded: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const [reservations, setReservations] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const [receipt, setReceipt] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadPayments = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const res = await paymentService.list({
          page,
          limit: 10,
          search: search || undefined,
          method: methodFilter,
          status: statusFilter,
        });
        setPayments(res.data || []);
        setSummary(res.summary || {});
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getApiError(err, 'Failed to load payments.'));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [search, methodFilter, statusFilter]
  );

  const loadReservations = useCallback(async () => {
    try {
      const res = await bookingService.list({ limit: 100 });
      setReservations((res.data || []).filter((r) => r.status !== 'cancelled'));
    } catch {
      // handled silently
    }
  }, []);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  useEffect(() => {
    const t = setTimeout(() => loadPayments(1), 220);
    return () => clearTimeout(t);
  }, [loadPayments]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreate();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedReservation = reservations.find((r) => String(r.id) === String(form.reservation_id));

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    loadReservations();
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      reservation_id: p.reservation_id,
      amount: p.amount,
      payment_method: p.payment_method,
      status: p.status,
      reference_number: p.reference_number || '',
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const openReceipt = async (p) => {
    try {
      const res = await paymentService.getReceipt(p.id);
      setReceipt(res.data);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing && !form.reservation_id) {
      toast.error('Please select a reservation.');
      return;
    }
    if (Number(form.amount) <= 0) {
      toast.error('Payment amount must be greater than zero.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await paymentService.update(editing.id, form);
        toast.success(res.message);
      } else {
        const res = await paymentService.create(form);
        toast.success(res.message);
      }
      setModalOpen(false);
      loadPayments(pagination.page);
      loadReservations();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await paymentService.remove(deleteTarget.id);
      toast.success(res.message);
      setDeleteTarget(null);
      loadPayments(pagination.page);
      loadReservations();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'receipt_number',
      label: 'Receipt #',
      render: (p) => (
        <div>
          <p className="font-bold text-obsidian-950">{p.receipt_number}</p>
          <p className="text-[11px] text-neutral-400">{formatDateTime(p.payment_date)}</p>
        </div>
      ),
    },
    {
      key: 'booking',
      label: 'Booking / Guest',
      render: (p) => (
        <div>
          <p className="font-semibold text-neutral-900">{p.guest_name}</p>
          <p className="text-xs text-neutral-500">
            {p.booking_code} · Room #{p.room_number}
          </p>
        </div>
      ),
    },
    {
      key: 'method',
      label: 'Method',
      render: (p) => (
        <div>
          <p className="text-xs font-semibold text-obsidian-900">{humanizeLabel(p.payment_method)}</p>
          {p.reference_number && <p className="text-[11px] text-neutral-400">Ref: {p.reference_number}</p>}
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount Paid',
      render: (p) => <span className="font-bold text-obsidian-950">{formatCurrency(p.amount, sym)}</span>,
    },
    {
      key: 'balance_due',
      label: 'Remaining Bal.',
      render: (p) => (
        <span className={`text-xs font-semibold ${Number(p.balance_due) > 0 ? 'text-amber-700' : 'text-emerald-600'}`}>
          {Number(p.balance_due) > 0 ? formatCurrency(p.balance_due, sym) : 'Settled'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      tdClassName: 'text-right whitespace-nowrap',
      render: (p) => (
        <div className="inline-flex items-center gap-1">
          <button
            onClick={() => openReceipt(p)}
            className="p-1.5 rounded-lg text-obsidian-900 hover:bg-gold-50 hover:text-gold-800"
            title="View & Print Receipt"
          >
            <Printer className="w-4 h-4" />
          </button>
          {can('payments', 'update') && (
            <button
              onClick={() => openEdit(p)}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-gold-50 hover:text-gold-700"
              title="Edit transaction"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          {can('payments', 'delete') && (
            <button
              onClick={() => setDeleteTarget(p)}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600"
              title="Delete payment"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Collected"
          value={formatCurrency(summary.total_collected, sym)}
          subtitle="Completed & partial receipts"
          icon={Wallet}
          accent="dark"
        />
        <StatCard
          title="Outstanding Balance"
          value={formatCurrency(summary.total_outstanding, sym)}
          subtitle="Open invoice balances"
          icon={AlertCircle}
          accent="amber"
        />
        <StatCard
          title="Pending Payments"
          value={formatCurrency(summary.total_pending, sym)}
          subtitle="Awaiting settlement"
          icon={Clock}
          accent="gold"
        />
        <StatCard
          title="Total Refunded"
          value={formatCurrency(summary.total_refunded, sym)}
          subtitle="Processed refunds"
          icon={CreditCard}
          accent="red"
        />
      </div>

      <div className="flex justify-end">
        {can('payments', 'create') && (
          <Button icon={Plus} onClick={openCreate}>
            Record Payment
          </Button>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search receipt #, booking #, guest, reference..."
            className="flex-1"
          />
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="input-field md:w-44"
          >
            <option value="all">All Methods</option>
            {METHODS.map((m) => (
              <option key={m} value={m}>{humanizeLabel(m)}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field md:w-44"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{humanizeLabel(s)}</option>
            ))}
          </select>
        </div>

        <Table columns={columns} data={payments} loading={loading} emptyText="No payment transactions found." />
        <Pagination pagination={pagination} onPageChange={(p) => loadPayments(p)} />
      </div>

      {/* Record / Edit Payment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Payment ${editing.receipt_number}` : 'Record Payment'}
        subtitle="Supports full settlement and partial deposits with live balance sync"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="payment-form" loading={saving}>
              {editing ? 'Update Transaction' : 'Record Payment'}
            </Button>
          </>
        }
      >
        <form id="payment-form" onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="label">
                Reservation <span className="text-red-500">*</span>
              </label>
              <select
                value={form.reservation_id}
                onChange={(e) => {
                  const chosen = reservations.find((r) => String(r.id) === e.target.value);
                  setForm({
                    ...form,
                    reservation_id: e.target.value,
                    amount: chosen && chosen.balance_due > 0 ? chosen.balance_due.toFixed(2) : '',
                  });
                }}
                className="input-field"
                required
              >
                <option value="">Select reservation...</option>
                {reservations.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.booking_code} — {r.guest_name} (Room #{r.room_number}) · Due: {formatCurrency(r.balance_due, sym)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!editing && selectedReservation && (
            <div className="rounded-xl bg-obsidian-950 text-white p-3.5 text-xs flex items-center justify-between border border-gold-500/30">
              <div>
                <p className="text-neutral-400">Reservation Total: <span className="text-white font-semibold">{formatCurrency(selectedReservation.total_amount, sym)}</span></p>
                <p className="text-neutral-400 mt-0.5">Already Paid: <span className="text-emerald-400 font-semibold">{formatCurrency(selectedReservation.amount_paid, sym)}</span></p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-gold-400">Balance Due</p>
                <p className="text-lg font-bold text-gold-400">{formatCurrency(selectedReservation.balance_due, sym)}</p>
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label={`Amount (${sym})`}
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
            <div>
              <label className="label">Payment Method</label>
              <select
                value={form.payment_method}
                onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                className="input-field"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>{humanizeLabel(m)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                {!editing && <option value="">Auto (completed / partial)</option>}
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{humanizeLabel(s)}</option>
                ))}
              </select>
            </div>
            <Input
              label="Reference Number"
              value={form.reference_number}
              onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
              placeholder="TXN / Wire / Slip #"
            />
          </div>

          <div>
            <label className="label">Notes</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Deposit details, card last 4 digits..."
            />
          </div>
        </form>
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal
        isOpen={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Payment Receipt"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setReceipt(null)}>Close</Button>
            <Button icon={Printer} onClick={() => window.print()}>
              Print Receipt
            </Button>
          </>
        }
      >
        {receipt && (
          <div className="print-area bg-white p-4 sm:p-6 rounded-xl border border-neutral-200 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-gold-500 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-obsidian-950">
                  {receipt.hotel?.hotel_name || branding.hotel_name}
                </h2>
                <p className="text-xs text-neutral-500 mt-1">
                  {receipt.hotel?.address}, {receipt.hotel?.city}, {receipt.hotel?.country}
                </p>
                <p className="text-xs text-neutral-500">
                  {receipt.hotel?.phone} · {receipt.hotel?.email}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-gold-700">Official Receipt</p>
                <p className="text-lg font-bold text-obsidian-950">{receipt.payment.receipt_number}</p>
                <p className="text-xs text-neutral-500">{formatDateTime(receipt.payment.payment_date)}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <p className="font-bold uppercase text-neutral-400">Billed To</p>
                <p className="font-bold text-sm text-obsidian-950">{receipt.payment.guest_name}</p>
                <p className="text-neutral-600">{receipt.payment.guest_email}</p>
                <p className="text-neutral-600">{receipt.payment.guest_phone}</p>
              </div>
              <div className="space-y-1 sm:text-right">
                <p className="font-bold uppercase text-neutral-400">Stay Details</p>
                <p className="font-semibold text-obsidian-950">
                  Booking {receipt.payment.booking_code} · Room #{receipt.payment.room_number}
                </p>
                <p className="text-neutral-600">
                  {formatDate(receipt.payment.check_in_date)} → {formatDate(receipt.payment.check_out_date)} ({receipt.payment.nights} nights)
                </p>
                <p className="text-neutral-600">Invoice: {receipt.payment.invoice_number || '—'}</p>
              </div>
            </div>

            <table className="w-full text-xs border border-neutral-200 rounded-lg overflow-hidden">
              <thead className="bg-obsidian-950 text-white">
                <tr>
                  <th className="px-3 py-2 text-left">Description</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                <tr>
                  <td className="px-3 py-2">
                    {receipt.payment.room_type_name} — Room #{receipt.payment.room_number} ({receipt.payment.nights} nights × {formatCurrency(receipt.payment.room_rate, sym)})
                  </td>
                  <td className="px-3 py-2 text-right font-medium">{formatCurrency(receipt.payment.subtotal, sym)}</td>
                </tr>
                {(receipt.services || []).map((s, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">{s.service_name} × {s.quantity}</td>
                    <td className="px-3 py-2 text-right font-medium">{formatCurrency(s.total_price, sym)}</td>
                  </tr>
                ))}
                <tr>
                  <td className="px-3 py-2 text-neutral-500">Tax</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(receipt.payment.tax_amount, sym)}</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 text-neutral-500">Service Charge</td>
                  <td className="px-3 py-2 text-right">{formatCurrency(receipt.payment.service_charge_amount, sym)}</td>
                </tr>
                {Number(receipt.payment.discount_amount) > 0 && (
                  <tr className="text-emerald-700">
                    <td className="px-3 py-2">Discount</td>
                    <td className="px-3 py-2 text-right">-{formatCurrency(receipt.payment.discount_amount, sym)}</td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="bg-neutral-50 rounded-xl p-4 space-y-1.5 text-xs border border-neutral-200">
              <div className="flex justify-between"><span>Reservation Total</span><span className="font-bold">{formatCurrency(receipt.payment.total_amount, sym)}</span></div>
              <div className="flex justify-between text-gold-800 font-bold text-sm">
                <span>This Payment ({humanizeLabel(receipt.payment.payment_method)})</span>
                <span>{formatCurrency(receipt.payment.amount, sym)}</span>
              </div>
              <div className="flex justify-between"><span>Total Paid to Date</span><span className="text-emerald-700 font-semibold">{formatCurrency(receipt.payment.amount_paid, sym)}</span></div>
              <div className="flex justify-between pt-1.5 border-t border-neutral-200 font-bold">
                <span>Remaining Balance</span>
                <span>{formatCurrency(receipt.payment.balance_due, sym)}</span>
              </div>
            </div>

            <p className="text-center text-xs text-neutral-400 pt-2">
              {receipt.hotel?.receipt_footer || 'Thank you for staying with us.'}
            </p>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Payment Record"
        message={`Delete receipt ${deleteTarget?.receipt_number} (${formatCurrency(deleteTarget?.amount, sym)})? The reservation's remaining balance will be automatically recalculated.`}
        confirmText="Delete Payment"
      />
    </div>
  );
}
