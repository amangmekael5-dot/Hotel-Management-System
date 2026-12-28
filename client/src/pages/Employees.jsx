import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Users, Building2, Clock, CheckCircle2 } from 'lucide-react';
import { opsService } from '../services/opsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, isValidEthiopianPhone, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ConfirmModal from '../components/common/ConfirmModal';
import Table from '../components/common/Table';
import Pagination from '../components/common/Pagination';
import SearchBar from '../components/common/SearchBar';

export default function Employees() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const sym = branding?.currency_symbol || 'ETB ';

  const [tab, setTab] = useState('directory'); // directory | attendance | shifts
  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [departments, setDepartments] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ full_name: '', department_id: '', position: '', email: '', phone: '+2519', hire_date: new Date().toISOString().slice(0, 10), salary: '', status: 'active' });
  const [shiftModal, setShiftModal] = useState(false);
  const [shiftForm, setShiftForm] = useState({ name: '', start_time: '06:00', end_time: '14:00', description: '' });
  const [attModal, setAttModal] = useState(false);
  const [attForm, setAttForm] = useState({ employee_id: '', shift_id: '', work_date: new Date().toISOString().slice(0, 10), check_in: '08:00', status: 'present', notes: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const [eRes, dRes, sRes, aRes] = await Promise.all([
        opsService.empList({ page, limit: 10, search: search || undefined, department_id: deptFilter }),
        opsService.empDepartments(),
        opsService.empShifts(),
        opsService.empAttendance(attDate),
      ]);
      setEmployees(eRes.data || []);
      setPagination(eRes.pagination);
      setDepartments(dRes.data || []);
      setShifts(sRes.data || []);
      setAttendance(aRes.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, deptFilter, attDate]);

  useEffect(() => {
    const t = setTimeout(() => loadAll(1), 220);
    return () => clearTimeout(t);
  }, [loadAll]);

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    if (form.phone.startsWith('+251') && !isValidEthiopianPhone(form.phone)) {
      toast.error('Enter a valid Ethiopian phone number (e.g. +251911234567 or 0911234567).');
      return;
    }
    setSaving(true);
    try {
      const res = editing ? await opsService.empUpdate(editing.id, form) : await opsService.empCreate(form);
      toast.success(res.message);
      setModalOpen(false);
      loadAll(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'employee', label: 'Employee', render: (e) => <div><p className="font-bold text-obsidian-950">{e.full_name}</p><p className="text-[11px] text-neutral-400">{e.employee_code} · {e.position}</p></div> },
    { key: 'department_name', label: 'Department', render: (e) => <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gold-50 text-gold-800 border border-gold-200">{e.department_name}</span> },
    { key: 'phone', label: 'Contact', render: (e) => <div className="text-xs"><p>{e.phone}</p><p className="text-neutral-400">{e.email || '—'}</p></div> },
    { key: 'hire_date', label: 'Hire Date', render: (e) => <span className="text-xs">{formatDate(e.hire_date)}</span> },
    { key: 'salary', label: 'Salary', render: (e) => <span className="font-semibold text-xs">{formatCurrency(e.salary, sym)}</span> },
    { key: 'status', label: 'Status', render: (e) => <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${e.status === 'active' ? 'bg-emerald-50 text-emerald-700' : e.status === 'on_leave' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'}`}>{e.status.replace('_', ' ')}</span> },
    {
      key: 'actions', label: 'Actions', className: 'text-right', tdClassName: 'text-right whitespace-nowrap',
      render: (e) => (
        <div className="inline-flex items-center gap-1">
          {can('employees', 'update') && <button onClick={() => { setEditing(e); setForm({ full_name: e.full_name, department_id: e.department_id, position: e.position, email: e.email || '', phone: e.phone, hire_date: String(e.hire_date).slice(0, 10), salary: e.salary, status: e.status }); setModalOpen(true); }} className="p-1.5 rounded-lg hover:bg-gold-50 text-gold-700"><Edit3 className="w-4 h-4" /></button>}
          {can('employees', 'delete') && <button onClick={() => setDeleteTarget(e)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500"><Trash2 className="w-4 h-4" /></button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Staff" value={pagination.total ?? 0} subtitle="Registered employees" icon={Users} accent="dark" />
        <StatCard title="Departments" value={departments.length} subtitle="Operational divisions" icon={Building2} accent="gold" />
        <StatCard title="Present Today" value={attendance.filter((a) => a.status === 'present' || a.status === 'late').length} subtitle={`${shifts.length} work shifts`} icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-neutral-200 p-1 self-start">
          {['directory', 'attendance', 'shifts'].map((id) => (
            <button key={id} onClick={() => setTab(id)} className={`px-3.5 py-2 rounded-lg text-xs font-semibold capitalize ${tab === id ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600'}`}>{id}</button>
          ))}
        </div>
        <div className="flex gap-2">
          {tab === 'directory' && can('employees', 'create') && (
            <Button icon={Plus} onClick={() => { setEditing(null); setForm({ full_name: '', department_id: departments[0]?.id || '', position: '', email: '', phone: '+2519', hire_date: new Date().toISOString().slice(0, 10), salary: '', status: 'active' }); setModalOpen(true); }}>Register Employee</Button>
          )}
          {tab === 'attendance' && can('employees', 'create') && (
            <Button icon={Plus} onClick={() => { setAttForm({ employee_id: employees[0]?.id || '', shift_id: shifts[0]?.id || '', work_date: attDate, check_in: '08:00', status: 'present', notes: '' }); setAttModal(true); }}>Log Attendance</Button>
          )}
          {tab === 'shifts' && can('employees', 'create') && (
            <Button icon={Plus} onClick={() => setShiftModal(true)}>Add Shift</Button>
          )}
        </div>
      </div>

      {tab === 'directory' && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
            <SearchBar value={search} onChange={setSearch} placeholder="Search name, ID, position, phone..." className="flex-1" />
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="input-field md:w-52">
              <option value="all">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.employee_count})</option>)}
            </select>
          </div>
          <Table columns={columns} data={employees} loading={loading} emptyText="No employees found." />
          <Pagination pagination={pagination} onPageChange={(p) => loadAll(p)} />
        </div>
      )}

      {tab === 'attendance' && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-neutral-100 flex items-center gap-3">
            <label className="text-xs font-semibold text-neutral-500">Work Date:</label>
            <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="input-field max-w-[200px]" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 border-b border-neutral-200 uppercase text-neutral-500">
                <tr><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Shift</th><th className="px-4 py-3">Check-in</th><th className="px-4 py-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {attendance.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-neutral-400">No attendance logged for {attDate}.</td></tr> : attendance.map((a) => (
                  <tr key={a.id}><td className="px-4 py-3 font-semibold">{a.full_name}</td><td className="px-4 py-3">{a.department_name}</td><td className="px-4 py-3">{a.shift_name || '—'}</td><td className="px-4 py-3">{a.check_in || '—'}</td><td className="px-4 py-3 capitalize font-semibold">{a.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'shifts' && (
        <div className="grid sm:grid-cols-3 gap-4">
          {shifts.map((s) => (
            <div key={s.id} className="card p-5 space-y-2">
              <div className="flex items-center gap-2 text-gold-700 font-bold"><Clock className="w-4 h-4" /> {s.name}</div>
              <p className="text-lg font-bold text-obsidian-950">{String(s.start_time).slice(0, 5)} – {String(s.end_time).slice(0, 5)}</p>
              <p className="text-xs text-neutral-500">{s.description || 'Standard hotel shift'}</p>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.full_name}` : 'Register Employee'} footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" form="emp-form" loading={saving}>Save Employee</Button></>}>
        <form id="emp-form" onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Full Name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            <div><label className="label">Department *</label><select className="input-field" required value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })}>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
            <Input label="Position" required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
            <Input label="Phone (ET: +2519...)" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="Hire Date" type="date" value={form.hire_date} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} />
            <Input label={`Monthly Salary (${sym})`} type="number" step="0.01" min="0" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} />
            <div><label className="label">Status</label><select className="input-field" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="on_leave">On Leave</option><option value="inactive">Inactive</option></select></div>
          </div>
        </form>
      </Modal>

      <Modal isOpen={attModal} onClose={() => setAttModal(false)} title="Record Attendance" footer={<><Button variant="outline" onClick={() => setAttModal(false)}>Cancel</Button><Button type="submit" form="att-form">Save</Button></>}>
        <form id="att-form" onSubmit={async (e) => { e.preventDefault(); await opsService.empRecordAttendance(attForm); toast.success('Attendance recorded.'); setAttModal(false); loadAll(pagination.page); }} className="space-y-4">
          <div><label className="label">Employee *</label><select className="input-field" required value={attForm.employee_id} onChange={(e) => setAttForm({ ...attForm, employee_id: e.target.value })}>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</select></div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Shift</label><select className="input-field" value={attForm.shift_id} onChange={(e) => setAttForm({ ...attForm, shift_id: e.target.value })}>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <Input label="Work Date" type="date" value={attForm.work_date} onChange={(e) => setAttForm({ ...attForm, work_date: e.target.value })} />
            <Input label="Check-in Time" type="time" value={attForm.check_in} onChange={(e) => setAttForm({ ...attForm, check_in: e.target.value })} />
            <div><label className="label">Status</label><select className="input-field" value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="on_leave">On Leave</option></select></div>
          </div>
        </form>
      </Modal>

      <Modal isOpen={shiftModal} onClose={() => setShiftModal(false)} title="Create Work Shift" footer={<><Button variant="outline" onClick={() => setShiftModal(false)}>Cancel</Button><Button type="submit" form="shift-form">Create Shift</Button></>}>
        <form id="shift-form" onSubmit={async (e) => { e.preventDefault(); await opsService.empCreateShift(shiftForm); toast.success('Shift created.'); setShiftModal(false); loadAll(pagination.page); }} className="space-y-4">
          <Input label="Shift Name" required value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Start Time" type="time" value={shiftForm.start_time} onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })} />
            <Input label="End Time" type="time" value={shiftForm.end_time} onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })} />
          </div>
          <Input label="Description" value={shiftForm.description} onChange={(e) => setShiftForm({ ...shiftForm, description: e.target.value })} />
        </form>
      </Modal>

      <ConfirmModal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={async () => { await opsService.empDelete(deleteTarget.id); toast.success('Employee deleted.'); setDeleteTarget(null); loadAll(pagination.page); }} title="Remove Employee" message={`Remove ${deleteTarget?.full_name}?`} />
    </div>
  );
}
