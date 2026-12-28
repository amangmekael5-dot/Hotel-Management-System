import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Edit3, Trash2, Eye, BedDouble, Layers, Upload, Users, Sparkles } from 'lucide-react';
import { roomService } from '../services/roomService';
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

const ROOM_STATUSES = ['available', 'occupied', 'booked', 'cleaning', 'maintenance'];

const INITIAL_ROOM_FORM = {
  room_number: '',
  room_type_id: '',
  floor: 1,
  price_per_night: '',
  capacity: 2,
  status: 'available',
  description: '',
};

const INITIAL_TYPE_FORM = {
  name: '',
  base_price: '',
  capacity: 2,
  bed_type: '1 King Bed',
  amenities: '',
  description: '',
};

export default function Rooms() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const sym = branding?.currency_symbol || '$';

  const [tab, setTab] = useState('rooms'); // 'rooms' | 'types'
  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  // Room modal state
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState(INITIAL_ROOM_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [saving, setSaving] = useState(false);

  // View details modal
  const [viewRoom, setViewRoom] = useState(null);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Room type modal
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState(INITIAL_TYPE_FORM);

  const loadTypes = useCallback(async () => {
    try {
      const res = await roomService.listTypes();
      setRoomTypes(res.data || []);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to load room types.'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadRooms = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const res = await roomService.list({
          page,
          limit: 8,
          search: search || undefined,
          status: statusFilter,
          room_type_id: typeFilter,
        });
        setRooms(res.data || []);
        setPagination(res.pagination);
      } catch (err) {
        toast.error(getApiError(err, 'Failed to load rooms.'));
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [search, statusFilter, typeFilter]
  );

  useEffect(() => {
    loadTypes();
  }, [loadTypes]);

  useEffect(() => {
    const timer = setTimeout(() => loadRooms(1), 220);
    return () => clearTimeout(timer);
  }, [loadRooms]);

  const openAddRoom = () => {
    setEditingRoom(null);
    const defaultType = roomTypes[0];
    setRoomForm({
      ...INITIAL_ROOM_FORM,
      room_type_id: defaultType?.id || '',
      price_per_night: defaultType?.base_price || '',
      capacity: defaultType?.capacity || 2,
    });
    setImageFile(null);
    setImagePreview('');
    setRoomModalOpen(true);
  };

  const openEditRoom = (room) => {
    setEditingRoom(room);
    setRoomForm({
      room_number: room.room_number,
      room_type_id: room.room_type_id,
      floor: room.floor,
      price_per_night: room.price_per_night,
      capacity: room.capacity,
      status: room.status,
      description: room.description || '',
    });
    setImageFile(null);
    setImagePreview(room.image_url || '');
    setRoomModalOpen(true);
  };

  const openRoomDetails = async (room) => {
    try {
      const res = await roomService.get(room.id);
      setViewRoom(res.data);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    if (!roomForm.room_number.trim() || !roomForm.room_type_id || Number(roomForm.price_per_night) <= 0) {
      toast.error('Please enter a valid room number, type, and price.');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(roomForm).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);

      if (editingRoom) {
        const res = await roomService.update(editingRoom.id, fd);
        toast.success(res.message);
      } else {
        const res = await roomService.create(fd);
        toast.success(res.message);
      }
      setRoomModalOpen(false);
      loadRooms(pagination.page);
      loadTypes();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'room') {
        const res = await roomService.remove(deleteTarget.item.id);
        toast.success(res.message);
        loadRooms(pagination.page);
      } else {
        const res = await roomService.deleteType(deleteTarget.item.id);
        toast.success(res.message);
      }
      loadTypes();
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const openAddType = () => {
    setEditingType(null);
    setTypeForm(INITIAL_TYPE_FORM);
    setTypeModalOpen(true);
  };

  const openEditType = (rt) => {
    setEditingType(rt);
    setTypeForm({
      name: rt.name,
      base_price: rt.base_price,
      capacity: rt.capacity,
      bed_type: rt.bed_type || '',
      amenities: (rt.amenities || []).join(', '),
      description: rt.description || '',
    });
    setTypeModalOpen(true);
  };

  const handleSaveType = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...typeForm,
        amenities: typeForm.amenities.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (editingType) {
        const res = await roomService.updateType(editingType.id, payload);
        toast.success(res.message);
      } else {
        const res = await roomService.createType(payload);
        toast.success(res.message);
      }
      setTypeModalOpen(false);
      loadTypes();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'room',
      label: 'Room',
      render: (r) => (
        <div className="flex items-center gap-3">
          <img
            src={r.image_url || '/rooms/standard.jpg'}
            alt={r.room_number}
            className="w-14 h-10 rounded-lg object-cover border border-neutral-200 bg-neutral-100 shrink-0"
            onError={(e) => {
              e.currentTarget.src = '/logo.png';
            }}
          />
          <div>
            <p className="font-bold text-obsidian-950">Room #{r.room_number}</p>
            <p className="text-xs text-neutral-500">{r.room_type_name}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'floor',
      label: 'Floor',
      render: (r) => <span className="font-medium text-neutral-700">Floor {r.floor}</span>,
    },
    {
      key: 'capacity',
      label: 'Capacity',
      render: (r) => (
        <span className="inline-flex items-center gap-1 text-neutral-700">
          <Users className="w-3.5 h-3.5 text-neutral-400" /> {r.capacity} Guests
        </span>
      ),
    },
    {
      key: 'price_per_night',
      label: 'Nightly Rate',
      render: (r) => (
        <span className="font-bold text-obsidian-950">{formatCurrency(r.price_per_night, sym)}</span>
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
            onClick={() => openRoomDetails(r)}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-obsidian-950 transition"
            title="View details"
          >
            <Eye className="w-4 h-4" />
          </button>
          {can('rooms', 'update') && (
            <button
              onClick={() => openEditRoom(r)}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-gold-50 hover:text-gold-700 transition"
              title="Edit room"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          {can('rooms', 'delete') && (
            <button
              onClick={() => setDeleteTarget({ kind: 'room', item: r })}
              className="p-1.5 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600 transition"
              title="Delete room"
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
      {/* Header Tabs & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-neutral-200 p-1 shadow-sm self-start">
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === 'rooms' ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600 hover:text-obsidian-950'
            }`}
          >
            <BedDouble className="w-4 h-4" /> Rooms Inventory
          </button>
          <button
            type="button"
            onClick={() => setTab('types')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === 'types' ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600 hover:text-obsidian-950'
            }`}
          >
            <Layers className="w-4 h-4" /> Room Types ({roomTypes.length})
          </button>
        </div>

        {tab === 'rooms' && can('rooms', 'create') && (
          <Button icon={Plus} onClick={openAddRoom}>
            Add New Room
          </Button>
        )}
        {tab === 'types' && can('rooms', 'create') && (
          <Button icon={Plus} onClick={openAddType}>
            Add Room Type
          </Button>
        )}
      </div>

      {tab === 'rooms' ? (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-neutral-100 flex flex-col md:flex-row gap-3">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search room number, type, description..."
              className="flex-1"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field md:w-44"
            >
              <option value="all">All Statuses</option>
              {ROOM_STATUSES.map((s) => (
                <option key={s} value={s} className="capitalize">
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-field md:w-52"
            >
              <option value="all">All Room Types</option>
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name}
                </option>
              ))}
            </select>
          </div>

          <Table columns={columns} data={rooms} loading={loading} emptyText="No rooms match your filter." />
          <Pagination pagination={pagination} onPageChange={(p) => loadRooms(p)} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {roomTypes.map((rt) => (
            <div key={rt.id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h3 className="text-base font-bold text-obsidian-950">{rt.name}</h3>
                    <p className="text-xs text-neutral-500">
                      {rt.bed_type} · Up to {rt.capacity} guests
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-gold-50 border border-gold-200 text-gold-800 text-xs font-bold">
                    {formatCurrency(rt.base_price, sym)}/nt
                  </span>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed mb-3">{rt.description || 'No description provided.'}</p>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {(rt.amenities || []).map((a) => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 text-[11px] font-medium"
                    >
                      <Sparkles className="w-2.5 h-2.5 text-gold-600" /> {a}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                <span className="text-xs font-semibold text-neutral-500">{rt.room_count || 0} rooms assigned</span>
                <div className="flex items-center gap-1">
                  {can('rooms', 'update') && (
                    <button
                      onClick={() => openEditType(rt)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:bg-gold-50 hover:text-gold-700"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}
                  {can('rooms', 'delete') && (
                    <button
                      onClick={() => setDeleteTarget({ kind: 'type', item: rt })}
                      className="p-1.5 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Room Modal */}
      <Modal
        isOpen={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoom ? `Edit Room #${editingRoom.room_number}` : 'Add New Room'}
        subtitle="Configure room pricing, capacity, status, and display photo"
        footer={
          <>
            <Button variant="outline" onClick={() => setRoomModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="room-form" loading={saving}>
              {editingRoom ? 'Save Changes' : 'Create Room'}
            </Button>
          </>
        }
      >
        <form id="room-form" onSubmit={handleSaveRoom} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Room Number"
              required
              value={roomForm.room_number}
              onChange={(e) => setRoomForm({ ...roomForm, room_number: e.target.value })}
              placeholder="e.g. 501"
            />
            <div>
              <label className="label">
                Room Type <span className="text-red-500">*</span>
              </label>
              <select
                value={roomForm.room_type_id}
                onChange={(e) => {
                  const chosen = roomTypes.find((rt) => String(rt.id) === e.target.value);
                  setRoomForm({
                    ...roomForm,
                    room_type_id: e.target.value,
                    price_per_night: editingRoom ? roomForm.price_per_night : chosen?.base_price || roomForm.price_per_night,
                    capacity: editingRoom ? roomForm.capacity : chosen?.capacity || roomForm.capacity,
                  });
                }}
                className="input-field"
                required
              >
                <option value="">Select room type</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name} ({formatCurrency(rt.base_price, sym)})
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Floor"
              type="number"
              min="0"
              value={roomForm.floor}
              onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
            />
            <Input
              label={`Price Per Night (${sym})`}
              type="number"
              step="0.01"
              min="1"
              required
              value={roomForm.price_per_night}
              onChange={(e) => setRoomForm({ ...roomForm, price_per_night: e.target.value })}
            />
            <Input
              label="Guest Capacity"
              type="number"
              min="1"
              value={roomForm.capacity}
              onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })}
            />
            <div>
              <label className="label">Room Status</label>
              <select
                value={roomForm.status}
                onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}
                className="input-field"
              >
                {ROOM_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label">Description</label>
            <textarea
              rows={3}
              className="input-field"
              value={roomForm.description}
              onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
              placeholder="Highlights, view, décor, special features..."
            />
          </div>

          <div>
            <label className="label">Room Image (JPG, PNG, WEBP — max 5 MB)</label>
            <div className="flex items-center gap-4">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-28 h-20 rounded-xl object-cover border border-neutral-200"
                />
              ) : (
                <div className="w-28 h-20 rounded-xl border-2 border-dashed border-neutral-300 flex items-center justify-center text-neutral-400">
                  <BedDouble className="w-6 h-6" />
                </div>
              )}
              <label className="btn-outline cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{imageFile ? 'Change Image' : 'Upload Image'}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImageChange} />
              </label>
            </div>
          </div>
        </form>
      </Modal>

      {/* Room Details Modal */}
      <Modal
        isOpen={Boolean(viewRoom)}
        onClose={() => setViewRoom(null)}
        title={viewRoom ? `Room #${viewRoom.room_number} — ${viewRoom.room_type_name}` : ''}
        size="lg"
      >
        {viewRoom && (
          <div className="space-y-5">
            <img
              src={viewRoom.image_url || '/rooms/standard.jpg'}
              alt={viewRoom.room_number}
              className="w-full h-56 object-cover rounded-xl border border-neutral-200"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] text-neutral-500 uppercase font-semibold">Rate</p>
                <p className="text-base font-bold text-obsidian-950 mt-0.5">
                  {formatCurrency(viewRoom.price_per_night, sym)}/nt
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] text-neutral-500 uppercase font-semibold">Floor</p>
                <p className="text-base font-bold text-obsidian-950 mt-0.5">Floor {viewRoom.floor}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] text-neutral-500 uppercase font-semibold">Capacity</p>
                <p className="text-base font-bold text-obsidian-950 mt-0.5">{viewRoom.capacity} Guests</p>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-[11px] text-neutral-500 uppercase font-semibold">Status</p>
                <div className="mt-1">
                  <StatusBadge status={viewRoom.status} />
                </div>
              </div>
            </div>
            <p className="text-sm text-neutral-600 leading-relaxed">{viewRoom.description || 'No additional description.'}</p>

            {viewRoom.amenities?.length > 0 && (
              <div>
                <p className="label">Amenities</p>
                <div className="flex flex-wrap gap-2">
                  {viewRoom.amenities.map((a) => (
                    <span key={a} className="px-2.5 py-1 rounded-lg bg-gold-50 border border-gold-200 text-xs font-medium text-gold-900">
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="label">Recent Reservations</p>
              {viewRoom.recent_reservations?.length ? (
                <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100">
                  {viewRoom.recent_reservations.map((r) => (
                    <div key={r.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div>
                        <span className="font-bold text-obsidian-950">{r.booking_code}</span> · {r.guest_name}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-neutral-500">
                          {formatDate(r.check_in_date)} → {formatDate(r.check_out_date)}
                        </span>
                        <StatusBadge status={r.status} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-400">No reservation history for this room yet.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Room Type Modal */}
      <Modal
        isOpen={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title={editingType ? `Edit ${editingType.name}` : 'Add Room Type'}
        footer={
          <>
            <Button variant="outline" onClick={() => setTypeModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="type-form" loading={saving}>
              Save Room Type
            </Button>
          </>
        }
      >
        <form id="type-form" onSubmit={handleSaveType} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Type Name"
              required
              value={typeForm.name}
              onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
              placeholder="e.g. Royal Suite"
            />
            <Input
              label={`Base Price (${sym})`}
              type="number"
              step="0.01"
              min="1"
              required
              value={typeForm.base_price}
              onChange={(e) => setTypeForm({ ...typeForm, base_price: e.target.value })}
            />
            <Input
              label="Capacity"
              type="number"
              min="1"
              value={typeForm.capacity}
              onChange={(e) => setTypeForm({ ...typeForm, capacity: e.target.value })}
            />
            <Input
              label="Bed Type"
              value={typeForm.bed_type}
              onChange={(e) => setTypeForm({ ...typeForm, bed_type: e.target.value })}
              placeholder="1 King Bed"
            />
          </div>
          <Input
            label="Amenities (comma-separated)"
            value={typeForm.amenities}
            onChange={(e) => setTypeForm({ ...typeForm, amenities: e.target.value })}
            placeholder="Free Wi-Fi, Smart TV, Balcony, Mini Bar"
          />
          <div>
            <label className="label">Description</label>
            <textarea
              rows={2}
              className="input-field"
              value={typeForm.description}
              onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title={deleteTarget?.kind === 'room' ? 'Delete Room' : 'Delete Room Type'}
        message={
          deleteTarget?.kind === 'room'
            ? `Are you sure you want to remove Room #${deleteTarget.item.room_number}? Historical reservations will remain archived.`
            : `Delete room type "${deleteTarget?.item?.name}"? Room types with assigned rooms cannot be removed.`
        }
        confirmText="Delete"
      />
    </div>
  );
}
