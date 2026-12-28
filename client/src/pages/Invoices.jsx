import React, { useCallback, useEffect, useState } from 'react';
import { FileDown, Eye, Ban, RefreshCw, FileText, Wallet, AlertCircle, Printer } from 'lucide-react';
import { opsService } from '../services/opsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import Table from '../components/common/Table';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';
import StatusBadge from '../components/common/StatusBadge';

export default function Invoices() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const sym = branding?.currency_symbol || 'ETB ';

  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [viewInv, setViewInv] = useState(null);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await opsService.invoicesList({ page, limit: 10, search: search || undefined, status: statusFilter });
      setInvoices(res.data || []);
      setSummary(res.summary || {});
      setPagination(res.pagination);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => loadData(1), 220);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleVoid = async (e) => {
    e.preventDefault();
    if (!voidTarget) return;
    setSaving(true);
    try {
      const res = await opsService.invoiceCancel(voidTarget.id, voidReason || 'Cancelled by administrator');
      toast.success(res.message);
      setVoidTarget(null);
      setVoidReason('');
      loadData(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'invoice_number', label: 'Invoice #', render: (i) => <div><p className="font-bold text-obsidian-950">{i.invoice_number}</p><p className="text-[11px] text-neutral-400">{i.booking_code}</p></div> },
    { key: 'guest_name', label: 'Guest', render: (i) => <div><p className="font-semibold">{i.guest_name}</p><p className="text-xs text-neutral-500">Room #{i.room_number}</p></div> },
    { key: 'due_date', label: 'Due Date', render: (i) => <span className="text-xs">{formatDate(i.due_date)}</span> },
    { key: 'total_amount', label: 'Total', render: (i) => <span className="font-bold">{formatCurrency(i.total_amount, sym)}</span> },
    { key: 'balance_due', label: 'Balance Due', render: (i) => <span className={`font-semibold text-xs ${Number(i.balance_due) > 0 ? 'text-amber-700' : 'text-emerald-600'}`}>{formatCurrency(i.balance_due, sym)}</span> },
    { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'actions', label: 'Actions', className: 'text-right', tdClassName: 'text-right whitespace-nowrap',
      render: (i) => (
        <div className="inline-flex items-center gap-1">
          <button onClick={() => opsService.invoiceGet(i.id).then((r) => setViewInv(r.data))} className="p-1.5 rounded-lg hover:bg-neutral-100" title="View Invoice"><Eye className="w-4 h-4" /></button>
          {can('invoices', 'export') && (
            <button onClick={() => opsService.invoicePdf(i.id, i.invoice_number).catch((e) => toast.error(getApiError(e)))} className="p-1.5 rounded-lg text-gold-700 hover:bg-gold-50" title="Download PDF"><FileDown className="w-4 h-4" /></button>
          )}
          {can('invoices', 'update') && i.status !== 'void' && (
            <>
              <button onClick={() => opsService.invoiceSync(i.reservation_id).then((r) => { toast.success(r.message); loadData(pagination.page); })} className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100" title="Recalculate from reservation"><RefreshCw className="w-4 h-4" /></button>
              <button onClick={() => setVoidTarget(i)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50" title="Void invoice"><Ban className="w-4 h-4" /></button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Billed" value={formatCurrency(summary.total_billed, sym)} subtitle="Non-voided invoices" icon={FileText} accent="dark" />
        <StatCard title="Total Paid" value={formatCurrency(summary.total_paid, sym)} subtitle="Settled receipts" icon={Wallet} accent="emerald" />
        <StatCard title="Outstanding" value={formatCurrency(summary.total_outstanding, sym)} subtitle={`${summary.void_count || 0} voided`} icon={AlertCircle} accent="amber" />
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
          <SearchBar value={search} onChange={setSearch} placeholder="Search invoice #, booking #, guest, room..." className="flex-1" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field md:w-48">
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="void">Void / Cancelled</option>
          </select>
        </div>
        <Table columns={columns} data={invoices} loading={loading} emptyText="No invoices found." />
        <Pagination pagination={pagination} onPageChange={(p) => loadData(p)} />
      </div>

      <Modal
        isOpen={Boolean(viewInv)}
        onClose={() => setViewInv(null)}
        title={viewInv ? `Invoice ${viewInv.invoice.invoice_number}` : ''}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setViewInv(null)}>Close</Button>
            {viewInv && <Button variant="dark" icon={Printer} onClick={() => window.print()}>Print</Button>}
            {viewInv && <Button icon={FileDown} onClick={() => opsService.invoicePdf(viewInv.invoice.id, viewInv.invoice.invoice_number)}>Download PDF</Button>}
          </>
        }
      >
        {viewInv && (
          <div className="print-area bg-white p-5 rounded-xl border border-neutral-200 space-y-4 text-xs">
            <div className="flex justify-between border-b-2 border-gold-500 pb-3">
              <div>
                <h2 className="font-display text-xl font-bold text-obsidian-950">{viewInv.hotel?.hotel_name || branding.hotel_name}</h2>
                <p className="text-neutral-500">{viewInv.hotel?.address}, {viewInv.hotel?.city}</p>
                {viewInv.hotel?.tin_number && <p className="text-neutral-500">TIN: {viewInv.hotel.tin_number}</p>}
              </div>
              <div className="text-right">
                <p className="font-bold text-gold-700 uppercase">Tax Invoice</p>
                <p className="text-base font-bold text-obsidian-950">{viewInv.invoice.invoice_number}</p>
                <StatusBadge status={viewInv.invoice.status} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><p className="text-neutral-400 uppercase font-bold">Billed To</p><p className="font-bold text-sm">{viewInv.invoice.guest_name}</p><p>{viewInv.invoice.guest_phone}</p></div>
              <div className="text-right"><p className="text-neutral-400 uppercase font-bold">Stay</p><p className="font-bold">Room #{viewInv.invoice.room_number} ({viewInv.invoice.nights} nt)</p><p>{formatDate(viewInv.invoice.check_in_date)} → {formatDate(viewInv.invoice.check_out_date)}</p></div>
            </div>
            <div className="border border-neutral-200 rounded-lg divide-y divide-neutral-100">
              <div className="p-2.5 flex justify-between"><span>Room Charges ({viewInv.invoice.nights} × {formatCurrency(viewInv.invoice.room_rate, sym)})</span><span className="font-semibold">{formatCurrency(viewInv.invoice.room_subtotal, sym)}</span></div>
              {(viewInv.services || []).map((s) => (
                <div key={s.id} className="p-2.5 flex justify-between"><span>{s.service_name} × {s.quantity}</span><span>{formatCurrency(s.total_price, sym)}</span></div>
              ))}
              <div className="p-2.5 flex justify-between text-neutral-500"><span>Tax</span><span>{formatCurrency(viewInv.invoice.tax_amount, sym)}</span></div>
              <div className="p-2.5 flex justify-between text-neutral-500"><span>Service Charge</span><span>{formatCurrency(viewInv.invoice.service_charge_amount, sym)}</span></div>
              <div className="p-2.5 flex justify-between font-bold text-sm bg-neutral-50"><span>Total</span><span>{formatCurrency(viewInv.invoice.total_amount, sym)}</span></div>
              <div className="p-2.5 flex justify-between text-emerald-700 font-semibold"><span>Paid</span><span>{formatCurrency(viewInv.invoice.amount_paid, sym)}</span></div>
              <div className="p-2.5 flex justify-between text-amber-700 font-bold text-sm"><span>Balance Due</span><span>{formatCurrency(viewInv.invoice.balance_due, sym)}</span></div>
            </div>
            {viewInv.invoice.cancelled_reason && (
              <p className="text-red-600 font-semibold">Void Reason: {viewInv.invoice.cancelled_reason}</p>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        title={`Cancel / Void ${voidTarget?.invoice_number || ''}`}
        footer={<><Button variant="outline" onClick={() => setVoidTarget(null)}>Back</Button><Button variant="danger" type="submit" form="void-form" loading={saving}>Confirm Void</Button></>}
      >
        <form id="void-form" onSubmit={handleVoid} className="space-y-3">
          <p className="text-xs text-neutral-600">This action marks the invoice as <strong>void</strong> and records the reason permanently in the audit log.</p>
          <Input label="Cancellation Reason *" required value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="e.g. Duplicate billing, booking waived..." />
        </form>
      </Modal>
    </div>
  );
}
