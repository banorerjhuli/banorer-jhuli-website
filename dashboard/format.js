// Money, dates and short words used everywhere in the dashboard.

export const taka = (n) => `${n < 0 ? '−' : ''}৳${Math.abs(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const count = (n) => Number(n || 0).toLocaleString('en-IN');
export const plural = (n, one, many = `${one}s`) => `${count(n)} ${Number(n) === 1 ? one : many}`;

const ZONE = 'Asia/Dhaka';
const fmt = (options) => new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, ...options });
const DAY = fmt({ day: 'numeric', month: 'short' }), DAY_YEAR = fmt({ day: 'numeric', month: 'short', year: 'numeric' }), TIME = fmt({ hour: 'numeric', minute: '2-digit', hour12: true }), LONG = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
export const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(d);
export const today = () => dayKey();
export const addDays = (key, n) => { const d = new Date(`${key}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export const time = (t) => TIME.format(new Date(t));
export const longDay = (t = new Date()) => LONG.format(new Date(t));
export function shortDay(value) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T06:00:00+06:00`) : new Date(value);
  return dayKey(d).slice(0, 4) === today().slice(0, 4) ? DAY.format(d) : DAY_YEAR.format(d);
}
export function when(t) {
  const key = dayKey(new Date(t));
  if (key === today()) return `Today, ${time(t)}`;
  if (key === addDays(today(), -1)) return `Yesterday, ${time(t)}`;
  return `${shortDay(t)}, ${time(t)}`;
}
export function ago(t) {
  const m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
  if (m < 2) return 'just now'; if (m < 60) return `${m} minutes ago`; if (m < 1440) return plural(Math.round(m / 60), 'hour') + ' ago'; return plural(Math.round(m / 1440), 'day') + ' ago';
}
export const month = (key) => new Intl.DateTimeFormat('en-GB', { month: 'short', year: key.slice(0, 4) === today().slice(0, 4) ? undefined : '2-digit', timeZone: 'UTC' }).format(new Date(`${key}-01T00:00:00Z`));

export const photoUrl = (photo, size = 'small') => (!photo ? '' : photo.url || `/img/${photo.id}-${size}.${size === 'share' ? 'jpg' : photo.ext}`);
export const kind = (...parts) => parts.filter(Boolean).join(', ');

export const STATUS = {
  confirmed: { name: 'To pack', next: 'packed', act: 'Mark as packed' }, packed: { name: 'Packed', next: 'shipped', act: 'Give to courier' }, shipped: { name: 'On the way', next: 'delivered', act: 'Mark as delivered' },
  delivered: { name: 'Delivered' }, returned: { name: 'Returned' }, cancelled: { name: 'Cancelled' },
};
export const AREA = { inside: 'Inside Dhaka', outside: 'Outside Dhaka' };
export const CATEGORY = { sale: 'Order money', advance: 'Advance', ads: 'Ads', stock: 'Buying stock', packaging: 'Packaging', courier: 'Courier', salary: 'Salary', rent: 'Rent', phone: 'Phone and internet', other: 'Other', owner: 'Owner', opening: 'Starting money' };

export const priceNow = (p) => (p.offer_price !== null && p.offer_price !== undefined && Number(p.offer_price) < Number(p.price) && (!p.offer_until || p.offer_until >= today()) ? Number(p.offer_price) : Number(p.price));

const BN = '০১২৩৪৫৬৭৮৯';
export const latin = (v) => String(v ?? '').replace(/[০-৯]/g, (c) => BN.indexOf(c));
export function bdPhone(value) { const m = latin(value).replace(/\D/g, '').match(/^(?:00)?(?:880?|0)?(1[3-9]\d{8})$/); return m ? `0${m[1]}` : ''; }
