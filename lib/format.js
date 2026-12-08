const CURRENCY = process.env.NEXT_PUBLIC_CURRENCY || 'USD';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: CURRENCY });
const compact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: CURRENCY,
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatMoney(cents) {
  return money.format(cents / 100);
}

export function formatCompact(cents) {
  return compact.format(cents / 100);
}

export function timeAgo(ms, now = Date.now()) {
  const s = Math.max(0, Math.floor((now - ms) / 1000));
  if (s < 45) return 'just now';
  const m = Math.max(1, Math.round(s / 60));
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const date = new Date(ms);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()}`;
}
