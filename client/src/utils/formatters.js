export function formatCurrency(amount, symbol = '$') {
  const num = Number(amount || 0);
  return `${symbol}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const str = String(value).slice(0, 10);
  const d = new Date(`${str}T00:00:00`);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function calculateNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${String(checkIn).slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${String(checkOut).slice(0, 10)}T00:00:00Z`);
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export function humanizeLabel(val) {
  if (!val) return '';
  return String(val)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function statusBadgeClass(status) {
  const map = {
    available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    occupied: 'bg-obsidian-900 text-gold-400 border-obsidian-800',
    booked: 'bg-amber-50 text-amber-800 border-amber-200',
    cleaning: 'bg-sky-50 text-sky-700 border-sky-200',
    maintenance: 'bg-red-50 text-red-700 border-red-200',
    confirmed: 'bg-gold-50 text-gold-800 border-gold-300',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    checked_in: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    checked_out: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
    no_show: 'bg-neutral-100 text-neutral-600 border-neutral-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    partial: 'bg-amber-50 text-amber-800 border-amber-200',
    partially_paid: 'bg-amber-50 text-amber-800 border-amber-200',
    unpaid: 'bg-red-50 text-red-700 border-red-200',
    refunded: 'bg-purple-50 text-purple-700 border-purple-200',
    failed: 'bg-red-50 text-red-700 border-red-200',
    void: 'bg-neutral-100 text-neutral-500 border-neutral-200',
  };
  return map[status] || 'bg-neutral-100 text-neutral-700 border-neutral-200';
}

export function resolveAssetUrl(url) {
  if (!url) return null;
  if (url.startsWith('http') || url.startsWith('data:')) return url;
  return url;
}

export function getApiError(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.message || err?.message || fallback;
}

export function isValidEthiopianPhone(phone) {
  const cleaned = String(phone || '').replace(/[\s\-()]/g, '');
  return /^(\+251|0)(9|7)\d{8}$/.test(cleaned);
}

export function formatDualCurrency(amount, branding = {}) {
  const sym = branding.currency_symbol || 'ETB ';
  const rate = Number(branding.exchange_rate_to_usd || 125);
  const primary = formatCurrency(amount, sym);
  if ((branding.currency_code || 'ETB') === 'ETB' && rate > 0) {
    const usd = Number(amount || 0) / rate;
    return `${primary} (~$${usd.toFixed(2)})`;
  }
  return primary;
}
