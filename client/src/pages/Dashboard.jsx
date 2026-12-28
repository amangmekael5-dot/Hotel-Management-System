import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  CalendarCheck2,
  Users,
  DollarSign,
  CheckCircle2,
  Clock,
  Wrench,
  Plus,
  UserPlus,
  CreditCard,
  BarChart3,
  RefreshCw,
} from 'lucide-react';
import { reportService } from '../services/reportService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import BookingChart from '../components/dashboard/BookingChart';
import RoomStatusChart from '../components/dashboard/RoomStatusChart';
import RecentBookings from '../components/dashboard/RecentBookings';
import LoadingSpinner from '../components/common/LoadingSpinner';
import Button from '../components/common/Button';

export default function Dashboard() {
  const { branding, can } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const sym = branding?.currency_symbol || '$';

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await reportService.getDashboard();
      setData(res);
    } catch (err) {
      toast.error(getApiError(err, 'Failed to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !data) {
    return <LoadingSpinner text="Loading real-time hotel statistics..." />;
  }

  const stats = data?.stats || {};

  return (
    <div className="space-y-6">
      {/* Quick Actions Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-obsidian-950 via-obsidian-900 to-[#1D1B15] p-5 sm:p-6 text-white border border-gold-500/20 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-400">
            Quick Operations
          </p>
          <h2 className="text-xl sm:text-2xl font-display font-bold mt-1">
            {branding?.hotel_name || 'Aurelia Grand Hotel'}
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            {stats.active_stays || 0} active stays · {stats.available_rooms || 0} rooms ready for check-in ·{' '}
            {formatCurrency(stats.month_revenue, sym)} collected this month
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {can('reservations', 'create') && (
            <Link to="/reservations?new=1" className="btn-gold !py-2 !px-3.5 text-xs">
              <Plus className="w-4 h-4" /> New Reservation
            </Link>
          )}
          {can('guests', 'create') && (
            <Link
              to="/guests?new=1"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              <UserPlus className="w-4 h-4 text-gold-400" /> Register Guest
            </Link>
          )}
          {can('payments', 'create') && (
            <Link
              to="/payments?new=1"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              <CreditCard className="w-4 h-4 text-gold-400" /> Record Payment
            </Link>
          )}
          {can('reports', 'read') && (
            <Link
              to="/reports"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              <BarChart3 className="w-4 h-4 text-gold-400" /> Reports
            </Link>
          )}
          <Button
            variant="ghost"
            onClick={fetchDashboard}
            loading={loading}
            className="!text-neutral-300 hover:!bg-white/10 hover:!text-white !px-2.5 !py-2"
            title="Refresh statistics"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(stats.total_revenue, sym)}
          subtitle={`Today: ${formatCurrency(stats.today_revenue, sym)}`}
          icon={DollarSign}
          accent="dark"
        />
        <StatCard
          title="Total Rooms"
          value={stats.total_rooms ?? 0}
          trend={`${stats.occupancy_rate ?? 0}% occ`}
          subtitle={`${stats.occupied_rooms ?? 0} currently occupied`}
          icon={BedDouble}
          accent="gold"
        />
        <StatCard
          title="Total Bookings"
          value={stats.total_bookings ?? 0}
          subtitle={`${stats.pending_bookings ?? 0} pending · ${stats.confirmed_bookings ?? 0} confirmed`}
          icon={CalendarCheck2}
          accent="amber"
        />
        <StatCard
          title="Total Guests"
          value={stats.total_guests ?? 0}
          subtitle={`${stats.vip_guests ?? 0} VIP members`}
          icon={Users}
          accent="slate"
        />
      </div>

      {/* Secondary Room Availability Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Available Rooms"
          value={stats.available_rooms ?? 0}
          subtitle="Clean & ready for guests"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Booked / Reserved"
          value={(stats.booked_rooms ?? 0) + (stats.occupied_rooms ?? 0)}
          subtitle={`${stats.booked_rooms ?? 0} upcoming · ${stats.occupied_rooms ?? 0} in-house`}
          icon={Clock}
          accent="gold"
        />
        <StatCard
          title="Maintenance"
          value={stats.maintenance_rooms ?? 0}
          subtitle={`${stats.cleaning_rooms ?? 0} rooms in housekeeping`}
          icon={Wrench}
          accent="red"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <BookingChart data={data?.monthly_trend || []} currencySymbol={sym} />
        </div>
        <div>
          <RoomStatusChart
            data={data?.room_status_distribution || []}
            totalRooms={stats.total_rooms || 0}
            occupancyRate={stats.occupancy_rate || 0}
          />
        </div>
      </div>

      {/* Recent Bookings Table */}
      <RecentBookings bookings={data?.recent_bookings || []} currencySymbol={sym} />
    </div>
  );
}
