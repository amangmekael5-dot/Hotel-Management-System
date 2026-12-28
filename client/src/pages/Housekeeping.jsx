import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Sparkles, CheckCircle2, ClipboardCheck, Trash2, Brush, AlertCircle } from 'lucide-react';
import { opsService } from '../services/opsService';
import { roomService } from '../services/roomService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatDateTime, humanizeLabel, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import Table from '../components/common/Table';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';

const HK_BADGE = {
  dirty: 'bg-red-50 text-red-700 border-red-200',
  cleaning: 'bg-amber-50 text-amber-800 border-amber-200',
  clean: 'bg-sky-50 text-sky-700 border-sky-200',
  inspected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function Housekeeping() {
  const { can } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('board'); // board | tasks | inspections
  const [overview, setOverview] = useState({ rooms: [], counts: {} });
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [inspections, setInspections] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [allRooms, setAllRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [taskModal, setTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({
    room_id: '',
    assigned_to: '',
    scheduled_date: new Date().toISOString().slice(0, 10),
    task_type: 'checkout_clean',
    priority: 'normal',
    status: 'dirty',
    notes: '',
  });
  const [inspectTarget, setInspectTarget] = useState(null);
  const [inspectForm, setInspectForm] = useState({ result: 'passed', score: 95, remarks: '' });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const [ov, tk, ins] = await Promise.all([
        opsService.hkOverview(),
        opsService.hkTasks({ page, limit: 10, search: search || undefined, status: statusFilter }),
        opsService.hkInspections(),
      ]);
      setOverview(ov);
      setTasks(tk.data || []);
      setPagination(tk.pagination);
      setInspections(ins.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter]);

  useEffect(() => {
    loadData(1);
    roomService.list({ limit: 100 }).then((r) => setAllRooms(r.data || [])).catch(() => {});
    opsService.empList({ limit: 100 }).then((e) => setEmployees(e.data || [])).catch(() => {});
  }, [loadData]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await opsService.hkCreateTask(taskForm);
      toast.success(res.message);
      setTaskModal(false);
      loadData(1);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (task, status) => {
    try {
      const res = await opsService.hkUpdateTask(task.id, { status });
      toast.success(res.message);
      loadData(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleInspect = async (e) => {
    e.preventDefault();
    if (!inspectTarget) return;
    setSaving(true);
    try {
      const res = await opsService.hkInspect(inspectTarget.id, inspectForm);
      toast.success(res.message);
      setInspectTarget(null);
      loadData(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await opsService.hkDeleteTask(id);
      toast.success('Task deleted.');
      loadData(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const taskCols = [
    {
      key: 'room',
      label: 'Room',
      render: (t) => (
        <div>
          <p className="font-bold text-obsidian-950">#{t.room_number}</p>
          <p className="text-xs text-neutral-500">{t.room_type_name}</p>
        </div>
      ),
    },
    { key: 'task_type', label: 'Task', render: (t) => <span className="text-xs font-medium">{humanizeLabel(t.task_type)}</span> },
    { key: 'assigned_to_name', label: 'Assignee', render: (t) => t.assigned_to_name || 'Unassigned' },
    { key: 'scheduled_date', label: 'Scheduled', render: (t) => <span className="text-xs">{formatDate(t.scheduled_date)}</span> },
    { key: 'priority', label: 'Priority', render: (t) => <span className="text-xs font-semibold uppercase">{t.priority}</span> },
    {
      key: 'status',
      label: 'Status',
      render: (t) => (
        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${HK_BADGE[t.status] || ''}`}>
          {t.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      tdClassName: 'text-right whitespace-nowrap',
      render: (t) => (
        <div className="inline-flex items-center gap-1">
          {can('housekeeping', 'update') && t.status === 'dirty' && (
            <Button size="sm" variant="outline" onClick={() => quickStatus(t, 'cleaning')}>Start</Button>
          )}
          {can('housekeeping', 'update') && t.status === 'cleaning' && (
            <Button size="sm" variant="dark" onClick={() => quickStatus(t, 'clean')}>Mark Clean</Button>
          )}
          {can('housekeeping', 'update') && (
            <button
              onClick={() => { setInspectTarget(t); setInspectForm({ result: 'passed', score: 95, remarks: '' }); }}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50"
              title="Supervisor inspection"
            >
              <ClipboardCheck className="w-4 h-4" />
            </button>
          )}
          {can('housekeeping', 'delete') && (
            <button onClick={() => handleDeleteTask(t.id)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50" title="Delete">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const c = overview.counts || {};

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard title="Dirty" value={c.dirty ?? 0} subtitle="Needs cleaning" icon={AlertCircle} accent="red" />
        <StatCard title="Cleaning" value={c.cleaning ?? 0} subtitle="In progress" icon={Brush} accent="amber" />
        <StatCard title="Clean" value={c.clean ?? 0} subtitle="Awaiting inspection" icon={Sparkles} accent="slate" />
        <StatCard title="Inspected" value={c.inspected ?? 0} subtitle="Ready for guests" icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-neutral-200 p-1 self-start">
          {['board', 'tasks', 'inspections'].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold capitalize transition ${
                tab === id ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600 hover:text-obsidian-950'
              }`}
            >
              {id === 'board' ? 'Room Status Board' : id === 'tasks' ? 'Cleaning Tasks' : 'Inspection History'}
            </button>
          ))}
        </div>
        {can('housekeeping', 'create') && (
          <Button icon={Plus} onClick={() => setTaskModal(true)}>Assign Cleaning Task</Button>
        )}
      </div>

      {tab === 'board' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {(overview.rooms || []).map((rm) => (
            <div key={rm.id} className="card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold text-obsidian-950">#{rm.room_number}</p>
                  <p className="text-[11px] text-neutral-500">{rm.room_type_name} · F{rm.floor}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${HK_BADGE[rm.cleaning_status] || ''}`}>
                  {rm.cleaning_status}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 truncate">
                Staff: <span className="font-medium text-neutral-800">{rm.last_assignee || 'None'}</span>
              </p>
              <p className="text-[10px] text-neutral-400">
                Cleaned: {rm.last_cleaned_at ? formatDateTime(rm.last_cleaned_at) : '—'}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'tasks' && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
            <SearchBar value={search} onChange={setSearch} placeholder="Search room # or assignee..." className="flex-1" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field md:w-44">
              <option value="all">All Statuses</option>
              <option value="dirty">Dirty</option>
              <option value="cleaning">Cleaning</option>
              <option value="clean">Clean</option>
              <option value="inspected">Inspected</option>
            </select>
          </div>
          <Table columns={taskCols} data={tasks} loading={loading} emptyText="No housekeeping tasks scheduled." />
          <Pagination pagination={pagination} onPageChange={(p) => loadData(p)} />
        </div>
      )}

      {tab === 'inspections' && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 border-b border-neutral-200 uppercase text-neutral-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Inspector</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Result</th>
                <th className="px-4 py-3">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {inspections.map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-500">{formatDateTime(i.inspected_at)}</td>
                  <td className="px-4 py-3 font-bold">#{i.room_number}</td>
                  <td className="px-4 py-3">{i.inspector_name || '—'}</td>
                  <td className="px-4 py-3 font-bold text-gold-700">{i.score}/100</td>
                  <td className="px-4 py-3 capitalize font-semibold">{i.result.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-neutral-600">{i.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={taskModal}
        onClose={() => setTaskModal(false)}
        title="Assign Housekeeping Task"
        footer={<><Button variant="outline" onClick={() => setTaskModal(false)}>Cancel</Button><Button type="submit" form="hk-form" loading={saving}>Create Task</Button></>}
      >
        <form id="hk-form" onSubmit={handleCreateTask} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Room *</label>
              <select className="input-field" required value={taskForm.room_id} onChange={(e) => setTaskForm({ ...taskForm, room_id: e.target.value })}>
                <option value="">Select room...</option>
                {allRooms.map((r) => <option key={r.id} value={r.id}>#{r.room_number} — {r.room_type_name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Assign Employee</label>
              <select className="input-field" value={taskForm.assigned_to} onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}>
                <option value="">Unassigned</option>
                {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.department_name})</option>)}
              </select>
            </div>
            <Input label="Scheduled Date" type="date" required value={taskForm.scheduled_date} onChange={(e) => setTaskForm({ ...taskForm, scheduled_date: e.target.value })} />
            <div>
              <label className="label">Task Type</label>
              <select className="input-field" value={taskForm.task_type} onChange={(e) => setTaskForm({ ...taskForm, task_type: e.target.value })}>
                <option value="checkout_clean">Checkout Clean</option>
                <option value="stayover_clean">Stayover Clean</option>
                <option value="deep_clean">Deep Clean</option>
                <option value="turndown">Turndown Service</option>
                <option value="inspection">Inspection</option>
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input-field" value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="label">Initial Status</label>
              <select className="input-field" value={taskForm.status} onChange={(e) => setTaskForm({ ...taskForm, status: e.target.value })}>
                <option value="dirty">Dirty</option>
                <option value="cleaning">Cleaning</option>
                <option value="clean">Clean</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea rows={2} className="input-field" value={taskForm.notes} onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(inspectTarget)}
        onClose={() => setInspectTarget(null)}
        title={inspectTarget ? `Inspect Room #${inspectTarget.room_number}` : ''}
        footer={<><Button variant="outline" onClick={() => setInspectTarget(null)}>Cancel</Button><Button type="submit" form="insp-form" loading={saving}>Submit Inspection</Button></>}
      >
        <form id="insp-form" onSubmit={handleInspect} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Result</label>
              <select className="input-field" value={inspectForm.result} onChange={(e) => setInspectForm({ ...inspectForm, result: e.target.value })}>
                <option value="passed">Passed (Ready for Guest)</option>
                <option value="needs_attention">Needs Attention (Mark Dirty)</option>
                <option value="failed">Failed (Re-clean)</option>
              </select>
            </div>
            <Input label="Score (0–100)" type="number" min="0" max="100" value={inspectForm.score} onChange={(e) => setInspectForm({ ...inspectForm, score: e.target.value })} />
          </div>
          <div>
            <label className="label">Remarks</label>
            <textarea rows={3} className="input-field" value={inspectForm.remarks} onChange={(e) => setInspectForm({ ...inspectForm, remarks: e.target.value })} placeholder="Cleanliness, minibar, lighting..." />
          </div>
        </form>
      </Modal>
    </div>
  );
}
