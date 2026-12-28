import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Crown } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function RecentBookings({ bookings = [], currencySymbol = '$' }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-neutral-100">
        <div>
          <h3 className="text-base font-bold text-obsidian-950">Recent Reservations</h3>
          <p className="text-xs text-neutral-500 mt-0.5">Latest bookings recorded in the system</p>
        </div>
        <Link
          to="/reservations"
          className="inline-flex items-center gap-1 text-xs font-semibold text-gold-700 hover:text-gold-800 whitespace-nowrap"
        >
          View all <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Mobile Stacked Card List */}
      <div className="md:hidden divide-y divide-neutral-100">
        {bookings.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-neutral-400">No reservations recorded yet.</p>
        ) : (
          bookings.map((b) => (
            <div key={b.id} className="p-4 space-y-2 hover:bg-gold-50/40 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-obsidian-950 truncate">{b.booking_code}</p>
                  <p className="text-xs text-neutral-700 inline-flex items-center gap-1 mt-0.5">
                    {b.guest_name}
                    {b.is_vip && <Crown className="w-3 h-3 text-gold-500 fill-gold-400" />}
                  </p>
                </div>
                <StatusBadge status={b.status} />
              </div>
              <div className="flex items-center justify-between text-xs text-neutral-500 pt-1">
                <span>
                  <span className="font-semibold text-obsidian-900">#{b.room_number}</span> · {b.room_type_name}
                </span>
                <span className="font-bold text-obsidian-950 text-sm">
                  {formatCurrency(b.total_amount, currencySymbol)}
                </span>
              </div>
              <p className="text-[11px] text-neutral-400">
                {formatDate(b.check_in_date)} → {formatDate(b.check_out_date)}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Tablet & Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-100 bg-neutral-50/70">
              <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Booking</th>
              <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Guest</th>
              <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Room</th>
              <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Check-in</th>
              <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Check-out</th>
              <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Total</th>
              <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {bookings.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-sm text-neutral-400">
                  No reservations recorded yet.
                </td>
              </tr>
            ) : (
              bookings.map((b) => (
                <tr key={b.id} className="hover:bg-gold-50/40 transition-colors">
                  <td className="px-5 py-3.5 text-sm font-semibold text-obsidian-950 whitespace-nowrap">
                    {b.booking_code}
                  </td>
                  <td className="px-5 py-3.5 text-sm text-neutral-800 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      {b.guest_name}
                      {b.is_vip && <Crown className="w-3.5 h-3.5 text-gold-500 fill-gold-400" />}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-neutral-600 whitespace-nowrap">
                    <span className="font-semibold text-obsidian-900">#{b.room_number}</span>{' '}
                    <span className="text-xs text-neutral-400">{b.room_type_name}</span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-neutral-600 whitespace-nowrap">{formatDate(b.check_in_date)}</td>
                  <td className="px-5 py-3.5 text-xs text-neutral-600 whitespace-nowrap">{formatDate(b.check_out_date)}</td>
                  <td className="px-5 py-3.5 text-sm font-semibold text-obsidian-950 whitespace-nowrap">
                    {formatCurrency(b.total_amount, currencySymbol)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={b.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
