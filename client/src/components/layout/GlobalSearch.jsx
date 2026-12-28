import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Loader2,
  BedDouble,
  CalendarCheck2,
  Users,
  CreditCard,
  LayoutDashboard,
  BarChart3,
  Settings,
  ArrowRight,
  Crown,
} from 'lucide-react';
import { searchService } from '../../services/searchService';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDate, humanizeLabel } from '../../utils/formatters';
import StatusBadge from '../common/StatusBadge';

const QUICK_PAGES = [
  { label: 'Dashboard', desc: 'Live KPIs & occupancy overview', to: '/', icon: LayoutDashboard, module: 'dashboard' },
  { label: 'Rooms', desc: 'Inventory, room types & pricing', to: '/rooms', icon: BedDouble, module: 'rooms' },
  { label: 'Reservations', desc: 'Bookings, check-in & check-out', to: '/reservations', icon: CalendarCheck2, module: 'reservations' },
  { label: 'Guests', desc: 'Directory, VIP profiles & history', to: '/guests', icon: Users, module: 'guests' },
  { label: 'Payments', desc: 'Receipts, balances & refunds', to: '/payments', icon: CreditCard, module: 'payments' },
  { label: 'Reports', desc: 'Revenue, occupancy & PDF/Excel', to: '/reports', icon: BarChart3, module: 'reports' },
  { label: 'Settings', desc: 'Hotel info, staff, roles & logs', to: '/settings', icon: Settings, module: 'settings', alwaysVisible: true },
];

export default function GlobalSearch() {
  const { branding, can } = useAuth();
  const navigate = useNavigate();
  const sym = branding?.currency_symbol || '$';

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({ rooms: [], reservations: [], guests: [], payments: [], total: 0 });
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const mobileInputRef = useRef(null);

  // Ctrl+K / Cmd+K global shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 640) {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        } else {
          setOpen(true);
          inputRef.current?.focus();
        }
      } else if (e.key === 'Escape') {
        setOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside click closes desktop dropdown
  useEffect(() => {
    const onClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  // Debounced live MySQL search
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults({ rooms: [], reservations: [], guests: [], payments: [], total: 0 });
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchService.search(q, 5);
        if (!cancelled) setResults(data);
      } catch {
        if (!cancelled) setResults({ rooms: [], reservations: [], guests: [], payments: [], total: 0 });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const goTo = (path) => {
    setOpen(false);
    setMobileOpen(false);
    navigate(path);
  };

  const clear = () => {
    setQuery('');
    inputRef.current?.focus();
    mobileInputRef.current?.focus();
  };

  const visiblePages = QUICK_PAGES.filter(
    (p) =>
      (p.alwaysVisible || can(p.module, 'read')) &&
      (!query.trim() ||
        p.label.toLowerCase().includes(query.trim().toLowerCase()) ||
        p.desc.toLowerCase().includes(query.trim().toLowerCase()))
  );

  const renderResults = () => {
    const q = query.trim();

    return (
      <div className="max-h-[70vh] sm:max-h-[440px] overflow-y-auto divide-y divide-neutral-100">
        {loading && (
          <div className="px-4 py-6 flex items-center justify-center gap-2 text-xs text-neutral-500">
            <Loader2 className="w-4 h-4 animate-spin text-gold-500" />
            <span>Searching hotel database...</span>
          </div>
        )}

        {!loading && q && results.total === 0 && visiblePages.length === 0 && (
          <div className="px-4 py-8 text-center">
            <p className="text-sm font-semibold text-neutral-700">No matches for &ldquo;{q}&rdquo;</p>
            <p className="text-xs text-neutral-400 mt-1">
              Try a room number, booking code, guest name, phone, or receipt #.
            </p>
          </div>
        )}

        {/* Rooms */}
        {results.rooms.length > 0 && (
          <div className="p-2">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Rooms ({results.rooms.length})
            </p>
            {results.rooms.map((r) => (
              <button
                key={`room-${r.id}`}
                type="button"
                onClick={() => goTo(`/rooms?search=${encodeURIComponent(r.room_number)}`)}
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-gold-50 text-left transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-obsidian-950 text-gold-400 flex items-center justify-center shrink-0">
                    <BedDouble className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-obsidian-950 truncate">
                      Room #{r.room_number} · {r.room_type_name}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Floor {r.floor} · {formatCurrency(r.price_per_night, sym)}/nt
                    </p>
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </button>
            ))}
          </div>
        )}

        {/* Reservations */}
        {results.reservations.length > 0 && (
          <div className="p-2">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Reservations ({results.reservations.length})
            </p>
            {results.reservations.map((resv) => (
              <button
                key={`res-${resv.id}`}
                type="button"
                onClick={() => goTo(`/reservations?search=${encodeURIComponent(resv.booking_code)}`)}
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-gold-50 text-left transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <CalendarCheck2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-obsidian-950 truncate">
                      {resv.booking_code} — {resv.guest_name}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      Room #{resv.room_number} · {formatDate(resv.check_in_date)} → {formatDate(resv.check_out_date)}
                    </p>
                  </div>
                </div>
                <StatusBadge status={resv.status} />
              </button>
            ))}
          </div>
        )}

        {/* Guests */}
        {results.guests.length > 0 && (
          <div className="p-2">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Guests ({results.guests.length})
            </p>
            {results.guests.map((g) => (
              <button
                key={`guest-${g.id}`}
                type="button"
                onClick={() => goTo(`/guests?search=${encodeURIComponent(g.guest_code)}`)}
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-gold-50 text-left transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-700 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-obsidian-950 inline-flex items-center gap-1 truncate">
                      {g.first_name} {g.last_name}
                      {g.is_vip && <Crown className="w-3.5 h-3.5 text-gold-500 fill-gold-400 shrink-0" />}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {g.guest_code} · {g.phone}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </button>
            ))}
          </div>
        )}

        {/* Payments */}
        {results.payments.length > 0 && (
          <div className="p-2">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Payments ({results.payments.length})
            </p>
            {results.payments.map((p) => (
              <button
                key={`pay-${p.id}`}
                type="button"
                onClick={() => goTo(`/payments?search=${encodeURIComponent(p.receipt_number)}`)}
                className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-gold-50 text-left transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-obsidian-950 truncate">
                      {p.receipt_number} · {formatCurrency(p.amount, sym)}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {p.guest_name} · {humanizeLabel(p.payment_method)}
                    </p>
                  </div>
                </div>
                <StatusBadge status={p.status} />
              </button>
            ))}
          </div>
        )}

        {/* Quick Navigation Pages */}
        {visiblePages.length > 0 && (
          <div className="p-2">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              {q ? 'Matching Pages' : 'Quick Jump'}
            </p>
            {visiblePages.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.to}
                  type="button"
                  onClick={() => goTo(p.to)}
                  className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl hover:bg-gold-50 text-left transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-gold-50 text-gold-700 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-obsidian-950 truncate">{p.label}</p>
                      <p className="text-[11px] text-neutral-500 truncate">{p.desc}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-neutral-400 shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop / Tablet Search Bar inside black Navbar */}
      <div ref={containerRef} className="relative hidden sm:block flex-1 max-w-md mx-2">
        <Search className="w-4 h-4 text-gold-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search rooms, bookings, guests, receipts..."
          className="w-full rounded-xl bg-white/10 border border-white/15 pl-10 pr-20 py-2 text-xs sm:text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:border-gold-400 focus:bg-white/15 transition"
        />
        {query ? (
          <button
            type="button"
            onClick={clear}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-neutral-300 bg-white/10 border border-white/15 rounded absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
            Ctrl K
          </kbd>
        )}

        {open && (
          <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden z-50 text-neutral-900">
            {renderResults()}
          </div>
        )}
      </div>

      {/* Mobile Search Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setMobileOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        }}
        className="sm:hidden rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 p-2 text-gold-400 transition"
        aria-label="Search hotel database"
      >
        <Search className="w-4 h-4" />
      </button>

      {/* Mobile Full-Width Search Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] sm:hidden bg-black/70 backdrop-blur-sm flex flex-col">
          <div className="bg-[#050506] border-b-2 border-gold-500 p-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gold-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={mobileInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search rooms, guests, bookings..."
                className="w-full rounded-xl bg-white/10 border border-white/15 pl-9 pr-9 py-2.5 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:border-gold-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={clear}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="text-xs font-semibold text-gold-400 px-2 py-2"
            >
              Close
            </button>
          </div>
          <div className="bg-white rounded-b-2xl shadow-2xl overflow-hidden text-neutral-900">
            {renderResults()}
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
}
