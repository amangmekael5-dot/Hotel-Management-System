import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, LogOut, Settings, ChevronDown, CalendarCheck2, ShieldCheck, Moon, Sun, AlignJustify, Globe } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import GlobalSearch from './GlobalSearch';
import NotificationBell from './NotificationBell';

export default function Navbar({ onToggleSidebar, collapsed }) {
  const { user, logout, can } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { lang, toggleLang, t } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header
      className={`fixed top-0 right-0 left-0 z-40 h-14 sm:h-16 bg-[#050506] text-white border-b-[3px] border-gold-500 px-3.5 sm:px-6 flex items-center justify-between gap-2 transition-all duration-200 no-print shadow-md ${
        collapsed ? 'lg:left-20' : 'lg:left-64'
      }`}
    >
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
        {/* Custom Hamburger/List Toggle matching reference */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="rounded-xl p-2 text-neutral-200 hover:text-gold-400 hover:bg-white/10 transition shrink-0"
          aria-label={collapsed ? 'Expand sidebar' : 'Toggle sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <AlignJustify className="w-5 h-5" />
        </button>

        {/* Global Search Engine visible on every dashboard page */}
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={toggleLang}
          title={lang === 'en' ? 'Switch to Amharic (አማርኛ)' : 'Switch to English'}
          className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-neutral-200 transition"
        >
          <Globe className="w-3.5 h-3.5 text-gold-400" />
          <span>{lang === 'en' ? 'EN' : 'አማ'}</span>
        </button>

        <NotificationBell />

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to night mode'}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Night Mode'}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/35 bg-white/5 hover:bg-gold-500/15 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-gold-300 transition"
        >
          {isDark ? <Sun className="w-4 h-4 text-gold-400" /> : <Moon className="w-4 h-4 text-gold-400" />}
          <span className="hidden xl:inline">{isDark ? t('light') : t('night')}</span>
        </button>

        {can('reservations', 'create') && (
          <Link to="/reservations?new=1" className="btn-gold !py-1.5 !px-2.5 sm:!px-3.5 text-xs sm:text-sm inline-flex" title={t('new_booking')}>
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">{t('new_booking')}</span>
          </Link>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-2 py-1 transition"
          >
            <div className="w-8 h-8 rounded-full bg-gold-500/20 border border-gold-500/50 text-gold-300 font-bold text-xs flex items-center justify-center">
              {(user?.full_name || 'U')
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="hidden md:block text-left">
              <p className="text-xs font-semibold text-white leading-tight">{user?.full_name}</p>
              <p className="text-[11px] text-gold-400/90 leading-tight flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-gold-400" />
                {user?.role_display_name || user?.role}
              </p>
            </div>
            <ChevronDown className="w-4 h-4 text-neutral-400 hidden sm:block" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl border border-neutral-200 shadow-xl py-1.5 z-20">
                <div className="px-3.5 py-2 border-b border-neutral-100">
                  <p className="text-xs font-semibold text-obsidian-900 truncate">{user?.full_name}</p>
                  <p className="text-[11px] text-neutral-500 truncate">{user?.email}</p>
                </div>
                <Link
                  to="/reservations?new=1"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2 text-sm text-neutral-700 hover:bg-gold-50 hover:text-obsidian-900"
                >
                  <CalendarCheck2 className="w-4 h-4 text-gold-600" /> New Reservation
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2 text-sm text-neutral-700 hover:bg-gold-50 hover:text-obsidian-900"
                >
                  <Settings className="w-4 h-4 text-neutral-500" /> Account & Settings
                </Link>
                <div className="my-1 border-t border-neutral-100" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    logout();
                    navigate('/login');
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
