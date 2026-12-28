import React, { useEffect, useState, useCallback } from 'react';
import {
  Building2,
  Users,
  Shield,
  Lock,
  Plus,
  Trash2,
  Edit3,
  Upload,
  History,
  Sparkles,
  Save,
} from 'lucide-react';
import { settingsService } from '../services/settingsService';
import { authService } from '../services/authService';
import { opsService } from '../services/opsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Download } from 'lucide-react';
import { formatCurrency, formatDateTime, getApiError } from '../utils/formatters';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ConfirmModal from '../components/common/ConfirmModal';
import Pagination from '../components/common/Pagination';

const PERM_MODULES = ['dashboard', 'rooms', 'reservations', 'guests', 'payments', 'reports', 'settings', 'users'];
const PERM_ACTIONS = ['read', 'create', 'update', 'delete', 'export'];

export default function Settings() {
  const { user, setUser, loadBranding, can } = useAuth();
  const toast = useToast();

  const canManageHotel = can('settings', 'read');
  const canManageUsers = can('users', 'read');
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState(canManageHotel ? 'hotel' : 'security');

  // Hotel info
  const [hotelForm, setHotelForm] = useState({
    hotel_name: '',
    tagline: '',
    email: '',
    phone: '',
    website: '',
    address: '',
    city: '',
    country: '',
    currency_code: 'USD',
    currency_symbol: '$',
    tax_rate: 10,
    service_charge_rate: 5,
    check_in_time: '14:00',
    check_out_time: '12:00',
    receipt_footer: '',
    logo_url: '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [saving, setSaving] = useState(false);

  // Services catalog
  const [services, setServices] = useState([]);
  const [newService, setNewService] = useState({ name: '', category: 'dining', price: '', description: '' });

  // Users & Roles
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({ full_name: '', email: '', phone: '', password: '', role_id: '', is_active: true });
  const [deleteUserTarget, setDeleteUserTarget] = useState(null);

  // Security (Profile & Password)
  const [profileForm, setProfileForm] = useState({ full_name: user?.full_name || '', phone: user?.phone || '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  // Audit logs & login attempts
  const [logs, setLogs] = useState([]);
  const [loginAttempts, setLoginAttempts] = useState([]);
  const [logPagination, setLogPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const loadHotel = useCallback(async () => {
    if (!canManageHotel) return;
    try {
      const res = await settingsService.get();
      if (res.data) {
        setHotelForm(res.data);
        setLogoPreview(res.data.logo_url || '');
      }
    } catch (err) {
      toast.error(getApiError(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageHotel]);

  const loadUsersAndRoles = useCallback(async () => {
    if (!canManageUsers) return;
    try {
      const [uRes, rRes] = await Promise.all([settingsService.listUsers(), settingsService.listRoles()]);
      setUsers(uRes.data || []);
      setRoles(rRes.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageUsers]);

  const loadServices = useCallback(async () => {
    try {
      const res = await settingsService.listServices();
      setServices(res.data || []);
    } catch {
      // ignore
    }
  }, []);

  const loadAuditLogs = useCallback(async (page = 1) => {
    if (!['admin', 'manager'].includes(user?.role)) return;
    try {
      const res = await settingsService.listAuditLogs({ page, limit: 10 });
      setLogs(res.data || []);
      setLogPagination(res.pagination);
    } catch {
      // ignore
    }
  }, [user?.role]);

  useEffect(() => {
    loadHotel();
    loadUsersAndRoles();
    loadServices();
  }, [loadHotel, loadUsersAndRoles, loadServices]);

  useEffect(() => {
    if (tab === 'audit') {
      loadAuditLogs(1);
      if (['admin', 'manager'].includes(user?.role)) {
        opsService.loginAttempts().then((r) => setLoginAttempts(r.data || [])).catch(() => {});
      }
    }
  }, [tab, loadAuditLogs, user?.role]);

  const handleSaveHotel = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(hotelForm).forEach(([k, v]) => {
        if (k !== 'logo_url' && k !== 'updated_at' && v !== null && v !== undefined) {
          fd.append(k, v);
        }
      });
      if (logoFile) fd.append('logo', logoFile);
      const res = await settingsService.update(fd);
      toast.success(res.message);
      setHotelForm(res.data);
      setLogoPreview(res.data.logo_url || '');
      setLogoFile(null);
      loadBranding();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddService = async (e) => {
    e.preventDefault();
    if (!newService.name || newService.price === '') return;
    try {
      await settingsService.createService(newService);
      toast.success('Service added to catalog.');
      setNewService({ name: '', category: 'dining', price: '', description: '' });
      loadServices();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleDeleteService = async (id) => {
    try {
      await settingsService.deleteService(id);
      toast.success('Service removed.');
      loadServices();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const openAddUser = () => {
    setEditingUser(null);
    setUserForm({ full_name: '', email: '', phone: '', password: '', role_id: roles[0]?.id || '', is_active: true });
    setUserModalOpen(true);
  };

  const openEditUser = (u) => {
    setEditingUser(u);
    setUserForm({
      full_name: u.full_name,
      email: u.email,
      phone: u.phone || '',
      password: '',
      role_id: u.role_id,
      is_active: u.is_active,
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingUser) {
        await settingsService.updateUser(editingUser.id, userForm);
        toast.success('User updated successfully.');
      } else {
        await settingsService.createUser(userForm);
        toast.success('User created successfully.');
      }
      setUserModalOpen(false);
      loadUsersAndRoles();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    try {
      await settingsService.deleteUser(deleteUserTarget.id);
      toast.success('User removed.');
      setDeleteUserTarget(null);
      loadUsersAndRoles();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleRolePermission = (roleId, mod, action) => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id !== roleId) return r;
        const perms = { ...(r.permissions || {}) };
        if (mod === 'dashboard') {
          perms.dashboard = !perms.dashboard;
        } else {
          const cur = Array.isArray(perms[mod]) ? perms[mod] : [];
          perms[mod] = cur.includes(action) ? cur.filter((a) => a !== action) : [...cur, action];
        }
        return { ...r, permissions: perms };
      })
    );
  };

  const saveRole = async (role) => {
    try {
      const res = await settingsService.updateRole(role.id, {
        display_name: role.display_name,
        description: role.description,
        permissions: role.permissions,
      });
      toast.success(res.message);
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authService.updateProfile(profileForm);
      setUser(res.user);
      toast.success(res.message);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success(res.message);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    ...(canManageHotel ? [{ id: 'hotel', label: 'Hotel & Billing', icon: Building2 }] : []),
    ...(canManageHotel ? [{ id: 'services', label: 'Extra Services', icon: Sparkles }] : []),
    ...(canManageUsers ? [{ id: 'users', label: 'Staff Users', icon: Users }] : []),
    ...(isAdmin ? [{ id: 'roles', label: 'Role Permissions', icon: Shield }] : []),
    { id: 'security', label: 'Profile & Password', icon: Lock },
    ...(['admin', 'manager'].includes(user?.role) ? [{ id: 'audit', label: 'Audit Logs', icon: History }] : []),
  ];

  return (
    <div className="space-y-5">
      <div className="card p-2 flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-obsidian-950 text-gold-400'
                  : 'text-neutral-600 hover:bg-gold-50 hover:text-obsidian-950'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Hotel Info & Tax Config */}
      {tab === 'hotel' && (
        <form onSubmit={handleSaveHotel} className="card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-neutral-100">
            <img
              src={logoPreview || '/logo.png'}
              alt="Hotel Logo"
              className="w-16 h-16 rounded-2xl object-cover border border-neutral-200 bg-obsidian-950"
            />
            <div>
              <h3 className="text-base font-bold text-obsidian-950">Hotel Logo & Branding</h3>
              <p className="text-xs text-neutral-500 mb-2">Displayed in sidebar, login page, and printable receipts.</p>
              {can('settings', 'update') && (
                <label className="btn-outline !py-1.5 !px-3 text-xs cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Change Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setLogoFile(f);
                        setLogoPreview(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input label="Hotel Name" value={hotelForm.hotel_name || ''} onChange={(e) => setHotelForm({ ...hotelForm, hotel_name: e.target.value })} />
            <Input label="Tagline" value={hotelForm.tagline || ''} onChange={(e) => setHotelForm({ ...hotelForm, tagline: e.target.value })} />
            <Input label="Email" type="email" value={hotelForm.email || ''} onChange={(e) => setHotelForm({ ...hotelForm, email: e.target.value })} />
            <Input label="Phone" value={hotelForm.phone || ''} onChange={(e) => setHotelForm({ ...hotelForm, phone: e.target.value })} />
            <Input label="Website" value={hotelForm.website || ''} onChange={(e) => setHotelForm({ ...hotelForm, website: e.target.value })} />
            <Input label="Address" value={hotelForm.address || ''} onChange={(e) => setHotelForm({ ...hotelForm, address: e.target.value })} />
            <Input label="City" value={hotelForm.city || ''} onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })} />
            <Input label="Country" value={hotelForm.country || ''} onChange={(e) => setHotelForm({ ...hotelForm, country: e.target.value })} />
            <Input label="Currency Code" value={hotelForm.currency_code || 'ETB'} onChange={(e) => setHotelForm({ ...hotelForm, currency_code: e.target.value })} />
            <Input label="Currency Symbol" value={hotelForm.currency_symbol || 'ETB '} onChange={(e) => setHotelForm({ ...hotelForm, currency_symbol: e.target.value })} />
            <Input label="TIN Number" value={hotelForm.tin_number || ''} onChange={(e) => setHotelForm({ ...hotelForm, tin_number: e.target.value })} placeholder="Ethiopian TIN" />
            <Input label="Exchange Rate (ETB per 1 USD)" type="number" step="0.01" value={hotelForm.exchange_rate_to_usd ?? 125} onChange={(e) => setHotelForm({ ...hotelForm, exchange_rate_to_usd: e.target.value })} />
            <Input label="Timezone" value={hotelForm.timezone || 'Africa/Addis_Ababa'} onChange={(e) => setHotelForm({ ...hotelForm, timezone: e.target.value })} />
            <div>
              <label className="label">Default Language</label>
              <select className="input-field" value={hotelForm.default_language || 'en'} onChange={(e) => setHotelForm({ ...hotelForm, default_language: e.target.value })}>
                <option value="en">English</option>
                <option value="am">አማርኛ (Amharic)</option>
              </select>
            </div>
            <Input label="Tax Rate (%)" type="number" step="0.01" value={hotelForm.tax_rate ?? 0} onChange={(e) => setHotelForm({ ...hotelForm, tax_rate: e.target.value })} />
            <Input label="Service Charge (%)" type="number" step="0.01" value={hotelForm.service_charge_rate ?? 0} onChange={(e) => setHotelForm({ ...hotelForm, service_charge_rate: e.target.value })} />
            <Input label="Check-in Time" type="time" value={hotelForm.check_in_time || '14:00'} onChange={(e) => setHotelForm({ ...hotelForm, check_in_time: e.target.value })} />
            <Input label="Check-out Time" type="time" value={hotelForm.check_out_time || '12:00'} onChange={(e) => setHotelForm({ ...hotelForm, check_out_time: e.target.value })} />
          </div>

          <Input
            label="Receipt Footer Message"
            value={hotelForm.receipt_footer || ''}
            onChange={(e) => setHotelForm({ ...hotelForm, receipt_footer: e.target.value })}
          />

          {can('settings', 'update') && (
            <div className="flex justify-end pt-2">
              <Button type="submit" icon={Save} loading={saving}>Save Configuration</Button>
            </div>
          )}
        </form>
      )}

      {/* Extra Services Catalog */}
      {tab === 'services' && (
        <div className="space-y-4">
          {can('settings', 'update') && (
            <form onSubmit={handleAddService} className="card p-5 grid sm:grid-cols-4 gap-3 items-end">
              <Input label="Service Name" required value={newService.name} onChange={(e) => setNewService({ ...newService, name: e.target.value })} placeholder="Spa, Laundry..." />
              <div>
                <label className="label">Category</label>
                <select className="input-field" value={newService.category} onChange={(e) => setNewService({ ...newService, category: e.target.value })}>
                  <option value="dining">Dining</option>
                  <option value="wellness">Wellness</option>
                  <option value="transport">Transport</option>
                  <option value="housekeeping">Housekeeping</option>
                  <option value="events">Events</option>
                  <option value="general">General</option>
                </select>
              </div>
              <Input label="Price" type="number" step="0.01" required value={newService.price} onChange={(e) => setNewService({ ...newService, price: e.target.value })} />
              <Button type="submit" icon={Plus}>Add Service</Button>
            </form>
          )}

          <div className="card overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {services.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-semibold text-obsidian-950">{s.name}</td>
                    <td className="px-4 py-3 capitalize text-neutral-600">{s.category}</td>
                    <td className="px-4 py-3 font-bold">{formatCurrency(s.price, hotelForm.currency_symbol || '$')}</td>
                    <td className="px-4 py-3 text-right">
                      {can('settings', 'update') && (
                        <button onClick={() => handleDeleteService(s.id)} className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Staff Users */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            {can('users', 'create') && (
              <Button icon={Plus} onClick={openAddUser}>Add Staff User</Button>
            )}
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-[11px] uppercase text-neutral-500">
                <tr>
                  <th className="px-4 py-3">Staff Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-obsidian-950">{u.full_name}</p>
                      <p className="text-xs text-neutral-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gold-50 text-gold-800 border border-gold-200">
                        {u.role_display_name}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                        {u.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-neutral-500">{formatDateTime(u.last_login)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {can('users', 'update') && (
                        <button onClick={() => openEditUser(u)} className="p-1.5 rounded-lg text-neutral-500 hover:bg-gold-50 hover:text-gold-700">
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {can('users', 'delete') && u.id !== user.id && (
                        <button onClick={() => setDeleteUserTarget(u)} className="p-1.5 rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Role Permissions */}
      {tab === 'roles' && isAdmin && (
        <div className="space-y-4">
          {roles.map((role) => (
            <div key={role.id} className="card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-obsidian-950">{role.display_name}</h3>
                  <p className="text-xs text-neutral-500">{role.description} · {role.user_count || 0} user(s)</p>
                </div>
                <Button size="sm" icon={Save} onClick={() => saveRole(role)}>Save Permissions</Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                {PERM_MODULES.map((mod) => (
                  <div key={mod} className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                    <p className="text-xs font-bold uppercase text-obsidian-900 mb-2">{mod}</p>
                    {mod === 'dashboard' ? (
                      <label className="inline-flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={Boolean(role.permissions?.dashboard)}
                          onChange={() => toggleRolePermission(role.id, 'dashboard', 'read')}
                          className="rounded text-gold-600"
                        />
                        Allow View
                      </label>
                    ) : (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {PERM_ACTIONS.filter((a) => (mod === 'reports' ? ['read', 'export'].includes(a) : a !== 'export')).map((act) => (
                          <label key={act} className="inline-flex items-center gap-1.5 text-xs capitalize">
                            <input
                              type="checkbox"
                              checked={Array.isArray(role.permissions?.[mod]) && role.permissions[mod].includes(act)}
                              onChange={() => toggleRolePermission(role.id, mod, act)}
                              className="rounded text-gold-600"
                            />
                            {act}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Profile & Password */}
      {tab === 'security' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <form onSubmit={handleProfileSave} className="card p-6 space-y-4">
            <h3 className="text-base font-bold text-obsidian-950">My Profile</h3>
            <Input label="Full Name" required value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} />
            <Input label="Email Address" value={user?.email || ''} disabled />
            <Input label="Phone Number" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
            <Button type="submit" loading={saving}>Update Profile</Button>
          </form>

          <form onSubmit={handlePasswordChange} className="card p-6 space-y-4">
            <h3 className="text-base font-bold text-obsidian-950">Change Password</h3>
            <Input label="Current Password" type="password" required value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} />
            <Input label="New Password" type="password" required value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} />
            <Input label="Confirm New Password" type="password" required value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} />
            <Button type="submit" variant="dark" loading={saving}>Update Password</Button>
          </form>
        </div>
      )}

      {/* Audit Logs, Login Attempts & Database Backup */}
      {tab === 'audit' && (
        <div className="space-y-5">
          {isAdmin && (
            <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-obsidian-950">Database Backup Snapshot</h4>
                <p className="text-xs text-neutral-500">Download a complete JSON backup of all hotel tables (admin only).</p>
              </div>
              <Button icon={Download} onClick={() => opsService.downloadBackup().then(() => toast.success('Backup downloaded.')).catch((e) => toast.error(getApiError(e)))}>
                Download Backup
              </Button>
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-100 font-bold text-sm">System Audit Trail</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 border-b border-neutral-200 uppercase text-neutral-500">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-neutral-500">{formatDateTime(l.created_at)}</td>
                      <td className="px-4 py-3 font-medium text-obsidian-950">{l.user_name || 'System'}</td>
                      <td className="px-4 py-3"><span className="px-2 py-0.5 rounded bg-gold-50 text-gold-800 border border-gold-200 font-semibold">{l.action}</span></td>
                      <td className="px-4 py-3 text-neutral-600">{l.entity_type} #{l.entity_id || '—'}</td>
                      <td className="px-4 py-3 text-neutral-400">{l.ip_address || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={logPagination} onPageChange={(p) => loadAuditLogs(p)} />
          </div>

          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-neutral-100 font-bold text-sm">Login Attempt Monitor</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 border-b border-neutral-200 uppercase text-neutral-500">
                  <tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">IP</th></tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {loginAttempts.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-neutral-400">No login attempts recorded yet.</td></tr> : loginAttempts.map((a) => (
                    <tr key={a.id}><td className="px-4 py-2.5 text-neutral-500 whitespace-nowrap">{formatDateTime(a.attempted_at)}</td><td className="px-4 py-2.5 font-medium">{a.email}</td><td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${a.success ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{a.success ? 'SUCCESS' : 'FAILED'}</span></td><td className="px-4 py-2.5 text-neutral-600">{a.reason}</td><td className="px-4 py-2.5 text-neutral-400">{a.ip_address || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Staff User Modal */}
      <Modal
        isOpen={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? `Edit ${editingUser.full_name}` : 'Create Staff Account'}
        footer={
          <>
            <Button variant="outline" onClick={() => setUserModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="user-form" loading={saving}>Save User</Button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSaveUser} className="space-y-4">
          <Input label="Full Name" required value={userForm.full_name} onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })} />
          <Input label="Email" type="email" required value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          <Input label="Phone" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />
          <Input
            label={editingUser ? 'New Password (leave blank to keep)' : 'Password'}
            type="password"
            required={!editingUser}
            value={userForm.password}
            onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
          />
          <div>
            <label className="label">Role</label>
            <select className="input-field" value={userForm.role_id} onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })} required>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.display_name}</option>
              ))}
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={userForm.is_active} onChange={(e) => setUserForm({ ...userForm, is_active: e.target.checked })} className="rounded text-gold-600" />
            Account Active
          </label>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteUserTarget)}
        onClose={() => setDeleteUserTarget(null)}
        onConfirm={handleDeleteUser}
        title="Delete Staff Account"
        message={`Remove "${deleteUserTarget?.full_name}" from the system?`}
        confirmText="Delete User"
      />
    </div>
  );
}
