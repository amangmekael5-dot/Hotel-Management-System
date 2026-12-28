import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Eye, Edit3, Trash2, Wrench, AlertTriangle, DollarSign, Upload } from 'lucide-react';
import { opsService } from '../services/opsService';
import { roomService } from '../services/roomService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime, humanizeLabel, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ConfirmModal from '../components/common/ConfirmModal';
import Table from '../components/common/Table';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';

const PRI_BADGE = {
  low: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  medium: 'bg-amber-50 text-amber-800 border-amber-200',
  high: 'bg-orange-50 text-orange-700 border-orange-200',
  urgent: 'bg-red-50 text-red-700 border-red-200',
};

export default function Maintenance() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const sym = branding?.currency_symbol || 'ETB ';

  const [tickets, setTickets] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [rooms, setRooms] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    room_id: '', assigned_to: '', title: '', description: '', category: 'electrical',
    priority: 'medium', status: 'open', estimated_cost: 0, actual_cost: 0, block_room: true, update_note: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [viewTicket, setViewTicket] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await opsService.mntList({
        page, limit: 10, search: search || undefined, status: statusFilter, priority: priorityFilter,
      });
      setTickets(res.data || []);
      setSummary(res.summary || {});
      setPagination(res.pagination);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => {
    loadData(1);
    roomService.list({ limit: 100 }).then((r) => setRooms(r.data || [])).catch(() => {});
    opsService.empList({ limit: 100 }).then((e) => setEmployees(e.data || [])).catch(() => {});
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({ room_id: '', assigned_to: '', title: '', description: '', category: 'electrical', priority: 'medium', status: 'open', estimated_cost: 0, actual_cost: 0, block_room: true, update_note: '' });
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditing(t);
    setForm({
      room_id: t.room_id, assigned_to: t.assigned_to || '', title: t.title, description: t.description,
      category: t.category, priority: t.priority, status: t.status,
      estimated_cost: t.estimated_cost, actual_cost: t.actual_cost, block_room: Boolean(t.block_room), update_note: '',
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);
      const res = editing ? await opsService.mntUpdate(editing.id, fd) : await opsService.mntCreate(fd);
      toast.success(res.message);
      setModalOpen(false);
      loadData(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'ticket_code', label: 'Ticket', render: (t) => <div><p className="font-bold text-obsidian-950">{t.ticket_code}</p><p className="text-[11px] text-neutral-400">Room #{t.room_number}</p></div> },
    { key: 'title', label: 'Issue', render: (t) => <div><p className="font-semibold text-neutral-900">{t.title}</p><p className="text-[11px] text-neutral-500 capitalize">{t.category}</p></div> },
    { key: 'technician_name', label: 'Technician', render: (t) => t.technician_name || 'Unassigned' },
    { key: 'priority', label: 'Priority', render: (t) => <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border uppercase ${PRI_BADGE[t.priority] || ''}`}>{t.priority}</span> },
    { key: 'actual_cost', label: 'Repair Cost', render: (t) => <span className="font-semibold">{formatCurrency(t.actual_cost, sym)}</span> },
    { key: 'status', label: 'Status', render: (t) => <span className="text-xs font-semibold capitalize">{humanizeLabel(t.status)}</span> },
    {
      key: 'actions', label: 'Actions', className: 'text-right', tdClassName: 'text-right whitespace-nowrap',
      render: (t) => (
        <div className="inline-flex items-center gap-1">
          <button onClick={() => opsService.mntGet(t.id).then((r) => setViewTicket(r.data))} className="p-1.5 rounded-lg hover:bg-neutral-100"><Eye className="w-4 h-4" /></button>
          {can('maintenance', 'update') && <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg hover:bg-gold-50 text-gold-700"><Edit3 className="w-4 h-4" /></button>}
          {can('maintenance', 'delete') && <button onClick={() => setDeleteTarget(t)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"><Trash2 className="w-4 h-4" /></button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Active Tickets" value={summary.active_tickets ?? 0} subtitle="Open & in progress" icon={Wrench} accent="amber" />
        <StatCard title="Urgent Issues" value={summary.urgent_tickets ?? 0} subtitle="High attention required" icon={AlertTriangle} accent="red" />
        <StatCard title="Repair Expenses" value={formatCurrency(summary.total_repair_cost, sym)} subtitle="Cumulative recorded cost" icon={DollarSign} accent="dark" />
      </div>

      <div className="flex justify-end">
        {can('maintenance', 'create') && <Button icon={Plus} onClick={openCreate}>New Maintenance Request</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
          <SearchBar value={search} onChange={setSearch} placeholder="Search ticket #, title, room #..." className="flex-1" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field md:w-44">
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="waiting_parts">Waiting Parts</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="input-field md:w-40">
            <option value="all">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>
        </div>
        <Table columns={columns} data={tickets} loading={loading} emptyText="No maintenance tickets found." />
        <Pagination pagination={pagination} onPageChange={(p) => loadData(p)} />
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Update ${editing.ticket_code}` : 'Register Maintenance Request'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" form="mnt-form" loading={saving}>Save Ticket</Button></>}
      >
        <form id="mnt-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Affected Room *</label>
              <select className="input-field" required disabled={Boolean(editing)} value={form.room_id} onChange={(e) => setForm({ ...form, room_id: e.target.value })}>
                <option value="">Select room...</option>
                {rooms.map((r) => <option key={r.id} value={r.id}>#{r.room_number} — {r.room_type_name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Assign Technician</label>
              <select className="input-field" value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
                <option value="">Unassigned</option>
                {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.department_name})</option>)}
              </select>
            </div>
            <Input label="Issue Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <div>
              <label className="label">Category</label>
              <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['electrical', 'plumbing', 'hvac', 'furniture', 'appliance', 'structural', 'other'].map((c) => <option key={c} value={c}>{humanizeLabel(c)}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input-field" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                {['low', 'medium', 'high', 'urgent'].map((p) => <option key={p} value={p}>{humanizeLabel(p)}</option>)}
              </select>
            </div>
            {editing && (
              <div>
                <label className="label">Status</label>
                <select className="input-field" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {['open', 'in_progress', 'waiting_parts', 'resolved', 'closed'].map((s) => <option key={s} value={s}>{humanizeLabel(s)}</option>)}
                </select>
              </div>
            )}
            <Input label={`Estimated Cost (${sym})`} type="number" step="0.01" min="0" value={form.estimated_cost} onChange={(e) => setForm({ ...form, estimated_cost: e.target.value })} />
            {editing && <Input label={`Actual Cost (${sym})`} type="number" step="0.01" min="0" value={form.actual_cost} onChange={(e) => setForm({ ...form, actual_cost: e.target.value })} />}
          </div>
          <div>
            <label className="label">Description *</label>
            <textarea rows={2} required className="input-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          {editing && (
            <Input label="Progress Update Note" value={form.update_note} onChange={(e) => setForm({ ...form, update_note: e.target.value })} placeholder="Parts replaced, work completed..." />
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={form.block_room} onChange={(e) => setForm({ ...form, block_room: e.target.checked })} className="rounded text-gold-600" />
              Block room from booking until resolved
            </label>
            <label className="btn-outline !py-1.5 !px-3 text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {imageFile ? imageFile.name : 'Upload Photo'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
            </label>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(viewTicket)} onClose={() => setViewTicket(null)} title={viewTicket ? `${viewTicket.ticket_code} — Room #${viewTicket.room_number}` : ''} size="lg">
        {viewTicket && (
          <div className="space-y-4">
            {viewTicket.image_url && <img src={viewTicket.image_url} alt="Issue" className="w-full h-48 object-cover rounded-xl border border-neutral-200" />}
            <div>
              <h4 className="font-bold text-obsidian-950">{viewTicket.title}</h4>
              <p className="text-sm text-neutral-600 mt-1">{viewTicket.description}</p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200"><p className="text-neutral-500">Status</p><p className="font-bold mt-0.5 capitalize">{humanizeLabel(viewTicket.status)}</p></div>
              <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200"><p className="text-neutral-500">Estimated</p><p className="font-bold mt-0.5">{formatCurrency(viewTicket.estimated_cost, sym)}</p></div>
              <div className="p-3 rounded-xl bg-obsidian-950 text-gold-400"><p className="text-neutral-400">Actual Cost</p><p className="font-bold mt-0.5">{formatCurrency(viewTicket.actual_cost, sym)}</p></div>
            </div>
            <div>
              <p className="label">History Timeline</p>
              <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                {(viewTicket.updates || []).map((u) => (
                  <div key={u.id} className="p-3 text-xs">
                    <div className="flex justify-between font-semibold"><span>{humanizeLabel(u.status)} · {u.updated_by_name || 'System'}</span><span className="text-neutral-400">{formatDateTime(u.created_at)}</span></div>
                    <p className="text-neutral-600 mt-0.5">{u.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          await opsService.mntDelete(deleteTarget.id);
          toast.success('Ticket deleted.');
          setDeleteTarget(null);
          loadData(pagination.page);
        }}
        title="Delete Ticket"
        message={`Delete maintenance ticket ${deleteTarget?.ticket_code}?`}
      />
    </div>
  );
}
