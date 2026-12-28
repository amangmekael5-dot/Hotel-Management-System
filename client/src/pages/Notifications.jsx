import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, AlertTriangle, CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { opsService } from '../services/opsService';
import { useToast } from '../context/ToastContext';
import { formatDateTime, getApiError } from '../utils/formatters';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';

const TYPES = ['all', 'reservation', 'payment', 'housekeeping', 'maintenance', 'inventory', 'restaurant', 'employee', 'feedback'];

export default function Notifications() {
  const toast = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [typeFilter, setTypeFilter] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await opsService.notifList({ type: typeFilter, unread_only: unreadOnly ? '1' : undefined, limit: 50 });
      setItems(res.data || []);
      setUnread(res.unread_count || 0);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, unreadOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const iconFor = (sev) => {
    if (sev === 'urgent') return <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />;
    if (sev === 'warning') return <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />;
    if (sev === 'success') return <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />;
    return <Info className="w-5 h-5 text-gold-600 shrink-0" />;
  };

  return (
    <div className="space-y-5">
      <div className="card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button key={t} onClick={() => setTypeFilter(t)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize ${typeFilter === t ? 'bg-obsidian-950 text-gold-400' : 'bg-neutral-50 border border-neutral-200 text-neutral-600'}`}>{t}</button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} className="rounded text-gold-600" />
            Unread ({unread})
          </label>
          {unread > 0 && (
            <Button size="sm" icon={CheckCheck} onClick={() => opsService.notifReadAll().then(() => { toast.success('All marked read.'); load(); })}>
              Mark all read
            </Button>
          )}
        </div>
      </div>

      {loading ? <LoadingSpinner text="Loading notifications..." /> : (
        <div className="card divide-y divide-neutral-100 overflow-hidden">
          {items.length === 0 ? (
            <div className="p-12 text-center text-neutral-400">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No notifications matching this filter.</p>
            </div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                onClick={async () => {
                  if (!n.is_read) await opsService.notifRead(n.id);
                  if (n.link) navigate(n.link);
                  else load();
                }}
                className={`p-4 flex items-start gap-3.5 cursor-pointer hover:bg-gold-50/40 transition ${!n.is_read ? 'bg-gold-50/25' : ''}`}
              >
                {iconFor(n.severity)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-obsidian-950">{n.title}</p>
                    <span className="text-[11px] text-neutral-400 whitespace-nowrap">{formatDateTime(n.created_at)}</span>
                  </div>
                  <p className="text-xs text-neutral-600 mt-1">{n.message}</p>
                  <span className="inline-block mt-1.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-100 text-neutral-600">{n.type}</span>
                </div>
                {!n.is_read && <span className="w-2.5 h-2.5 rounded-full bg-gold-500 mt-1.5 shrink-0" />}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
