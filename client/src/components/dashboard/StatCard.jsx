import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'gold', trend }) {
  const accentStyles = {
    gold: 'bg-gold-50 text-gold-700 border-gold-200',
    dark: 'bg-obsidian-900 text-gold-400 border-obsidian-800',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    slate: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  };

  return (
    <div className="card p-3.5 sm:p-5 hover:border-gold-300/80 transition-all group">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-neutral-500 truncate">
            {title}
          </p>
          <p className="text-lg sm:text-[26px] font-bold text-obsidian-950 mt-1.5 sm:mt-2 tracking-tight truncate">
            {value}
          </p>
          {subtitle && (
            <p className="text-[11px] sm:text-xs text-neutral-500 mt-1 flex items-center gap-1.5 flex-wrap">
              {trend && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-gold-100 text-gold-800">
                  {trend}
                </span>
              )}
              <span className="truncate">{subtitle}</span>
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={`w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
              accentStyles[accent] || accentStyles.gold
            }`}
          >
            <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
