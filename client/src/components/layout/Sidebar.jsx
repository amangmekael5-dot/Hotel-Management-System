import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BedDouble,
  CalendarCheck2,
  Users,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  X,
  Sparkles,
  Wrench,
  CalendarDays,
  FileText,
  UserCog,
  UtensilsCrossed,
  Boxes,
  Bell,
  MessageSquareHeart,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const CORE_ITEMS = [
  { to: '/', labelKey: 'dashboard', icon: LayoutDashboard, module: 'dashboard' },
  { to: '/rooms', labelKey: 'rooms', icon: BedDouble, module: 'rooms' },
  { to: '/reservations', labelKey: 'reservations', icon: CalendarCheck2, module: 'reservations' },
  { to: '/guests', labelKey: 'guests', icon: Users, module: 'guests' },
  { to: '/payments', labelKey: 'payments', icon: CreditCard, module: 'payments' },
  { to: '/reports', labelKey: 'reports', icon: BarChart3, module: 'reports' },
];

const EXTENSION_ITEMS = [
  { to: '/housekeeping', labelKey: 'housekeeping', icon: Sparkles, module: 'housekeeping' },
  { to: '/maintenance', labelKey: 'maintenance', icon: Wrench, module: 'maintenance' },
  { to: '/calendar', labelKey: 'calendar', icon: CalendarDays, module: 'calendar' },
  { to: '/invoices', labelKey: 'invoices', icon: FileText, module: 'invoices' },
  { to: '/employees', labelKey: 'employees', icon: UserCog, module: 'employees' },
  { to: '/restaurant', labelKey: 'restaurant', icon: UtensilsCrossed, module: 'restaurant' },
  { to: '/inventory', labelKey: 'inventory', icon: Boxes, module: 'inventory' },
  { to: '/notifications', labelKey: 'notifications', icon: Bell, module: 'notifications', alwaysVisible: true },
  { to: '/feedback', labelKey: 'feedback', icon: MessageSquareHeart, module: 'feedback' },
];

const SYSTEM_ITEMS = [
  { to: '/settings', labelKey: 'settings', icon: Settings, module: 'settings', alwaysVisible: true },
];

/* Custom gold roof + 3 stars + bed emblem matching the reference design */
function HotelBedEmblem({ className = 'w-14 h-12' }) {
  return (
    <svg viewBox="0 0 80 68" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <path d="M8 28L40 7L72 28" stroke="#D4AF37" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 18.5l1.3 2.6 2.9.4-2.1 2 .5 2.9L40 25l-2.6 1.4.5-2.9-2.1-2 2.9-.4L40 18.5z" fill="#E3C566" />
      <path d="M29 24.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3 1-2z" fill="#C9A22E" />
      <path d="M51 24.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3 1-2z" fill="#C9A22E" />
      <path d="M17 25v33M63 25v33" stroke="#D4AF37" strokeWidth="4" strokeLinecap="round" />
      <path d="M17 51h46" stroke="#D4AF37" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="27" cy="40.5" r="4.5" fill="#E3C566" />
      <path d="M34 38h18a5 5 0 0 1 5 5v4.5H34V38z" fill="#D4AF37" />
      <rect x="22" y="45" width="11" height="3" rx="1.5" fill="#C9A22E" />
    </svg>
  );
}

export default function Sidebar({ isOpen, onClose, collapsed = false }) {
  const { user, branding, logout, can } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderLink = (item) => {
    const Icon = item.icon;
    const label = t(item.labelKey);
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        onClick={onClose}
        title={collapsed ? label : undefined}
        className={({ isActive }) =>
          `group relative flex items-center ${
            collapsed ? 'lg:justify-center lg:px-0 px-3.5' : 'px-3.5'
          } gap-3 py-2 rounded-xl text-[13px] font-medium transition-all ${
            isActive
              ? 'bg-gradient-to-r from-gold-500/20 to-gold-500/5 text-gold-300 border border-gold-500/35'
              : 'text-neutral-400 hover:text-white hover:bg-white/5 border border-transparent'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-gold-400" />}
            <Icon className={`w-[17px] h-[17px] shrink-0 transition-colors ${isActive ? 'text-gold-400' : 'text-neutral-500 group-hover:text-gold-300'}`} />
            <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{label}</span>
          </>
        )}
      </NavLink>
    );
  };

  const filterVisible = (arr) => arr.filter((item) => item.alwaysVisible || can(item.module, 'read'));

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[1px] lg:hidden" onClick={onClose} />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-[#050506] text-white flex flex-col border-r border-white/15 transition-all duration-200 ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } w-64 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} no-print`}
      >
        {/* Custom Brand Header */}
        <div
          className={`relative flex flex-col items-center justify-center border-b border-white/10 shrink-0 transition-all duration-200 ${
            collapsed ? 'lg:h-16 lg:px-2 py-3 h-28 px-4' : 'h-28 px-4'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden absolute top-3 right-3 text-neutral-400 hover:text-gold-400 p-1 rounded-lg transition"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>

          <NavLink to="/" onClick={onClose} className="flex flex-col items-center text-center group" title="Hotel Management">
            <HotelBedEmblem className={`transition-all duration-200 group-hover:scale-105 ${collapsed ? 'lg:w-10 lg:h-9 w-16 h-14' : 'w-16 h-14'}`} />
            <span className={`mt-1.5 text-[15px] font-bold tracking-tight text-white leading-tight whitespace-nowrap ${collapsed ? 'lg:hidden' : ''}`}>
              Hotel Management
            </span>
            <span className={`text-[10px] font-medium uppercase tracking-[0.18em] text-gold-400/90 mt-0.5 truncate max-w-[180px] ${collapsed ? 'lg:hidden' : ''}`}>
              {branding?.hotel_name || 'Aurelia Grand'}
            </span>
          </NavLink>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          <div className="space-y-0.5">
            {!collapsed && <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{t('main_menu')}</p>}
            {filterVisible(CORE_ITEMS).map(renderLink)}
          </div>

          <div className="space-y-0.5">
            {!collapsed && <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-500/80">{t('operations')}</p>}
            {filterVisible(EXTENSION_ITEMS).map(renderLink)}
          </div>

          <div className="space-y-0.5 pt-2 border-t border-white/10">
            {filterVisible(SYSTEM_ITEMS).map(renderLink)}
          </div>
        </nav>

        {/* User Footer */}
        <div className={`border-t border-white/10 bg-[#0A0A0C] shrink-0 ${collapsed ? 'lg:p-2.5 p-3.5' : 'p-3.5'}`}>
          <div className={`flex items-center gap-3 mb-2.5 ${collapsed ? 'lg:justify-center lg:mb-2' : 'px-1'}`}>
            <div className="w-8 h-8 rounded-full bg-gold-500/20 border border-gold-500/45 text-gold-300 font-bold text-xs flex items-center justify-center shrink-0">
              {(user?.full_name || 'U').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
              <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
              <p className="text-[10px] text-gold-400 truncate">{user?.role_display_name || user?.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={t('sign_out')}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 hover:bg-red-500/15 hover:border-red-500/40 hover:text-red-300 text-neutral-300 py-1.5 text-xs font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className={collapsed ? 'lg:hidden' : ''}>{t('sign_out')}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
