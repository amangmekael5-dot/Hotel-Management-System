import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, LogIn, LogOut } from 'lucide-react';
import { opsService } from '../services/opsService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, getApiError } from '../utils/formatters';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';

const STATUS_COLOR = {
  confirmed: 'bg-gold-500 text-obsidian-950',
  checked_in: 'bg-emerald-600 text-white',
  pending: 'bg-amber-400 text-obsidian-950',
  checked_out: 'bg-neutral-500 text-white',
};

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function BookingCalendar() {
  const { branding } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const sym = branding?.currency_symbol || 'ETB ';

  const [view, setView] = useState('week'); // day | week | month
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState({ rooms: [], bookings: [], upcoming_check_ins: [], upcoming_check_outs: [] });
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState(null);

  const dayCount = view === 'day' ? 1 : view === 'week' ? 7 : 14;
  const days = Array.from({ length: dayCount }, (_, i) => addDays(anchor, i));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await opsService.calendar({ start: days[0], end: days[days.length - 1] });
      setData(res);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor, view]);

  useEffect(() => {
    load();
  }, [load]);

  const getBookingForCell = (roomId, day) =>
    (data.bookings || []).find(
      (b) => Number(b.room_id) === Number(roomId) && b.check_in_date <= day && b.check_out_date > day
    );

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setAnchor(addDays(anchor, -dayCount))} className="btn-outline !p-2"><ChevronLeft className="w-4 h-4" /></button>
          <Button variant="dark" size="sm" onClick={() => setAnchor(new Date().toISOString().slice(0, 10))}>Today</Button>
          <button onClick={() => setAnchor(addDays(anchor, dayCount))} className="btn-outline !p-2"><ChevronRight className="w-4 h-4" /></button>
          <span className="text-xs sm:text-sm font-bold text-obsidian-950 ml-2">
            {formatDate(days[0])} {dayCount > 1 ? `— ${formatDate(days[days.length - 1])}` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-neutral-100 p-1">
            {['day', 'week', 'month'].map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                  view === v ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <Button size="sm" icon={Plus} onClick={() => navigate('/reservations?new=1')}>New Booking</Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-gold-500" /> Confirmed</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-600" /> Checked In</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-400" /> Pending</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-neutral-500" /> Checked Out</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-100 border border-red-300" /> Maintenance</span>
      </div>

      {/* Room Timeline Grid */}
      {loading ? (
        <LoadingSpinner text="Loading booking calendar..." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-obsidian-950 text-white text-[11px]">
                <th className="px-3 py-2.5 text-left sticky left-0 bg-obsidian-950 z-10 w-36 border-r border-white/10">Room</th>
                {days.map((d) => {
                  const dt = new Date(`${d}T00:00:00Z`);
                  const isToday = d === new Date().toISOString().slice(0, 10);
                  return (
                    <th key={d} className={`px-2 py-2 text-center border-r border-white/10 ${isToday ? 'bg-gold-500 text-obsidian-950' : ''}`}>
                      <div className="font-semibold">{dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}</div>
                      <div className="text-[10px] opacity-80">{dt.getUTCDate()}/{dt.getUTCMonth() + 1}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-xs">
              {(data.rooms || []).map((rm) => (
                <tr key={rm.id} className="hover:bg-neutral-50/50">
                  <td className="px-3 py-2.5 sticky left-0 bg-white z-10 border-r border-neutral-200">
                    <p className="font-bold text-obsidian-950">#{rm.room_number}</p>
                    <p className="text-[10px] text-neutral-500 truncate max-w-[120px]">{rm.room_type_name}</p>
                  </td>
                  {days.map((d) => {
                    const booking = getBookingForCell(rm.id, d);
                    const isMaint = rm.status === 'maintenance' && !booking;
                    return (
                      <td key={d} className={`p-1 border-r border-neutral-100 h-12 align-middle ${isMaint ? 'bg-red-50' : ''}`}>
                        {booking ? (
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(booking)}
                            className={`w-full h-9 rounded-lg px-2 text-left text-[10px] font-bold truncate transition hover:opacity-90 ${STATUS_COLOR[booking.status] || 'bg-neutral-200'}`}
                            title={`${booking.booking_code} — ${booking.guest_name}`}
                          >
                            {booking.guest_name}
                          </button>
                        ) : isMaint ? (
                          <div className="text-[9px] text-red-600 font-semibold text-center">Blocked</div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => navigate('/reservations?new=1')}
                            className="w-full h-9 rounded-lg hover:bg-gold-50 text-transparent hover:text-gold-700 text-[10px] font-semibold transition"
                          >
                            + Book
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Upcoming Check-ins / Check-outs */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-4">
          <h3 className="text-sm font-bold text-obsidian-950 flex items-center gap-2 mb-3">
            <LogIn className="w-4 h-4 text-emerald-600" /> Upcoming Check-ins (7 days)
          </h3>
          {(data.upcoming_check_ins || []).length === 0 ? (
            <p className="text-xs text-neutral-400">No upcoming arrivals scheduled.</p>
          ) : (
            <div className="divide-y divide-neutral-100 text-xs">
              {data.upcoming_check_ins.map((c) => (
                <div key={c.id} className="py-2 flex justify-between items-center">
                  <span><span className="font-bold">#{c.room_number}</span> · {c.guest_name}</span>
                  <span className="text-neutral-500">{formatDate(c.check_in_date)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card p-4">
          <h3 className="text-sm font-bold text-obsidian-950 flex items-center gap-2 mb-3">
            <LogOut className="w-4 h-4 text-amber-600" /> Upcoming Check-outs (7 days)
          </h3>
          {(data.upcoming_check_outs || []).length === 0 ? (
            <p className="text-xs text-neutral-400">No upcoming departures scheduled.</p>
          ) : (
            <div className="divide-y divide-neutral-100 text-xs">
              {data.upcoming_check_outs.map((c) => (
                <div key={c.id} className="py-2 flex justify-between items-center">
                  <span><span className="font-bold">#{c.room_number}</span> · {c.guest_name}</span>
                  <span className="text-neutral-500">{formatDate(c.check_out_date)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
        title={selectedBooking ? `Reservation ${selectedBooking.booking_code}` : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedBooking(null)}>Close</Button>
            <Button onClick={() => navigate(`/reservations?search=${encodeURIComponent(selectedBooking.booking_code)}`)}>
              Manage Reservation
            </Button>
          </>
        }
      >
        {selectedBooking && (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-neutral-500">Guest</span><span className="font-bold">{selectedBooking.guest_name}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Phone</span><span>{selectedBooking.guest_phone}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Dates</span><span>{formatDate(selectedBooking.check_in_date)} → {formatDate(selectedBooking.check_out_date)} ({selectedBooking.nights} nt)</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Total</span><span className="font-bold">{formatCurrency(selectedBooking.total_amount, sym)}</span></div>
            <div className="flex justify-between"><span className="text-neutral-500">Paid</span><span className="font-semibold text-emerald-600">{formatCurrency(selectedBooking.amount_paid, sym)}</span></div>
            <div className="flex justify-between items-center"><span className="text-neutral-500">Status</span><StatusBadge status={selectedBooking.status} /></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
