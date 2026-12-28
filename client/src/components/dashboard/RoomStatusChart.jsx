import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { useTheme } from '../../context/ThemeContext';

export default function RoomStatusChart({ data = [], totalRooms = 0, occupancyRate = 0 }) {
  const { isDark } = useTheme();
  const displayData = data.map((d) =>
    d.name === 'Occupied' && isDark ? { ...d, color: '#3F3F46' } : d
  );
  const activeSlices = displayData.filter((d) => d.value > 0);

  return (
    <div className="card p-5 sm:p-6 flex flex-col">
      <div className="mb-4">
        <h3 className="text-base font-bold text-obsidian-950">Room Status Breakdown</h3>
        <p className="text-xs text-neutral-500 mt-0.5">Live inventory allocation across all floors</p>
      </div>

      <div className="relative h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={activeSlices.length ? activeSlices : [{ name: 'No Data', value: 1, color: '#E5E7EB' }]}
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={86}
              paddingAngle={3}
              dataKey="value"
            >
              {(activeSlices.length ? activeSlices : [{ color: '#E5E7EB' }]).map((entry, idx) => (
                <Cell key={idx} fill={entry.color} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#111113',
                border: '1px solid rgba(212, 175, 55, 0.45)',
                borderRadius: 10,
                color: '#fff',
                fontSize: 12,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold text-obsidian-950">{occupancyRate}%</span>
          <span className="text-[11px] font-medium text-neutral-500">Occupancy</span>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {displayData.map((item) => (
          <div key={item.name} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-neutral-600 font-medium">{item.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-obsidian-950">{item.value}</span>
              <span className="text-neutral-400 w-9 text-right">
                {totalRooms > 0 ? `${Math.round((item.value / totalRooms) * 100)}%` : '0%'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
