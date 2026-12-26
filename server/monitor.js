// Everything the /monitor dashboard can do. Each action says who may use it: "owner" or "helper" (owner can do both).
import { randomBytes } from 'node:crypto';
import { rpc, DbError, deletePhotos, photoFiles } from './db.js';
import { database, setupCode, withDefaults, DEFAULTS } from './config.js';
import { currentUser, goodPassword, hashPassword, isPassword, login, logout, Refuse, resetPassword, setup } from './auth.js';
import { forgetCatalog } from './catalog.js';
import { json, readJson, sameOrigin, sha256, siteUrl } from './lib/http.js';
import { mailReady, sendMail } from './lib/mail.js';
import { checkCode, lock, newSecret } from './lib/totp.js';
import { bdPhone, messengerName } from './order-link.js';
import { receivePhoto } from './images.js';
import { cleanUp } from './track.js';
import { DEMO_PRODUCTS, DEMO_SECTIONS, demoColours, demoMoney, demoOrders, demoPhotos, demoVariants, demoVisits } from './demo-data.js';

// ---------------------------------------------------------------- checking what was typed

const text = (v, max = 200) => String(v ?? '').normalize('NFC').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
const need = (v, what, max) => { const t = text(v, max); if (!t) throw new Refuse(`Write ${what}.`); return t; };
const latin = (v) => String(v ?? '').replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/[,৳\s]/g, '');
function amount(v, what, { min = 0, max = 10_000_000, empty = 0 } = {}) {
  const s = latin(v);
  if (s === '') return empty;
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max) throw new Refuse(`Check the number for ${what}.`);
  return Math.round(n * 100) / 100;
}
const whole = (v, what, options) => { const n = amount(v, what, options); if (typeof n === 'number' && !Number.isInteger(n)) throw new Refuse(`Write a whole number for ${what}.`); return n; };
const isId = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v || '');
const id = (v) => { if (!isId(v)) throw new Refuse('That entry was not found. Reload the page.'); return v; };
const day = (v, fallback) => { if (/^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v))) return v; if (fallback !== undefined) return fallback; throw new Refuse('Choose a date.'); };
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const range = (b) => { const from = day(b.from), to = day(b.to); if (from > to) throw new Refuse('The first day must be before the last day.'); if (Date.parse(to) - Date.parse(from) > 800 * 86400000) throw new Refuse('Choose a shorter period.'); return { from, to }; };
const list = (v, max = 200) => (Array.isArray(v) ? v.slice(0, max) : []);
export const slugOf = (v) => text(v, 80).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const RESERVED = new Set(['search', 'jhuli', 'monitor', 'api', 'en', 'bn', 'assets', 'demo', 'img']);
const web = (v, what) => { const t = text(v, 300); if (!t) return ''; const u = /^https?:\/\//i.test(t) ? t : `https://${t}`; try { const x = new URL(u); if (!x.hostname.includes('.')) throw new Error(); return x.href.replace(/^http:/, 'https:'); } catch { throw new Refuse(`Check the ${what} link.`); } };

const SAY = {
  NOT_FOUND: 'That entry was not found. Someone may have deleted it. Reload the page.', PHONE_EXISTS: 'A customer with this phone number is already saved.', NO_STOCK: 'There is not enough in stock.', NO_ITEMS: 'Add at least one item.',
  ORDER_LOCKED: 'This order has left already, so its items can not change. Move it back to "Confirmed" first.', SECTION_NOT_EMPTY: 'This section still has items. Move or delete them first.', SLUG_TAKEN: 'This web address name is used already. Choose another one.',
  CODE_TAKEN: 'Another item has this code already.', CODE_USED: 'This phone code was used already. Wait for the next one.', OWNER_EXISTS: 'The owner account exists already. Reload the page and log in.', BAD_QTY: 'Check the quantity.', BAD_STATUS: 'Choose a status.',
  BAD_INPUT: 'Something typed here can not be saved. Check the numbers and dates.',
  NOT_CONNECTED: 'The database is not connected yet.', NO_TABLES: 'The database is empty. Run supabase/schema.sql in the Supabase SQL editor.', BAD_KEY: 'Supabase refused the secret key. Check SUPABASE_SECRET_KEY in Vercel.', DB_OFFLINE: 'The database did not answer. If the project is paused, open Supabase and press "Restore".',
};
const WITH_DEFAULT = 'Something went wrong while saving. Try again.';

// ---------------------------------------------------------------- hiding money from helpers

const strip = (o, keys) => { if (!o) return o; const c = { ...o }; for (const k of keys) delete c[k]; return c; };
const hideOrder = (o) => o && ({ ...strip(o, ['cost_total', 'courier_cost', 'return_cost', 'packaging_cost']), items: (o.items || []).map((i) => strip(i, ['cost'])) });
const seen = (user, order) => (user.role === 'owner' ? order : hideOrder(order));

async function settings() { return withDefaults(await rpc('bj_settings')); }
const log = (user, words) => rpc('bj_log', { by: user.name, words });

// ---------------------------------------------------------------- actions

const actions = {
  me: ['helper', async ({ user, request }) => {
    const all = await settings();
    return { user, site: siteUrl(request), mail: mailReady(), settings: user.role === 'owner' ? all : { shop: all.shop, delivery: all.delivery, costs: { packaging: 0, courier_inside: 0, courier_outside: 0 } }, messenger_ok: Boolean(messengerName(all.contact.messenger)) };
  }],

  overview: ['helper', async ({ user }) => {
    const all = await settings(), o = await rpc('bj_overview', { low: all.shop.low_stock });
    if (user.role !== 'owner') return { ...strip(o, ['month', 'balance', 'size', 'online']), today: strip(o.today, ['sales', 'visitors', 'clicks']), yesterday: strip(o.yesterday, ['sales', 'visitors', 'clicks']), days: o.days.map((d) => strip(d, ['visitors'])) };
    return { ...o, backup: all.backup, todo: { messenger: !messengerName(all.contact.messenger), returns: !all.pages.returns_en && !all.pages.returns_bn, whatsapp: !all.contact.whatsapp && !all.contact.phone, mail: !mailReady(), totp: !user.has_totp } };
  }],

  // ---- orders
  'orders.list': ['helper', async ({ user, body: b }) => {
    const r = await rpc('bj_orders', { q: text(b.q, 60), status: oneOf(b.status, ['all', 'open', 'confirmed', 'packed', 'shipped', 'delivered', 'returned', 'cancelled'], 'all'), from: b.from ? day(b.from) : '', to: b.to ? day(b.to) : '', limit: whole(b.limit, 'limit', { empty: 40, max: 200 }), offset: whole(b.offset, 'offset') });
    return { ...r, rows: r.rows.map((o) => seen(user, o)) };
  }],
  'orders.get': ['helper', async ({ user, body: b }) => { const o = await rpc('bj_order', { id: id(b.id) }); if (!o) throw new Refuse(SAY.NOT_FOUND, 404); return seen(user, o); }],
  'orders.save': ['helper', async ({ user, body: b }) => {
    const area = oneOf(b.area, ['inside', 'outside'], null); if (!area) throw new Refuse('Choose inside or outside Dhaka.');
    const typed = text(b.phone, 30), phone = bdPhone(typed);
    if (typed && !phone) throw new Refuse('Check the phone number. It should look like 017XXXXXXXX.');
    const all = await settings(), owner = user.role === 'owner', old = b.id ? await rpc('bj_order', { id: id(b.id) }) : null;
    const items = list(b.items, 40).map((i) => ({ variant_id: i.variant_id ? id(i.variant_id) : '', name: text(i.name, 120), qty: whole(i.qty, 'quantity', { min: 1, max: 1000, empty: 1 }), price: amount(i.price, 'price'), ...(owner && !i.variant_id ? { cost: amount(i.cost, 'cost') } : {}) }));
    if (!items.length) throw new Refuse(SAY.NO_ITEMS);
    if (items.some((i) => !i.variant_id && !i.name)) throw new Refuse('Write what the other item is.');
    const costs = owner ? { courier_cost: amount(b.courier_cost, 'courier cost'), packaging_cost: amount(b.packaging_cost, 'packaging') } : old ? { courier_cost: old.courier_cost, packaging_cost: old.packaging_cost } : { courier_cost: all.costs[`courier_${area}`], packaging_cost: all.costs.packaging };
    const saved = await rpc('bj_order_save', { id: b.id || '', customer_id: isId(b.customer_id) ? b.customer_id : '', name: need(b.name, "the customer's name", 80), phone, address: text(b.address, 400), area, city: text(b.city, 60), profile: text(b.profile, 200), items, ...costs,
      delivery_charge: amount(b.delivery_charge, 'delivery charge'), discount: amount(b.discount, 'discount'), advance: amount(b.advance, 'advance'), source: text(b.source, 40), campaign: text(b.campaign, 80), note: text(b.note, 500), allow_short: b.allow_short === true, ...(b.placed_day && !b.id ? { placed_at: `${day(b.placed_day)}T12:00:00+06:00` } : {}), by: user.name });
    forgetCatalog();
    await log(user, `${b.id ? 'Changed' : 'Added'} order #${saved.no} for ${saved.name}`);
    return seen(user, saved);
  }],
  'orders.status': ['helper', async ({ user, body: b }) => {
    const status = oneOf(b.status, ['confirmed', 'packed', 'shipped', 'delivered', 'returned', 'cancelled'], null); if (!status) throw new Refuse(SAY.BAD_STATUS);
    const ids = b.ids ? list(b.ids, 100).map(id) : [id(b.id)], out = [];
    for (const one of ids) out.push(await rpc('bj_order_status', { id: one, status, restock: b.restock !== false, keep_advance: b.keep_advance !== false, return_cost: user.role === 'owner' ? amount(b.return_cost, 'return cost') : 0, ...(user.role === 'owner' && b.courier_cost !== undefined ? { courier_cost: amount(b.courier_cost, 'courier cost') } : {}), courier: text(b.courier, 40), tracking: text(b.tracking, 80), allow_short: b.allow_short === true, by: user.name }));
    forgetCatalog();
    await log(user, `Marked ${out.length === 1 ? `order #${out[0].no}` : `${out.length} orders`} as ${status}`);
    return ids.length === 1 && !b.ids ? seen(user, out[0]) : { count: out.length };
  }],
  'orders.note': ['helper', async ({ user, body: b }) => seen(user, await rpc('bj_order_note', { id: id(b.id), note: text(b.note, 500), courier: text(b.courier, 40), tracking: text(b.tracking, 80) }))],
  'orders.delete': ['owner', async ({ user, body: b }) => { const r = await rpc('bj_order_delete', { id: id(b.id), ...(typeof b.restock === 'boolean' ? { restock: b.restock } : {}), by: user.name }); forgetCatalog(); await log(user, `Deleted order #${r.no}`); return r; }],

  // ---- customers
  'customers.list': ['helper', ({ body: b }) => rpc('bj_customers', { q: text(b.q, 60), filter: oneOf(b.filter, ['all', 'repeat', 'inside', 'outside', 'vip', 'risky', 'trash'], 'all'), sort: oneOf(b.sort, ['recent', 'spent', 'orders', 'name'], 'recent'), limit: whole(b.limit, 'limit', { empty: 50, max: 200 }), offset: whole(b.offset, 'offset') })],
  'customers.get': ['helper', async ({ body: b }) => (await rpc('bj_customer', { id: id(b.id) })) || Promise.reject(new Refuse(SAY.NOT_FOUND, 404))],
  'customers.find': ['helper', async ({ body: b }) => { const phone = bdPhone(b.phone); return { customer: phone ? await rpc('bj_customer', { phone }) : null }; }],
  'customers.save': ['helper', async ({ user, body: b }) => {
    const typed = text(b.phone, 30), phone = bdPhone(typed), typed2 = text(b.phone2, 30);
    if (typed && !phone) throw new Refuse('Check the phone number. It should look like 017XXXXXXXX.');
    const c = await rpc('bj_customer_save', { id: b.id ? id(b.id) : '', name: need(b.name, "the customer's name", 80), phone, phone2: bdPhone(typed2) || typed2, address: text(b.address, 400), area: oneOf(b.area, ['inside', 'outside'], 'outside'), city: text(b.city, 60), profile: text(b.profile, 200), note: text(b.note, 1000), flag: oneOf(b.flag, ['', 'vip', 'risky'], '') });
    await log(user, `${b.id ? 'Changed' : 'Added'} customer ${c.name}`); return c;
  }],
  'customers.trash': ['owner', async ({ user, body: b }) => { const what = oneOf(b.what, ['trash', 'restore', 'forever'], 'trash'), r = await rpc('bj_customer_trash', { ids: list(b.ids).map(id), do: what }); await log(user, `${{ trash: 'Moved to trash', restore: 'Restored', forever: 'Deleted for good' }[what]}: ${r.count} customer${r.count === 1 ? '' : 's'}`); return r; }],
  'customers.insight': ['owner', () => rpc('bj_customer_insight')],

  // ---- stock
  'stock.list': ['helper', async ({ user }) => { const rows = await rpc('bj_stock'); return user.role === 'owner' ? rows : rows.map((r) => strip(r, ['buy_cost'])); }],
  'stock.change': ['helper', async ({ user, body: b }) => {
    const owner = user.role === 'owner', mode = oneOf(b.mode, ['add', 'remove', 'set'], null); if (!mode) throw new Refuse('Choose what to do.');
    const r = await rpc('bj_stock_change', { variant_id: id(b.variant_id), mode, qty: whole(b.qty, 'quantity', { max: 100000, empty: null }) ?? (() => { throw new Refuse('Write the quantity.'); })(), reason: oneOf(b.reason, ['restock', 'count', 'damaged', 'lost', 'gift', 'return'], ''), unit_cost: owner && b.unit_cost !== undefined && b.unit_cost !== '' ? amount(b.unit_cost, 'buying cost') : '', paid: owner && b.paid === true, note: text(b.note, 200), by: user.name });
    forgetCatalog(); await log(user, `Stock of ${[r.name, r.colour, r.size].filter(Boolean).join(', ')}: ${r.before} to ${r.qty}`); return r;
  }],
  'stock.history': ['helper', async ({ user, body: b }) => { const rows = await rpc('bj_stock_history', { product_id: b.product_id ? id(b.product_id) : '', limit: 80 }); return user.role === 'owner' ? rows : rows.map((r) => strip(r, ['unit_cost'])); }],

  // ---- website editor
  'editor.load': ['owner', () => rpc('bj_editor')],
  'product.save': ['owner', async ({ user, body: b }) => {
    const name_en = need(b.name_en, 'the item name', 120), status = oneOf(b.status, ['live', 'draft', 'hidden'], 'draft'), price = amount(b.price, 'price', { empty: null });
    if (price === null) throw new Refuse('Write the price.');
    const offer = amount(b.offer_price, 'offer price', { empty: null });
    if (offer !== null && offer >= price) throw new Refuse('The offer price must be lower than the normal price.');
    const colours = list(b.colours, 20).map((c) => ({ name_en: need(c.name_en, 'a name for every colour', 40), name_bn: text(c.name_bn, 40), hex: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex.toLowerCase() : '#888888' })), sizes = list(b.sizes, 20).map((s) => need(s, 'every size', 16));
    if (new Set(colours.map((c) => c.name_en.toLowerCase())).size !== colours.length) throw new Refuse('Two colours have the same name.');
    if (new Set(sizes.map((s) => s.toLowerCase())).size !== sizes.length) throw new Refuse('Two sizes are the same.');
    const typed = new Map(list(b.variants, 500).map((v) => [`${text(v.colour, 40)}|${text(v.size, 16)}`, v.qty])), variants = [];
    for (const c of colours.length ? colours.map((x) => x.name_en) : ['']) for (const s of sizes.length ? sizes : ['']) { const qty = typed.get(`${c}|${s}`); variants.push({ colour: c, size: s, qty: qty === undefined || qty === null || qty === '' ? '' : whole(qty, 'stock', { max: 100000 }) }); }
    const photos = list(b.photos, 30).map((p) => ({ id: id(p.id), colour: colours.some((c) => c.name_en === p.colour) ? p.colour : '' }));
    if (status === 'live' && !photos.length) throw new Refuse('Add at least one photo before this item goes live.');
    let slug = slugOf(b.slug || name_en) || slugOf(b.code) || `item-${Date.now().toString(36)}`; if (RESERVED.has(slug)) slug += '-1';
    const saved = await rpc('bj_product_save', { id: b.id ? id(b.id) : '', section_id: isId(b.section_id) ? b.section_id : (() => { throw new Refuse('Choose a section.'); })(), code: need(b.code, 'an item code', 24).toUpperCase().replace(/\s+/g, '-'), slug, name_en, name_bn: text(b.name_bn, 120), about_en: text(b.about_en, 4000), about_bn: text(b.about_bn, 4000), price, offer_price: offer ?? '', offer_until: b.offer_until && offer !== null ? day(b.offer_until) : '', buy_cost: amount(b.buy_cost, 'buying cost', { empty: '' }), colours, sizes, variants, photos, status, featured: b.featured === true, low_stock: whole(b.low_stock, 'low stock', { empty: '' }), renames: list(b.renames, 20).map((r) => ({ from: text(r.from, 40), to: text(r.to, 40) })).filter((r) => r.from && r.to && r.from !== r.to), by: user.name });
    const gone = saved.removed.filter((p) => !p.url); if (gone.length) await deletePhotos(gone.flatMap(photoFiles)).catch(() => {});
    forgetCatalog(); await log(user, `${b.id ? 'Changed' : 'Added'} ${name_en} (${saved.code})${status === 'live' ? '' : `, ${status}`}`); return saved;
  }],
  'product.quick': ['owner', async ({ user, body: b }) => {
    const p = { id: id(b.id) }; if (b.status) p.status = oneOf(b.status, ['live', 'draft', 'hidden'], 'draft'); if (typeof b.featured === 'boolean') p.featured = b.featured; if (typeof b.trash === 'boolean') p.trash = String(b.trash);
    const r = await rpc('bj_product_quick', p); forgetCatalog(); await log(user, `${b.trash === true ? 'Moved to trash' : b.trash === false ? 'Restored' : b.status ? `Set to ${b.status}` : b.featured ? 'Put on the front page' : 'Took off the front page'}: ${r.name}`); return r;
  }],
  'section.save': ['owner', async ({ user, body: b }) => {
    const name_en = need(b.name_en, 'the section name', 60); let slug = slugOf(b.slug || name_en) || `section-${Date.now().toString(36)}`; if (RESERVED.has(slug)) slug += '-1';
    const chart = b.size_chart, clean = chart && list(chart.rows).some((r) => list(r).some((c) => text(c, 20))) ? { cols_en: list(chart.cols_en, 8).map((c) => text(c, 30)), cols_bn: list(chart.cols_bn, 8).map((c) => text(c, 30)), rows: list(chart.rows, 20).map((r) => list(r, 8).map((c) => text(c, 20))).filter((r) => r.some(Boolean)) } : null;
    const s = await rpc('bj_section_save', { id: b.id ? id(b.id) : '', slug, name_en, name_bn: text(b.name_bn, 60), about_en: text(b.about_en, 160), about_bn: text(b.about_bn, 160), size_chart: clean, hidden: b.hidden === true });
    forgetCatalog(); await log(user, `${b.id ? 'Changed' : 'Added'} section ${name_en}`); return s;
  }],
  'section.delete': ['owner', async ({ user, body: b }) => { const r = await rpc('bj_section_delete', { id: id(b.id) }); forgetCatalog(); await log(user, 'Deleted a section'); return r; }],
  sort: ['owner', async ({ body: b }) => { const r = await rpc('bj_sort', { what: oneOf(b.what, ['sections', 'products', 'reviews'], ''), ids: list(b.ids, 1000).map(id) }); forgetCatalog(); return r; }],
  'review.save': ['owner', async ({ user, body: b }) => { const r = await rpc('bj_review_save', { id: b.id ? id(b.id) : '', name: need(b.name, "the customer's name", 60), place: text(b.place, 60), words: need(b.words, 'what the customer said', 600), rating: whole(b.rating, 'stars', { min: 1, max: 5, empty: '' }), product_id: isId(b.product_id) ? b.product_id : '', photo_id: isId(b.photo_id) ? b.photo_id : '', hidden: b.hidden === true }); forgetCatalog(); await log(user, `Saved a review from ${r.name}`); return r; }],
  'review.delete': ['owner', async ({ user, body: b }) => { const r = await rpc('bj_review_delete', { id: id(b.id) }); forgetCatalog(); await log(user, 'Deleted a review'); return r; }],

  // ---- visitors, money, ads
  'visitors.report': ['owner', ({ body: b }) => rpc('bj_visitors_report', range(b))],
  'visitors.list': ['owner', ({ body: b }) => rpc('bj_visits', { ...range(b), q: text(b.q, 60), only: b.only === 'orders' ? 'orders' : '', visitor: text(b.visitor, 64), limit: 40, offset: whole(b.offset, 'offset') })],
  'visitors.get': ['owner', ({ body: b }) => rpc('bj_visit', { id: id(b.id) })],
  'money.report': ['owner', ({ body: b }) => rpc('bj_money_report', range(b))],
  'money.list': ['owner', ({ body: b }) => rpc('bj_money_list', { ...range(b), category: text(b.category, 20), dir: oneOf(b.dir, ['in', 'out'], ''), limit: 50, offset: whole(b.offset, 'offset') })],
  'money.save': ['owner', async ({ user, body: b }) => {
    const dir = oneOf(b.dir, ['in', 'out'], 'out'), category = oneOf(b.category, dir === 'in' ? ['other', 'owner', 'opening'] : ['ads', 'stock', 'packaging', 'courier', 'salary', 'rent', 'phone', 'other', 'owner'], null);
    if (!category) throw new Refuse('Choose what it was for.');
    const value = amount(b.amount, 'the amount', { min: 0.01, empty: null }); if (value === null) throw new Refuse('Write the amount.');
    const m = await rpc('bj_money_save', { id: b.id ? id(b.id) : '', day: day(b.day), dir, category, amount: value, note: text(b.note, 200), platform: category === 'ads' ? text(b.platform, 30) : '', campaign: category === 'ads' ? text(b.campaign, 80) : '', by: user.name });
    await log(user, `${b.id ? 'Changed' : 'Added'} ৳${value} ${dir === 'in' ? 'received' : 'spent'} (${category})`); return m;
  }],
  'money.delete': ['owner', async ({ user, body: b }) => { const m = await rpc('bj_money_delete', { id: id(b.id) }); await log(user, `Deleted ৳${m.amount} (${m.category})`); return m; }],
  'ads.report': ['owner', ({ body: b }) => rpc('bj_ads_report', range(b))],

  // ---- settings
  'settings.save': ['owner', async ({ user, body: b }) => {
    const v = b.value || {}, now = await settings(); let value;
    if (b.group === 'contact') {
      const messenger = text(v.messenger, 300), page = messengerName(messenger);
      if (messenger && !page) throw new Refuse('This link can not open your inbox. Open your Facebook page and copy the name after facebook.com/ (for example: banorerjhuli). "Share" links do not work here.');
      for (const k of ['whatsapp', 'phone']) if (text(v[k]) && !bdPhone(v[k])) throw new Refuse(`Check the ${k === 'phone' ? 'phone' : 'WhatsApp'} number. It should look like 017XXXXXXXX.`);
      const email = text(v.email, 120); if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Refuse('Check the email address.');
      value = { messenger: page, facebook: web(v.facebook, 'Facebook'), instagram: text(v.instagram, 100).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, ''), whatsapp: bdPhone(v.whatsapp), phone: bdPhone(v.phone), email, tiktok: web(v.tiktok, 'TikTok'), youtube: web(v.youtube, 'YouTube') };
    } else if (b.group === 'delivery') {
      value = { inside: amount(v.inside, 'inside Dhaka'), outside: amount(v.outside, 'outside Dhaka'), days_inside: text(v.days_inside, 12), days_outside: text(v.days_outside, 12) };
    } else if (b.group === 'costs') {
      value = { packaging: amount(v.packaging, 'packaging'), courier_inside: amount(v.courier_inside, 'courier inside Dhaka'), courier_outside: amount(v.courier_outside, 'courier outside Dhaka') };
    } else if (b.group === 'shop') {
      const pixel = text(v.pixel, 30).replace(/\D/g, ''); if (text(v.pixel) && !/^\d{8,20}$/.test(pixel)) throw new Refuse('A Meta Pixel ID is a number with about 15 digits.');
      value = { name: need(v.name, 'the shop name', 60), lang: oneOf(v.lang, ['en', 'bn'], 'en'), low_stock: whole(v.low_stock, 'low stock', { max: 1000, empty: 3 }), pixel };
    } else if (b.group === 'front') value = { line_en: text(v.line_en, 120) || DEFAULTS.front.line_en, line_bn: text(v.line_bn, 120) || DEFAULTS.front.line_bn };
    else if (b.group === 'banner') {
      const link = text(v.link, 300); if (link && !/^(\/[\w\-/?=&.#]*|https:\/\/\S+)$/.test(link)) throw new Refuse('The offer link should start with / or https://');
      value = { on: v.on === true, text_en: text(v.text_en, 120), text_bn: text(v.text_bn, 120), link, until: v.until ? day(v.until) : '' };
      if (value.on && !value.text_en && !value.text_bn) throw new Refuse('Write the offer text first.');
    } else if (b.group === 'pages') value = { returns_en: text(v.returns_en, 4000), returns_bn: text(v.returns_bn, 4000), about_en: text(v.about_en, 4000), about_bn: text(v.about_bn, 4000), faq: list(v.faq, 30).map((f) => ({ q_en: text(f.q_en, 200), q_bn: text(f.q_bn, 200), a_en: text(f.a_en, 1500), a_bn: text(f.a_bn, 1500) })).filter((f) => (f.q_en || f.q_bn) && (f.a_en || f.a_bn)) };
    else if (b.group === 'visitors') value = { keep_days: whole(v.keep_days, 'days', { min: 7, max: 365, empty: 90 }) };
    else throw new Refuse('Unknown setting.');
    await rpc('bj_settings_set', { key: b.group, value }); forgetCatalog(); await log(user, `Changed settings: ${b.group}`);
    return { value: { ...now[b.group], ...value } };
  }],

  // ---- security
  'security.load': ['owner', async ({ user }) => ({ ...(await rpc('bj_security')), current: user.session, has_totp: user.has_totp, mail: mailReady() })],
  'activity.list': ['owner', () => rpc('bj_activity', { limit: 200 })],
  'device.remove': ['owner', async ({ user, body: b }) => { await rpc('bj_auth_logout', { id: id(b.id) }); await log(user, 'Logged out a device'); return { ok: true }; }],
  'devices.others': ['owner', async ({ user }) => { await rpc('bj_auth_logout', { others_of: user.session }); await log(user, 'Logged out all other devices'); return { ok: true }; }],
  'password.change': ['helper', async ({ user, body: b }) => {
    const accounts = await rpc('bj_user_hashes'), mine = accounts.find((a) => a.id === user.id);
    if (!(await isPassword(b.now || '', mine.hash))) throw new Refuse('The current password is wrong.', 403);
    goodPassword(b.next); for (const a of accounts) if (await isPassword(b.next, a.hash)) throw new Refuse('Choose a different password.');
    await rpc('bj_user_save', { id: user.id, hash: await hashPassword(b.next), keep: user.session }); await log(user, 'Changed the password and logged out other devices'); return { ok: true };
  }],
  'helper.save': ['owner', async ({ user, body: b }) => {
    const p = { id: b.id ? id(b.id) : '', name: need(b.name, "the helper's name", 40) };
    if (p.id === user.id) throw new Refuse('Change your own password in "Password".');
    if (b.password || !p.id) { goodPassword(b.password); for (const a of await rpc('bj_user_hashes')) if (await isPassword(b.password, a.hash)) throw new Refuse('Choose a different password for this helper.'); p.hash = await hashPassword(b.password); }
    if (typeof b.active === 'boolean') p.active = b.active;
    const r = await rpc('bj_user_save', p); await log(user, `Saved helper ${r.name}`); return r;
  }],
  'helper.delete': ['owner', async ({ user, body: b }) => { await rpc('bj_user_delete', { id: id(b.id) }); await log(user, 'Removed a helper'); return { ok: true }; }],
  'totp.start': ['owner', async ({ user, request }) => { const secret = newSecret(); return { secret, link: `otpauth://totp/${encodeURIComponent(`Banorer Jhuli:${user.name}`)}?secret=${secret}&issuer=${encodeURIComponent('Banorer Jhuli')}`, site: siteUrl(request) }; }],
  'totp.finish': ['owner', async ({ user, body: b }) => {
    if (!/^[A-Z2-7]{32}$/.test(b.secret || '')) throw new Refuse('Start again.');
    if (checkCode(b.secret, b.code) === null) throw new Refuse('Wrong code. Check that the time on your phone is set automatically, then type the newest code.');
    await rpc('bj_user_save', { id: user.id, totp: lock(b.secret, setupCode()) }); await log(user, 'Turned on phone codes'); return { ok: true };
  }],
  'totp.off': ['owner', async ({ user, body: b }) => {
    const mine = (await rpc('bj_user_hashes')).find((a) => a.id === user.id);
    if (!(await isPassword(b.password || '', mine.hash))) throw new Refuse('The password is wrong.', 403);
    await rpc('bj_user_save', { id: user.id, totp: '' }); await log(user, 'Turned off phone codes'); return { ok: true };
  }],
  'mail.test': ['owner', async ({ request }) => { if (!mailReady()) throw new Refuse('Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel first.'); const ok = await sendMail({ subject: 'Test from your shop dashboard', text: `Email alerts work. You will get one like this when a new device logs in to ${siteUrl(request)}/monitor` }); if (!ok) throw new Refuse('Gmail did not accept the message. Check GMAIL_USER and GMAIL_APP_PASSWORD in Vercel.'); return { ok: true }; }],

  // ---- backup, demo
  'backup.key': ['owner', async ({ user, request }) => { const key = `bjb_${randomBytes(32).toString('base64url')}`; await rpc('bj_settings_set', { key: 'backup_key', value: { hash: sha256(key), made_at: new Date().toISOString() } }); await log(user, 'Made a new backup key'); return { key, site: siteUrl(request) }; }],
  'backup.off': ['owner', async ({ user }) => { await rpc('bj_settings_set', { key: 'backup_key', value: {} }); await log(user, 'Turned off automatic backups'); return { ok: true }; }],
  'cleanup.now': ['owner', () => cleanUp()],
  'demo.add': ['owner', async ({ user, body: b }) => { const r = await addDemo({ records: b.records === true, by: user.name }); await log(user, 'Added demo items'); return r; }],
  'demo.clear': ['owner', async ({ user, body: b }) => { await rpc('bj_demo_clear', { only: b.only === 'records' ? 'records' : '', sections: b.sections === true ? 'true' : '' }); forgetCatalog(); await log(user, b.only === 'records' ? 'Removed demo orders and visitors' : 'Removed all demo data'); return { ok: true }; }],
};

/** Puts the demo shop into the database through the same doors your own items use. */
export async function addDemo({ records = false, by = '' } = {}) {
  const editor = await rpc('bj_editor'), sections = new Map(editor.sections.map((s) => [s.slug, s.id])), made = [];
  if (editor.products.some((p) => p.is_demo)) throw new Refuse('Demo items are there already.');
  for (const [i, s] of DEMO_SECTIONS.entries()) if (!sections.has(s.slug)) sections.set(s.slug, (await rpc('bj_section_save', { ...s, sort: i + 1, is_demo: true })).id);
  const since = new Date(Date.now() - 31 * 86400000).toISOString();
  await Promise.all(DEMO_PRODUCTS.map(async (p, i) => {
    const photos = await Promise.all(demoPhotos(p).map(async (f) => ({ id: (await rpc('bj_photo_add', f)).id, colour: f.colour })));
    const variants = demoVariants(p).map((v) => ({ ...v, qty: v.qty + (records ? 3 : 0) }));
    const { section, pic, qty, ...rest } = p;
    const saved = await rpc('bj_product_save', { ...rest, section_id: sections.get(section), colours: demoColours(p), offer_price: p.offer_price ?? '', variants, photos, status: 'live', is_demo: true, sort: i + 1, by, at: since });
    made[i] = { id: saved.id, slug: saved.slug };
  }));
  if (records) {
    const fresh = (await rpc('bj_editor')).products, full = made.map((m) => fresh.find((p) => p.id === m.id)), orders = demoOrders(full), saved = [];
    for (const o of orders) saved.push(await rpc('bj_order_save', o.order)); // one after another, so the order numbers follow the dates
    await Promise.all(orders.map(async (o, i) => {
      if (o.status === 'confirmed') return;
      const sent = new Date(Math.min(Date.now() - 3600000, o.at.getTime() + 86400000 * 0.8)), done = new Date(Math.min(Date.now() - 1800000, o.at.getTime() + 86400000 * o.days));
      if (o.status !== 'packed' && o.status !== 'cancelled') await rpc('bj_order_status', { id: saved[i].id, status: 'shipped', courier: 'Pathao', at: sent.toISOString() });
      if (o.status !== 'shipped') await rpc('bj_order_status', { id: saved[i].id, status: o.status, at: done.toISOString(), return_cost: o.status === 'returned' ? 30 : 0 });
    }).concat(demoMoney().map((m) => rpc('bj_money_save', { ...m, by: 'Demo' }))));
    await rpc('bj_demo_visits', demoVisits(full));
  }
  forgetCatalog();
  return { items: made.length };
}

// ---------------------------------------------------------------- the door

const say = (error) => {
  if (error instanceof Refuse) return json({ error: error.message, ...error.extra }, error.status);
  if (error instanceof DbError) {
    if (error.status >= 500 && error.code !== 'NOT_CONNECTED') console.error('database', error.code, error.info);
    return json({ error: SAY[error.code] || WITH_DEFAULT, code: error.code, detail: error.detail }, error.status);
  }
  if (error?.status) return json({ error: 'That was too much or not readable. Try again.' }, error.status);
  console.error(error);
  return json({ error: WITH_DEFAULT }, 500);
};
const withCookies = (value, set) => { const r = json(value); for (const c of set || []) r.headers.append('set-cookie', c); return r; };

/** What the login page needs to know before anyone is logged in. */
export async function doorState() {
  const db = database();
  if (!db.ready) return { step: 'connect', has_url: Boolean(db.url), has_key: Boolean(db.key) };
  try {
    const state = await rpc('bj_auth_state');
    if (state.has_owner) return { step: 'login' };
    return { step: 'setup', has_code: setupCode().length >= 16 };
  } catch (error) { if (error instanceof DbError) return { step: 'problem', code: error.code, error: SAY[error.code] || WITH_DEFAULT }; throw error; }
}

export async function monitorApi(request, ctx, path) {
  try {
    if (request.method !== 'POST' || !sameOrigin(request)) throw new Refuse('This request was refused.', 403);
    if (path === 'photo') {
      const user = await currentUser(request, ctx);
      if (!user) throw new Refuse('Log in again.', 401, { login: true });
      if (user.role !== 'owner') throw new Refuse('Only the owner can do this.', 403);
      return json(await receivePhoto(request));
    }
    const body = await readJson(request, 400_000), name = String(body.do || '');
    if (name === 'door') { const user = database().ready ? await currentUser(request, ctx).catch(() => null) : null; return json(user ? { step: 'in' } : await doorState()); }
    if (name === 'login') { const r = await login(request, ctx, body); return r.need_code ? json(r) : withCookies({ ok: true }, r.cookies); }
    if (name === 'setup') {
      const r = await setup(request, ctx, body);
      if (body.demo) await addDemo({ records: body.records === true, by: 'Demo' }).catch((error) => console.error('demo', error));
      return withCookies({ ok: true }, r.cookies);
    }
    if (name === 'reset') return withCookies({ ok: true }, (await resetPassword(request, ctx, body)).cookies);
    if (name === 'logout') return withCookies({ ok: true }, (await logout(request)).cookies);

    const user = await currentUser(request, ctx);
    if (!user) throw new Refuse('Log in again.', 401, { login: true });
    const action = Object.hasOwn(actions, name) ? actions[name] : null;
    if (!action) throw new Refuse('Unknown action.', 404);
    if (action[0] === 'owner' && user.role !== 'owner') throw new Refuse('Only the owner can do this.', 403);
    return json(await action[1]({ user, body, request, ctx }) ?? { ok: true });
  } catch (error) { return say(error); }
}
