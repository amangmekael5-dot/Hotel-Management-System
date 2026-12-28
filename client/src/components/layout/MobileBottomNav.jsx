import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, BedDouble, CalendarCheck2, Users, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function MobileBottomNav({ onOpenMore }) {
  const { can } = useAuth();

  const items = [
    { to: '/', label: 'Home', icon: LayoutDashboard, module: 'dashboard', end: true },
    { to: '/rooms', label: 'Rooms', icon: BedDouble, module: 'rooms' },
    { to: '/reservations', label: 'Bookings', icon: CalendarCheck2, module: 'reservations' },
    { to: '/guests', label: 'Guests', icon: Users, module: 'guests' },
  ].filter((item) => can(item.module, 'read'));

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-obsidian-950/95 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="flex items-stretch justify-around h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex-1 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                  isActive ? 'text-gold-400' : 'text-neutral-400 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-gold-400" />
                  )}
                  <Icon className={`w-5 h-5 ${isActive ? 'text-gold-400' : 'text-neutral-500'}`} />
                  <span className="leading-none">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          className="flex-1 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-neutral-400 hover:text-white transition-colors"
        >
          <Menu className="w-5 h-5 text-neutral-500" />
          <span className="leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
