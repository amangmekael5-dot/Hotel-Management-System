import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatCurrency } from '../../utils/formatters';
import { useTheme } from '../../context/ThemeContext';

export default function BookingChart({ data = [], currencySymbol = '$' }) {
  const [mode, setMode] = useState('revenue');
  const { isDark } = useTheme();
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : '#E5E7EB';
  const tickColor = isDark ? '#A1A1AA' : '#6B7280';
  const barColor = isDark ? '#D4AF37' : '#111113';

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-base font-bold text-obsidian-950">Booking & Revenue Trends</h3>
          <p className="text-xs text-neutral-500 mt-0.5">Live 6-month performance from MySQL records</p>
        </div>
        <div className="inline-flex rounded-xl bg-neutral-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setMode('revenue')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'revenue' ? 'bg-obsidian-950 text-gold-400 shadow-sm' : 'text-neutral-600 hover:text-obsidian-950'
            }`}
          >
            Revenue
          </button>
          <button
            type="button"
            onClick={() => setMode('bookings')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'bookings' ? 'bg-obsidian-950 text-gold-400 shadow-sm' : 'text-neutral-600 hover:text-obsidian-950'
            }`}
          >
            Bookings
          </button>
        </div>
      </div>

      <div className="h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'revenue' ? (
            <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#D4AF37" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${currencySymbol}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111113',
                  border: '1px solid rgba(212, 175, 55, 0.45)',
                  borderRadius: 12,
                  color: '#fff',
                  fontSize: 12,
                }}
                formatter={(val) => [formatCurrency(val, currencySymbol), 'Revenue']}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#D4AF37"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#goldArea)"
                activeDot={{ r: 6, fill: '#D4AF37', stroke: '#111113', strokeWidth: 2 }}
              />
            </AreaChart>
          ) : (
            <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111113',
                  border: '1px solid rgba(212, 175, 55, 0.45)',
                  borderRadius: 12,
                  color: '#fff',
                  fontSize: 12,
                }}
              />
              <Bar dataKey="bookings" name="Reservations" fill={barColor} radius={[8, 8, 0, 0]} maxBarSize={44} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
