// Files you can take out: Excel sheets, packing slips and backups.
import { gzipSync } from 'node:zlib';
import { timingSafeEqual } from 'node:crypto';
import { rpc } from './db.js';
import { withDefaults } from './config.js';
import { today } from './i18n.js';
import { html } from './lib/html.js';
import { json, sha256 } from './lib/http.js';
import { workbook } from './lib/xlsx.js';
import { logo } from './logo.js';
import { asset, FONTS } from './pages/layout.js';

const when = (t) => (t ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', dateStyle: 'short', timeStyle: 'short', hour12: false }).format(new Date(t)).replace(',', '') : '');
const AREA = { inside: 'Inside Dhaka', outside: 'Outside Dhaka' };
const col = (title, width) => ({ title, width });

async function everything(name, args, step = 200) {
  const rows = [];
  for (let offset = 0; offset < 50000; offset += step) { const part = await rpc(name, { ...args, limit: step, offset }); rows.push(...part.rows); if (part.rows.length < step) break; }
  return rows;
}

const SHEETS = {
  async customers() {
    const rows = await everything('bj_customers', { filter: 'all' });
    return { name: 'Customers', columns: [col('Name', 22), col('Phone', 15), col('Second phone', 15), col('Address', 44), col('Area', 14), col('City', 14), col('Orders', 9), col('Delivered', 10), col('Returned', 10), col('Total spent (BDT)', 17), col('Last order', 17), col('Mark', 10), col('Note', 30), col('Added', 17)],
      rows: rows.map((c) => [c.name, c.phone, c.phone2, c.address, AREA[c.area], c.city, c.orders, c.delivered, c.returned, c.spent, when(c.last_order), { vip: 'VIP', risky: 'Risky' }[c.flag] || '', c.note, when(c.created_at)]) };
  },
  async orders() {
    const rows = await everything('bj_orders', { status: 'all' });
    return { name: 'Orders', columns: [col('Order', 9), col('Date', 17), col('Status', 12), col('Name', 22), col('Phone', 15), col('Address', 44), col('Area', 14), col('Items', 50), col('Items total', 12), col('Discount', 10), col('Delivery', 10), col('Total', 10), col('Advance', 10), col('To collect', 11), col('Item cost', 11), col('Courier cost', 12), col('Packaging', 11), col('Profit before ads', 16), col('Courier', 14), col('Tracking', 18), col('Came from', 16), col('Campaign', 18), col('Note', 30)],
      rows: rows.map((o) => [o.no, when(o.placed_at), o.status, o.name, o.phone, o.address, AREA[o.area], o.items.map((i) => `${i.qty} x ${[i.name, i.colour, i.size].filter(Boolean).join(', ')}`).join('; '), o.items_total, o.discount, o.delivery_charge, o.total, o.advance, o.due, o.cost_total, o.courier_cost + o.return_cost, o.packaging_cost, o.status === 'delivered' ? o.total - o.cost_total - o.courier_cost - o.packaging_cost : null, o.courier, o.tracking, o.source, o.campaign, o.note]) };
  },
  async stock() {
    const rows = await rpc('bj_stock');
    return { name: 'Stock', columns: [col('Code', 12), col('Item', 30), col('Section', 14), col('Colour', 16), col('Size', 8), col('In stock', 10), col('Sold in 30 days', 15), col('Buying cost', 12), col('Stock value', 12), col('Selling price', 13)],
      rows: rows.flatMap((p) => p.variants.map((v) => [p.code, p.name, p.section, v.colour, v.size, v.qty, v.sold30, p.buy_cost, Math.max(0, v.qty) * p.buy_cost, p.offer_price ?? p.price])) };
  },
  async money() {
    const rows = await everything('bj_money_list', {}, 1000);
    return { name: 'Money', columns: [col('Date', 12), col('Kind', 10), col('For', 14), col('Amount (BDT)', 14), col('In (+) or out (-)', 16), col('Order', 9), col('Platform', 12), col('Campaign', 18), col('Note', 40), col('Written by', 14)],
      rows: rows.map((m) => [m.day, m.dir === 'in' ? 'Received' : 'Spent', m.category, m.amount, m.dir === 'in' ? m.amount : -m.amount, m.order_no, m.platform, m.campaign, m.note, m.by_name]) };
  },
};

const attach = (bytes, name, type) => new Response(bytes, { headers: { 'content-type': type, 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });

export async function exportFile(what) {
  if (what === 'backup') return attach(await backupBytes(), `banorer-jhuli-backup-${today()}.json.gz`, 'application/gzip');
  const names = what === 'all' ? Object.keys(SHEETS) : Object.hasOwn(SHEETS, what) ? [what] : null;
  if (!names) return null;
  const sheets = []; for (const n of names) sheets.push(await SHEETS[n]());
  return attach(workbook(sheets), `banorer-jhuli-${what}-${today()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

export async function backupBytes() {
  const copy = await rpc('bj_backup');
  await rpc('bj_settings_set', { key: 'backup', value: { last_at: new Date().toISOString(), orders: copy.tables.orders.length, customers: copy.tables.customers.length } });
  return gzipSync(JSON.stringify(copy));
}

/** Called every night by the small script in your Google Drive. */
export async function backupApi(request) {
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!/^bjb_[\w-]{43}$/.test(given)) return json({ error: 'A backup key is needed.' }, 401);
  const saved = (await rpc('bj_settings')).backup_key?.hash || '';
  if (saved.length !== 64 || !timingSafeEqual(Buffer.from(sha256(given)), Buffer.from(saved))) return json({ error: 'This backup key is not valid any more.' }, 401);
  return attach(await backupBytes(), `banorer-jhuli-backup-${today()}.json.gz`, 'application/gzip');
}

export async function slipsPage(ids) {
  const { contact, shop } = withDefaults(await rpc('bj_settings')), orders = [];
  for (const id of ids) { const o = await rpc('bj_order', { id }); if (o) orders.push(o); }
  const money = (n) => `৳${Number(n).toLocaleString('en-IN')}`;
  return html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Packing slips</title><link rel="stylesheet" href="${asset('slips-style.css')}"><link rel="stylesheet" href="${FONTS}"></head>
<body><p class="bar"><button type="button" id="print">Print ${orders.length === 1 ? 'this slip' : `${orders.length} slips`}</button> Four slips fit on one A4 page.</p><main>${orders.map((o) => html`<article class="slip"><header>${logo(shop.name)}<div><b>#${o.no}</b><span>${when(o.placed_at).slice(0, 10)}</span></div></header>
<section class="to"><h2>${o.name}</h2><p class="phone">${o.phone}</p><p>${o.address}</p><p>${AREA[o.area]}</p></section>
<table><tbody>${o.items.map((i) => html`<tr><td>${i.qty} x</td><td>${[i.name, i.colour, i.size].filter(Boolean).join(', ')}</td><td>${money(i.price * i.qty)}</td></tr>`)}${o.discount > 0 ? html`<tr><td></td><td>Discount</td><td>-${money(o.discount)}</td></tr>` : ''}<tr><td></td><td>Delivery</td><td>${money(o.delivery_charge)}</td></tr>${o.advance > 0 ? html`<tr><td></td><td>Paid in advance</td><td>-${money(o.advance)}</td></tr>` : ''}</tbody></table>
<p class="due"><span>Collect</span><b>${money(o.due)}</b></p>${o.note ? html`<p class="slip-note">${o.note}</p>` : ''}<footer>${[contact.phone, contact.email].filter(Boolean).join('   ')}</footer></article>`)}</main><script src="${asset('slips.js')}"></script></body></html>`;
}

