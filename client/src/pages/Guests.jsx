import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Eye, Edit3, Trash2, Crown, Mail, Phone, Award } from 'lucide-react';
import { guestService } from '../services/guestService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, formatDateTime, getApiError } from '../utils/formatters';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ConfirmModal from '../components/common/ConfirmModal';
import SearchBar from '../components/common/SearchBar';
import Pagination from '../components/common/Pagination';
import StatusBadge from '../components/common/StatusBadge';
import Table from '../components/common/Table';

const INITIAL_GUEST = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  id_type: 'passport',
  id_number: '',
  nationality: '',
  address: '',
  date_of_birth: '',
  is_vip: false,
  notes: '',
};

export default function Guests() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const sym = branding?.currency_symbol || '$';

  const [guests, setGuests] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [vipFilter, setVipFilter] = useState('all');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_GUEST);
  const [saving, setSaving] = useState(false);

  const [profile, setProfile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadGuests = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const res = await guestService.list({
          page,
          limit: 10,
          search: search || undefined,
          is_vip: vipFilter === 'all' ? undefined : vipFilter,
        });
        setGuests(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getApiError(err, 'Failed to load guests.'));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [search, vipFilter]
  );

  useEffect(() => {
    const t = setTimeout(() => loadGuests(1), 220);
    return () => clearTimeout(t);
  }, [loadGuests]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreate();
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_GUEST);
    setModalOpen(true);
  };

  const openEdit = (g) => {
    setEditing(g);
    setForm({
      first_name: g.first_name,
      last_name: g.last_name,
      email: g.email || '',
      phone: g.phone || '',
      id_type: g.id_type || 'passport',
      id_number: g.id_number || '',
      nationality: g.nationality || '',
      address: g.address || '',
      date_of_birth: g.date_of_birth ? String(g.date_of_birth).slice(0, 10) : '',
      is_vip: Boolean(g.is_vip),
      notes: g.notes || '',
    });
    setModalOpen(true);
  };

  const openProfile = async (g) => {
    try {
      const res = await guestService.get(g.id);
      setProfile(res.data);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim() || !form.phone.trim()) {
      toast.error('First name, last name, and phone are required.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await guestService.update(editing.id, form);
        toast.success(res.message);
      } else {
        const res = await guestService.create(form);
        toast.success(res.message);
      }
      setModalOpen(false);
      loadGuests(pagination.page);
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
      const res = await guestService.remove(deleteTarget.id);
      toast.success(res.message);
      setDeleteTarget(null);
      loadGuests(pagination.page);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'guest',
      label: 'Guest',
      render: (g) => (
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${g.is_vip ? 'bg-obsidian-950 text-gold-400 border border-gold-500/50' : 'bg-neutral-100 text-neutral-700'}`}>
            {g.first_name[0]}{g.last_name[0]}
          </div>
          <div>
            <p className="font-semibold text-obsidian-950 inline-flex items-center gap-1.5">
              {g.first_name} {g.last_name}
              {g.is_vip && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-gold-100 text-gold-800 border border-gold-300">
                  <Crown className="w-2.5 h-2.5 fill-gold-500" /> VIP
                </span>
              )}
            </p>
            <p className="text-[11px] text-neutral-400">{g.guest_code}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      label: 'Contact',
      render: (g) => (
        <div className="text-xs space-y-0.5">
          <p className="flex items-center gap-1.5 text-neutral-700"><Phone className="w-3 h-3 text-neutral-400" /> {g.phone}</p>
          {g.email && <p className="flex items-center gap-1.5 text-neutral-500"><Mail className="w-3 h-3 text-neutral-400" /> {g.email}</p>}
        </div>
      ),
    },
    {
      key: 'nationality',
      label: 'Nationality',
      render: (g) => <span className="text-xs text-neutral-700">{g.nationality || '—'}</span>,
    },
    {
      key: 'bookings',
      label: 'Bookings',
      render: (g) => <span className="font-semibold text-obsidian-900">{g.total_bookings}</span>,
    },
    {
      key: 'total_spent',
      label: 'Total Spent',
      render: (g) => <span className="font-bold text-obsidian-950">{formatCurrency(g.total_spent, sym)}</span>,
    },
    {
      key: 'loyalty_points',
      label: 'Points',
      render: (g) => (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-gold-700">
          <Award className="w-3.5 h-3.5" /> {g.loyalty_points}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      className: 'text-right',
      tdClassName: 'text-right whitespace-nowrap',
      render: (g) => (
        <div className="inline-flex items-center gap-1">
          <button
            onClick={() => openProfile(g)}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-obsidian-950"
            title="View guest profile & stay history"
          >
            <Eye className="w-4 h-4" />
          </button>
          {can('guests', 'update') && (
            <button
              onClick={() => openEdit(g)}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-gold-50 hover:text-gold-700"
              title="Edit guest"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          {can('guests', 'delete') && (
            <button
              onClick={() => setDeleteTarget(g)}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600"
              title="Delete guest"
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">Track guest profiles, VIP loyalty points, and stay histories.</p>
        {can('guests', 'create') && (
          <Button icon={Plus} onClick={openCreate}>
            Register Guest
          </Button>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search name, code, email, phone, ID number..."
            className="flex-1"
          />
          <select
            value={vipFilter}
            onChange={(e) => setVipFilter(e.target.value)}
            className="input-field md:w-44"
          >
            <option value="all">All Guests</option>
            <option value="1">VIP Guests Only</option>
            <option value="0">Standard Guests</option>
          </select>
        </div>

        <Table columns={columns} data={guests} loading={loading} emptyText="No guests registered yet." />
        <Pagination pagination={pagination} onPageChange={(p) => loadGuests(p)} />
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Guest — ${editing.first_name} ${editing.last_name}` : 'Register New Guest'}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="guest-form" loading={saving}>
              {editing ? 'Save Changes' : 'Register Guest'}
            </Button>
          </>
        }
      >
        <form id="guest-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="First Name"
              required
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
            />
            <Input
              label="Last Name"
              required
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            />
            <Input
              label="Phone Number"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              label="Email Address"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <div>
              <label className="label">ID Document Type</label>
              <select
                value={form.id_type}
                onChange={(e) => setForm({ ...form, id_type: e.target.value })}
                className="input-field"
              >
                <option value="passport">Passport</option>
                <option value="national_id">National ID</option>
                <option value="driver_license">Driver License</option>
                <option value="other">Other</option>
              </select>
            </div>
            <Input
              label="ID / Passport Number"
              value={form.id_number}
              onChange={(e) => setForm({ ...form, id_number: e.target.value })}
            />
            <Input
              label="Nationality"
              value={form.nationality}
              onChange={(e) => setForm({ ...form, nationality: e.target.value })}
            />
            <Input
              label="Date of Birth"
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
            />
          </div>
          <Input
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
          <div>
            <label className="label">Guest Notes & Preferences</label>
            <textarea
              rows={2}
              className="input-field"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Room preferences, dietary needs, allergies..."
            />
          </div>
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none rounded-xl border border-gold-300 bg-gold-50 px-4 py-2.5 w-full">
            <input
              type="checkbox"
              checked={form.is_vip}
              onChange={(e) => setForm({ ...form, is_vip: e.target.checked })}
              className="rounded border-gold-400 text-gold-600 focus:ring-gold-500"
            />
            <Crown className="w-4 h-4 text-gold-600 fill-gold-400" />
            <span className="text-sm font-semibold text-obsidian-950">Mark as VIP Guest</span>
          </label>
        </form>
      </Modal>

      {/* Guest Profile & History Modal */}
      <Modal
        isOpen={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile ? `${profile.first_name} ${profile.last_name}` : ''}
        subtitle={profile ? `${profile.guest_code} · ${profile.nationality || 'Guest Profile'}` : ''}
        size="xl"
      >
        {profile && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] font-semibold uppercase text-neutral-500">Tier</p>
                <p className="text-sm font-bold text-obsidian-950 mt-1 flex items-center gap-1">
                  {profile.is_vip ? <><Crown className="w-4 h-4 text-gold-500 fill-gold-400" /> VIP</> : 'Standard'}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] font-semibold uppercase text-neutral-500">Bookings</p>
                <p className="text-base font-bold text-obsidian-950 mt-0.5">{profile.bookings?.length || 0}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] font-semibold uppercase text-neutral-500">Loyalty Points</p>
                <p className="text-base font-bold text-gold-700 mt-0.5">{profile.loyalty_points}</p>
              </div>
              <div className="rounded-xl bg-obsidian-950 text-white p-3">
                <p className="text-[11px] font-semibold uppercase text-gold-400">Lifetime Spend</p>
                <p className="text-base font-bold mt-0.5">{formatCurrency(profile.total_spent, sym)}</p>
              </div>
            </div>

            {profile.notes && (
              <div className="rounded-xl bg-gold-50 border border-gold-200 p-3 text-xs text-gold-950">
                <span className="font-bold">Notes:</span> {profile.notes}
              </div>
            )}

            <div>
              <h4 className="text-sm font-bold text-obsidian-950 mb-2">Booking & Check-in/Check-out History</h4>
              {profile.bookings?.length ? (
                <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                  {profile.bookings.map((b) => (
                    <div key={b.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-obsidian-950">
                          {b.booking_code} · Room #{b.room_number} ({b.room_type_name})
                        </p>
                        <p className="text-neutral-500">
                          Scheduled: {formatDate(b.check_in_date)} → {formatDate(b.check_out_date)}
                        </p>
                        {(b.actual_check_in || b.actual_check_out) && (
                          <p className="text-emerald-700 mt-0.5">
                            In: {formatDateTime(b.actual_check_in)} | Out: {formatDateTime(b.actual_check_out)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-obsidian-950">{formatCurrency(b.total_amount, sym)}</span>
                        <StatusBadge status={b.status} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-400">No bookings recorded for this guest.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Guest"
        message={`Delete guest "${deleteTarget?.first_name} ${deleteTarget?.last_name}"? Guests with active reservations cannot be deleted.`}
        confirmText="Delete Guest"
      />
    </div>
  );
}
