import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, AlertTriangle, Info, CheckCircle2, AlertCircle } from 'lucide-react';
import { opsService } from '../../services/opsService';
import { formatDateTime } from '../../utils/formatters';

export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const load = async () => {
    try {
      const res = await opsService.notifList({ limit: 8 });
      setItems(res.data || []);
      setUnread(res.unread_count || 0);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const markRead = async (n) => {
    if (!n.is_read) {
      await opsService.notifRead(n.id).catch(() => {});
      load();
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    await opsService.notifReadAll().catch(() => {});
    load();
  };

  const iconFor = (sev) => {
    if (sev === 'urgent') return <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />;
    if (sev === 'warning') return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />;
    if (sev === 'success') return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />;
    return <Info className="w-4 h-4 text-gold-600 shrink-0" />;
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        className="relative rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 p-2 text-gold-300 transition"
        aria-label="Notifications"
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center border border-[#050506]">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-2 sm:right-0 top-16 sm:top-auto sm:mt-2 w-[calc(100vw-1rem)] sm:w-96 bg-white text-neutral-900 rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100 bg-neutral-50/70">
            <div>
              <p className="text-sm font-bold text-obsidian-950">Notifications</p>
              <p className="text-[11px] text-neutral-500">{unread} unread alert(s)</p>
            </div>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-gold-700 hover:text-gold-800"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-neutral-400">You&apos;re all caught up!</p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => markRead(n)}
                  className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gold-50/50 transition ${
                    n.is_read ? 'opacity-75' : 'bg-gold-50/30'
                  }`}
                >
                  {iconFor(n.severity)}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-obsidian-950 truncate">{n.title}</p>
                      {!n.is_read && <span className="w-2 h-2 rounded-full bg-gold-500 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-neutral-600 line-clamp-2 mt-0.5">{n.message}</p>
                    <p className="text-[10px] text-neutral-400 mt-1">{formatDateTime(n.created_at)}</p>
                  </div>
                </button>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/notifications');
            }}
            className="w-full py-2.5 text-xs font-semibold text-gold-700 bg-neutral-50 border-t border-neutral-100 hover:bg-gold-50 transition"
          >
            View All Notifications
          </button>
        </div>
      )}
    </div>
  );
}
