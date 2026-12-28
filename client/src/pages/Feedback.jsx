import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Star, MessageSquareHeart, AlertTriangle, ThumbsUp } from 'lucide-react';
import { opsService } from '../services/opsService';
import { guestService } from '../services/guestService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, humanizeLabel, getApiError } from '../utils/formatters';
import StatCard from '../components/dashboard/StatCard';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';

export default function Feedback() {
  const { can } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState('reviews'); // reviews | complaints
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({});
  const [complaints, setComplaints] = useState([]);
  const [guests, setGuests] = useState([]);

  const [revModal, setRevModal] = useState(false);
  const [revForm, setRevForm] = useState({ guest_id: '', service_area: 'overall', rating: 5, title: '', comment: '' });
  const [cmpModal, setCmpModal] = useState(false);
  const [cmpForm, setCmpForm] = useState({ guest_id: '', category: 'service', severity: 'medium', subject: '', description: '' });
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [rv, cm, gs] = await Promise.all([
        opsService.revList({ limit: 30 }),
        opsService.cmpList({}),
        guestService.list({ limit: 100 }),
      ]);
      setReviews(rv.data || []);
      setStats(rv.stats || {});
      setComplaints(cm.data || []);
      setGuests(gs.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Average Rating" value={`${stats.avg_rating || 0} / 5`} subtitle={`${stats.total_reviews || 0} guest reviews`} icon={Star} accent="gold" />
        <StatCard title="Satisfaction" value={`${stats.satisfaction_pct || 0}%`} subtitle="4★ & 5★ share" icon={ThumbsUp} accent="emerald" />
        <StatCard title="Open Complaints" value={complaints.filter((c) => !['resolved', 'closed'].includes(c.status)).length} subtitle={`${complaints.length} total logged`} icon={AlertTriangle} accent="red" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-neutral-200 p-1 self-start">
          <button onClick={() => setTab('reviews')} className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === 'reviews' ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600'}`}>Guest Reviews</button>
          <button onClick={() => setTab('complaints')} className={`px-4 py-2 rounded-lg text-xs font-semibold ${tab === 'complaints' ? 'bg-obsidian-950 text-gold-400' : 'text-neutral-600'}`}>Complaints</button>
        </div>
        {tab === 'reviews' && can('feedback', 'create') && <Button icon={Plus} onClick={() => setRevModal(true)}>Add Review</Button>}
        {tab === 'complaints' && can('feedback', 'create') && <Button icon={Plus} onClick={() => setCmpModal(true)}>Log Complaint</Button>}
      </div>

      {tab === 'reviews' ? (
        <div className="grid md:grid-cols-2 gap-4">
          {reviews.map((rv) => (
            <div key={rv.id} className="card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-obsidian-950">{rv.title || 'Guest Review'}</p>
                  <p className="text-xs text-neutral-500">{rv.guest_name || 'Anonymous'} · {humanizeLabel(rv.service_area)} · {formatDateTime(rv.created_at)}</p>
                </div>
                <div className="flex items-center gap-0.5 text-gold-500 shrink-0">
                  {Array.from({ length: 5 }, (_, i) => <Star key={i} className={`w-3.5 h-3.5 ${i < rv.rating ? 'fill-gold-400' : 'text-neutral-300'}`} />)}
                </div>
              </div>
              <p className="text-sm text-neutral-700 leading-relaxed">{rv.comment}</p>
              {rv.management_response ? (
                <div className="rounded-xl bg-gold-50 border border-gold-200 p-3 text-xs">
                  <p className="font-bold text-gold-900">Management Response ({rv.responded_by_name || 'Staff'}):</p>
                  <p className="text-gold-950 mt-0.5">{rv.management_response}</p>
                </div>
              ) : can('feedback', 'update') && (
                <Button size="sm" variant="outline" icon={MessageSquareHeart} onClick={() => { setReplyTarget(rv); setReplyText(''); }}>Respond</Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <div key={c.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="font-bold text-obsidian-950">{c.complaint_code} — {c.subject}</p>
                <p className="text-xs text-neutral-600">{c.description}</p>
                <p className="text-[11px] text-neutral-400">{c.guest_name || 'Guest'} · {c.category} · Severity: <span className="uppercase font-semibold">{c.severity}</span></p>
                {c.resolution_note && <p className="text-xs text-emerald-700 font-medium">Resolution: {c.resolution_note}</p>}
              </div>
              {can('feedback', 'update') && (
                <select value={c.status} onChange={(e) => opsService.cmpUpdate(c.id, { status: e.target.value }).then(() => { toast.success('Updated.'); loadAll(); })} className="input-field sm:w-40 text-xs">
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={revModal} onClose={() => setRevModal(false)} title="Record Guest Review" footer={<><Button variant="outline" onClick={() => setRevModal(false)}>Cancel</Button><Button type="submit" form="rev-form">Save Review</Button></>}>
        <form id="rev-form" onSubmit={async (e) => { e.preventDefault(); await opsService.revCreate(revForm); toast.success('Review saved.'); setRevModal(false); loadAll(); }} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Guest</label><select className="input-field" value={revForm.guest_id} onChange={(e) => setRevForm({ ...revForm, guest_id: e.target.value })}><option value="">Anonymous</option>{guests.map((g) => <option key={g.id} value={g.id}>{g.first_name} {g.last_name}</option>)}</select></div>
            <div><label className="label">Service Area</label><select className="input-field" value={revForm.service_area} onChange={(e) => setRevForm({ ...revForm, service_area: e.target.value })}>{['overall', 'room', 'housekeeping', 'restaurant', 'staff', 'amenities'].map((a) => <option key={a} value={a}>{humanizeLabel(a)}</option>)}</select></div>
          </div>
          <Input label="Rating (1–5)" type="number" min="1" max="5" required value={revForm.rating} onChange={(e) => setRevForm({ ...revForm, rating: e.target.value })} />
          <Input label="Title" value={revForm.title} onChange={(e) => setRevForm({ ...revForm, title: e.target.value })} />
          <textarea rows={3} className="input-field" placeholder="Guest comment..." value={revForm.comment} onChange={(e) => setRevForm({ ...revForm, comment: e.target.value })} />
        </form>
      </Modal>

      <Modal isOpen={cmpModal} onClose={() => setCmpModal(false)} title="Register Complaint" footer={<><Button variant="outline" onClick={() => setCmpModal(false)}>Cancel</Button><Button type="submit" form="cmp-form">Save Complaint</Button></>}>
        <form id="cmp-form" onSubmit={async (e) => { e.preventDefault(); await opsService.cmpCreate(cmpForm); toast.success('Complaint registered.'); setCmpModal(false); loadAll(); }} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label">Guest</label><select className="input-field" value={cmpForm.guest_id} onChange={(e) => setCmpForm({ ...cmpForm, guest_id: e.target.value })}><option value="">Select guest...</option>{guests.map((g) => <option key={g.id} value={g.id}>{g.first_name} {g.last_name}</option>)}</select></div>
            <div><label className="label">Severity</label><select className="input-field" value={cmpForm.severity} onChange={(e) => setCmpForm({ ...cmpForm, severity: e.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
          </div>
          <Input label="Subject" required value={cmpForm.subject} onChange={(e) => setCmpForm({ ...cmpForm, subject: e.target.value })} />
          <textarea rows={3} required className="input-field" placeholder="Complaint description..." value={cmpForm.description} onChange={(e) => setCmpForm({ ...cmpForm, description: e.target.value })} />
        </form>
      </Modal>

      <Modal isOpen={Boolean(replyTarget)} onClose={() => setReplyTarget(null)} title="Management Response" footer={<><Button variant="outline" onClick={() => setReplyTarget(null)}>Cancel</Button><Button onClick={async () => { await opsService.revRespond(replyTarget.id, replyText); toast.success('Response posted.'); setReplyTarget(null); loadAll(); }}>Post Response</Button></>}>
        <textarea rows={4} className="input-field" placeholder="Write a polite, professional response..." value={replyText} onChange={(e) => setReplyText(e.target.value)} />
      </Modal>
    </div>
  );
}
