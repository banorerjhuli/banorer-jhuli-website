// Orders: write one down once, and stock, customers and money follow.
import React, { useEffect, useRef, useState } from 'react';
import { call, useData } from '../api.js';
import { AREA, bdPhone, kind, plural, priceNow, shortDay, STATUS, taka, today, when } from '../format.js';
import { readMessage } from '../read-message.js';
import { Area, Button, Choices, confirm, copyText, Empty, Field, go, IconButton, Load, More, Num, PageHead, Photo, Pick, Pill, Search, Taka, Text, Tick, toast, useAct, useApp, Window } from '../ui.jsx';
import { Icon } from '../icons.jsx';

const n = (v) => Number(String(v ?? '').replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c))) || 0;
const short = (list) => list.map((s) => `${kind(s.name, s.colour, s.size)}: you have ${s.have}, the order needs ${s.want}`).join('. ');
const COURIERS = ['Pathao', 'Steadfast', 'RedX', 'Paperfly', 'Sundarban', 'SA Paribahan', 'eCourier'];

export function Orders({ path }) {
  const part = path.split('/')[3], query = new URLSearchParams(location.search);
  const [status, setStatus] = useState(query.get('s') || 'all'), [q, setQ] = useState(''), [limit, setLimit] = useState(40), [picked, setPicked] = useState([]), [act, busy] = useAct();
  const of = useData('orders.list', { status, q, limit });
  useEffect(() => setPicked([]), [status, q]);
  const counts = of.data?.counts || {}, all = Object.values(counts).reduce((s, x) => s + x, 0);
  const move = async (to) => {
    const back = to === 'delivered' && !(await confirm({ title: `Mark ${plural(picked.length, 'order')} as delivered?`, text: 'The order money and courier cost go into your money book today.', yes: 'Mark as delivered' }));
    if (back) return; if (await act(() => call('orders.status', { ids: picked, status: to }), `${plural(picked.length, 'order')}: ${STATUS[to].name.toLowerCase()}`)) { setPicked([]); of.reload(); }
  };
  const close = () => go('/monitor/orders');
  const same = picked.length && of.data ? [...new Set(of.data.rows.filter((r) => picked.includes(r.id)).map((r) => r.status))] : [], next = same.length === 1 ? STATUS[same[0]].next : null;
  return (<>
    <PageHead title="Orders"><Button kind="order" icon="plus" onClick={() => go('/monitor/orders/new')}>New order</Button></PageHead>
    <div className="tools"><Search value={q} onChange={setQ} placeholder="Name, phone, order number or item" /></div>
    <Choices label="Status" value={status} onChange={setStatus} options={[['all', 'All', all], ...Object.entries(STATUS).map(([k, s]) => [k, s.name, counts[k] || 0])]} />
    {picked.length > 0 && <div className="picked"><b>{picked.length} chosen</b>{next && <Button small kind="main" busy={busy} onClick={() => move(next)}>{STATUS[same[0]].act}</Button>}<Button small icon="print" onClick={() => window.open(`/monitor/slips?ids=${picked.join(',')}`, '_blank')}>Print slips</Button><button type="button" className="text-button" onClick={() => setPicked([])}>Clear</button></div>}
    <Load of={of}>{(d) => (d.rows.length === 0 ? <Empty action={!q && status === 'all' && <Button kind="order" icon="plus" onClick={() => go('/monitor/orders/new')}>New order</Button>}>{q ? `No order matches “${q}”.` : status === 'all' ? 'No orders yet. When a customer confirms in the chat, write it down here.' : `No orders in “${STATUS[status].name}”.`}</Empty> : <>
      <ul className="orders">{d.rows.map((o) => <li key={o.id} className={picked.includes(o.id) ? 'is-picked' : ''}>
        <input type="checkbox" aria-label={`Choose order ${o.no}`} checked={picked.includes(o.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, o.id] : picked.filter((x) => x !== o.id))} />
        <a href={`/monitor/orders/${o.id}`} onClick={(e) => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); go(`/monitor/orders/${o.id}`); }}>
          <Photo photo={o.items[0]?.photo} size={44} /><span className="orders-who"><b>{o.name}{o.customer?.flag === 'risky' && <em className="flag-risky">Risky</em>}</b><small>#{o.no}, {shortDay(o.placed_at)}{o.phone && `, ${o.phone}`}</small></span>
          <span className="orders-what">{o.items.map((i) => `${i.qty} × ${kind(i.name, i.colour, i.size)}`).join('; ')}</span><Pill status={o.status} /><span className="orders-sum"><b>{taka(o.total)}</b><small>{o.status === 'delivered' ? 'received' : ['returned', 'cancelled'].includes(o.status) ? '' : `collect ${taka(o.due)}`}</small></span></a></li>)}</ul>
      <More shown={d.rows.length} total={d.total} busy={of.loading} onMore={() => setLimit(limit + 40)} /></>)}</Load>
    {part === 'new' && <OrderForm customer={query.get('c')} onClose={close} onSaved={(o) => { of.reload(); go(`/monitor/orders/${o.id}`); }} />}
    {part && part !== 'new' && <OrderView id={part} key={part} onClose={close} onChange={of.reload} />}
  </>);
}

// ---------------------------------------------------------------- one order

function OrderView({ id, onClose, onChange }) {
  const { owner } = useApp(), of = useData('orders.get', { id }), [act, busy] = useAct(), [edit, setEdit] = useState(false), [step, setStep] = useState(null), o = of.data;
  const change = async (status, extra = {}) => {
    try { const v = await act(async () => { try { return await call('orders.status', { id, status, ...extra }); } catch (error) { if (error.code === 'NO_STOCK' && Array.isArray(error.detail)) { if (await confirm({ title: 'Not enough in stock', text: `${short(error.detail)}. Move it anyway?`, yes: 'Move anyway' })) return call('orders.status', { id, status, ...extra, allow_short: true }); return undefined; } throw error; } }); if (v?.id) { of.set(v); onChange(); toast(`Order #${v.no}: ${STATUS[status].name.toLowerCase()}`); } } finally { setStep(null); }
  };
  const remove = async () => { if (await confirm({ title: `Delete order #${o.no}?`, text: o.status === 'delivered' ? 'Its money is removed from your money book. The items stay out of stock.' : 'The items go back into stock. This can not be undone.', yes: 'Delete', danger: true }) && await act(() => call('orders.delete', { id }), `Order #${o.no} deleted`)) { onChange(); onClose(); } };
  if (edit) return <OrderForm order={o} onClose={() => setEdit(false)} onSaved={(v) => { of.set(v); onChange(); setEdit(false); }} />;
  const next = o && STATUS[o.status].next, open = o && ['confirmed', 'packed'].includes(o.status);
  return (
    <Window title={o ? `Order #${o.no}` : 'Order'} onClose={onClose} wide foot={o && <>{next && <Button kind="main" busy={busy} onClick={() => (next === 'shipped' ? setStep('shipped') : change(next))}>{STATUS[o.status].act}</Button>}{open && <Button icon="edit" onClick={() => setEdit(true)}>Change</Button>}<Button icon="print" onClick={() => window.open(`/monitor/slips?ids=${o.id}`, '_blank')}>Slip</Button></>}>
      <Load of={of}>{() => <>
        <div className="order-top"><Pill status={o.status} /><span className="soft">Written {when(o.placed_at)}{o.created_by && ` by ${o.created_by}`}{o.delivered_at && `. Delivered ${shortDay(o.delivered_at)}`}{o.closed_at && `. Closed ${shortDay(o.closed_at)}`}</span></div>
        <div className="two two-tight"><section className="person"><h3>{o.name}{o.customer?.flag === 'vip' && <em className="flag-vip">VIP</em>}{o.customer?.flag === 'risky' && <em className="flag-risky">Risky</em>}</h3>
          {o.phone && <p><a href={`tel:+88${o.phone}`}>{o.phone}</a><IconButton icon="copy" label="Copy phone" onClick={() => copyText(o.phone, 'Phone copied')} /></p>}<p>{o.address || <span className="soft">No address written</span>}{o.address && <IconButton icon="copy" label="Copy address" onClick={() => copyText(`${o.name}\n${o.phone}\n${o.address}`, 'Name, phone and address copied')} />}</p><p className="soft">{AREA[o.area]}{o.customer && `. ${plural(o.customer.orders, 'order')} so far${o.customer.returned > 0 ? `, ${o.customer.returned} returned` : ''}`}</p></section>
          <section><h3>Money</h3><dl className="sums"><div><dt>Items</dt><dd>{taka(o.items_total)}</dd></div>{o.discount > 0 && <div><dt>Discount</dt><dd>−{taka(o.discount)}</dd></div>}<div><dt>Delivery</dt><dd>{taka(o.delivery_charge)}</dd></div>{o.advance > 0 && <div><dt>Paid in advance</dt><dd>−{taka(o.advance)}</dd></div>}<div className="sums-total"><dt>{o.status === 'delivered' ? 'Collected' : 'To collect'}</dt><dd>{taka(o.due)}</dd></div>{owner && !['returned', 'cancelled'].includes(o.status) && <div className="soft"><dt>Profit before ads</dt><dd>{taka(o.total - o.cost_total - o.courier_cost - o.packaging_cost)}</dd></div>}{owner && o.status === 'returned' && <div className="soft"><dt>Lost on this order</dt><dd>{taka(o.courier_cost + o.return_cost + o.packaging_cost + (o.stock_out ? o.cost_total : 0) - o.advance)}</dd></div>}</dl></section></div>
        <ul className="lines items">{o.items.map((i) => <li key={i.id}><Photo photo={i.photo} size={44} /><span>{i.name}<small>{kind(i.colour, i.size, i.code)}</small></span><span className="soft">{i.qty} × {taka(i.price)}</span><b>{taka(i.qty * i.price)}</b></li>)}</ul>
        <OrderNote o={o} onSaved={(v) => { of.set(v); onChange(); }} />
        {(o.source || o.campaign) && <p className="soft">Came from {kind(o.source, o.campaign)}</p>}
        <div className="other-acts">{o.status === 'shipped' && <Button small onClick={() => setStep('returned')}>It came back</Button>}{o.status === 'packed' && <Button small onClick={() => change('confirmed')}>Back to “To pack”</Button>}{o.status === 'shipped' && <Button small onClick={() => change('packed')}>Back to “Packed”</Button>}{o.status === 'delivered' && <><Button small onClick={() => change('shipped')}>Not delivered yet</Button><Button small onClick={() => setStep('returned')}>Customer sent it back</Button></>}{['confirmed', 'packed'].includes(o.status) && <Button small onClick={() => setStep('cancelled')}>Cancel order</Button>}{['returned', 'cancelled'].includes(o.status) && <Button small onClick={() => change('confirmed')}>Open again</Button>}{owner && <Button small icon="trash" onClick={remove}>Delete</Button>}</div>
      </>}</Load>
      {step === 'shipped' && <ShipBox o={o} busy={busy} onClose={() => setStep(null)} onDone={(x) => change('shipped', x)} />}
      {step === 'returned' && <ReturnBox o={o} busy={busy} onClose={() => setStep(null)} onDone={(x) => change('returned', x)} />}
      {step === 'cancelled' && <Window title={`Cancel order #${o.no}?`} onClose={() => setStep(null)} foot={<><Button onClick={() => setStep(null)}>Keep it</Button><Button kind="danger" busy={busy} onClick={() => change('cancelled')}>Cancel order</Button></>}><p>The items go back into stock.{o.advance > 0 && ` The advance of ${taka(o.advance)} is taken out of your money book, because you give it back.`}</p></Window>}
    </Window>
  );
}

function OrderNote({ o, onSaved }) {
  const [f, set] = useState({ note: o.note, courier: o.courier, tracking: o.tracking }), [act, busy] = useAct(), changed = f.note !== o.note || f.courier !== o.courier || f.tracking !== o.tracking;
  useEffect(() => set({ note: o.note, courier: o.courier, tracking: o.tracking }), [o.note, o.courier, o.tracking]);
  return <div className="form"><div className="row"><Field label="Courier"><Text value={f.courier} onChange={(v) => set({ ...f, courier: v })} list="couriers" /></Field><Field label="Tracking code" grow><Text value={f.tracking} onChange={(v) => set({ ...f, tracking: v })} /></Field></div><Field label="Note for yourself and the slip"><Area rows={2} value={f.note} onChange={(v) => set({ ...f, note: v })} /></Field><datalist id="couriers">{COURIERS.map((c) => <option key={c} value={c} />)}</datalist>{changed && <Button small kind="main" busy={busy} onClick={async () => { const v = await act(() => call('orders.note', { id: o.id, ...f }), 'Saved'); if (v) onSaved(v); }}>Save note</Button>}</div>;
}

function ShipBox({ o, busy, onClose, onDone }) {
  const { owner } = useApp(), [f, set] = useState({ courier: o.courier, tracking: o.tracking, courier_cost: String(o.courier_cost ?? '') });
  return <Window title="Give to courier" onClose={onClose} foot={<Button kind="main" busy={busy} onClick={() => onDone(owner ? f : { courier: f.courier, tracking: f.tracking })}>Mark as on the way</Button>}><div className="form"><Field label="Courier"><Text value={f.courier} onChange={(v) => set({ ...f, courier: v })} list="couriers2" /></Field><datalist id="couriers2">{COURIERS.map((c) => <option key={c} value={c} />)}</datalist><Field label="Tracking code"><Text value={f.tracking} onChange={(v) => set({ ...f, tracking: v })} /></Field>{owner && <Field label="What the courier takes from you" hint="Used to work out your profit on this order."><Taka value={f.courier_cost} onChange={(v) => set({ ...f, courier_cost: v })} /></Field>}</div></Window>;
}

function ReturnBox({ o, busy, onClose, onDone }) {
  const { owner } = useApp(), [f, set] = useState({ restock: true, keep_advance: true, return_cost: '' });
  return <Window title="The order came back" onClose={onClose} foot={<Button kind="main" busy={busy} onClick={() => onDone(f)}>Save as returned</Button>}><div className="form"><Tick on={f.restock} onChange={(v) => set({ ...f, restock: v })}>The items are fine, put them back in stock</Tick>{!f.restock && <p className="hint">They count as a loss{owner && ` of ${taka(o.cost_total)}`}.</p>}{o.advance > 0 && <Tick on={f.keep_advance} onChange={(v) => set({ ...f, keep_advance: v })}>I keep the advance of {taka(o.advance)}</Tick>}{owner && <Field label="Extra return charge from the courier" hint={`Besides the normal ${taka(o.courier_cost)}. Leave empty if there is none.`}><Taka value={f.return_cost} onChange={(v) => set({ ...f, return_cost: v })} /></Field>}</div></Window>;
}

// ---------------------------------------------------------------- writing an order

function ItemPicker({ products, onPick, onClose }) {
  const [q, setQ] = useState(''), [open, setOpen] = useState(null), words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = products.filter((p) => words.every((w) => `${p.name} ${p.code} ${p.section} ${p.colours.map((c) => c.name_en).join(' ')}`.toLowerCase().includes(w)));
  const pick = (p) => { const live = p.variants.filter((v) => v.active); if (live.length === 1) onPick(p, live[0]); else setOpen(open === p.id ? null : p.id); };
  return <Window title="Add an item" onClose={onClose} foot={<Button onClick={() => onPick(null, null)}>Something that is not in the shop</Button>}><Search value={q} onChange={setQ} placeholder="Name, code or colour" /><ul className="lines picker">{list.map((p) => <li key={p.id}><button type="button" onClick={() => pick(p)} aria-expanded={open === p.id}><Photo photo={p.photo} size={40} /><span>{p.name}<small>{p.code}, {plural(p.variants.reduce((s, v) => s + Math.max(0, v.qty), 0), 'piece')}</small></span><b>{taka(priceNow(p))}</b></button>{open === p.id && <div className="variants">{p.variants.filter((v) => v.active).map((v) => <button key={v.id} type="button" className={v.qty <= 0 ? 'out' : ''} onClick={() => onPick(p, v)}>{kind(v.colour, v.size) || 'One kind'}<small>{v.qty}</small></button>)}</div>}</li>)}{list.length === 0 && <li className="soft">Nothing matches.</li>}</ul></Window>;
}

let serial = 0;
const toLine = (p, v, qty = 1, price) => ({ key: ++serial, product: p, variant_id: v?.id || '', name: p?.name || '', qty: String(qty), price: String(price ?? (p ? priceNow(p) : '')), cost: '' });

export function OrderForm({ order, customer, onClose, onSaved }) {
  const { owner, settings } = useApp(), stock = useData('stock.list'), ads = useData(owner ? 'ads.report' : 'me', owner ? { from: today(), to: today() } : {}), [act, busy] = useAct();
  const charge = (area) => String(settings.delivery[area]), cost = (area) => String(settings.costs[`courier_${area}`]);
  const [f, setF] = useState(() => (order ? { name: order.name, phone: order.phone, address: order.address, area: order.area, city: '', delivery_charge: String(order.delivery_charge), discount: order.discount ? String(order.discount) : '', advance: order.advance ? String(order.advance) : '', courier_cost: String(order.courier_cost ?? ''), packaging_cost: String(order.packaging_cost ?? ''), source: order.source, campaign: order.campaign, note: order.note, placed_day: '' }
    : { name: '', phone: '', address: '', area: 'inside', city: '', delivery_charge: charge('inside'), discount: '', advance: '', courier_cost: cost('inside'), packaging_cost: String(settings.costs.packaging || ''), source: '', campaign: '', note: '', placed_day: today() }));
  const [lines, setLines] = useState([]), [picker, setPicker] = useState(false), [paste, setPaste] = useState(''), [known, setKnown] = useState(null), touched = useRef(new Set()), ready = useRef(false);
  const put = (k) => (v) => { touched.current.add(k); setF((x) => ({ ...x, [k]: v })); };
  const setArea = (area) => setF((x) => ({ ...x, area, ...(touched.current.has('delivery_charge') ? {} : { delivery_charge: charge(area) }), ...(touched.current.has('courier_cost') ? {} : { courier_cost: cost(area) }) }));
  const products = stock.data || [];

  useEffect(() => {
    if (!stock.data || ready.current) return; ready.current = true;
    if (order) setLines(order.items.map((i) => { const p = stock.data.find((x) => x.id === i.product_id); return { ...toLine(p || null, p?.variants.find((v) => v.id === i.variant_id), i.qty, i.price), variant_id: i.variant_id || '', name: i.name, label: kind(i.colour, i.size), cost: String(i.cost ?? '') }; }));
  }, [stock.data, order]);
  useEffect(() => { if (customer) call('customers.get', { id: customer }).then((c) => { setKnown(c); setF((x) => ({ ...x, name: c.name, phone: c.phone, address: c.address, city: c.city })); setArea(c.area); }).catch(() => {}); }, [customer]); // eslint-disable-line
  useEffect(() => {
    const phone = bdPhone(f.phone); if (!phone || order) { if (!customer) setKnown(null); return undefined; }
    const t = setTimeout(() => call('customers.find', { phone }).then(({ customer: c }) => { setKnown(c); if (c) { setF((x) => ({ ...x, name: x.name || c.name, address: x.address || c.address, city: x.city || c.city })); if (!touched.current.has('area') && !f.address) setArea(c.area); } }).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [f.phone]); // eslint-disable-line

  const fill = (text) => {
    const r = readMessage(text, products.map((p) => ({ ...p, variants: p.variants.filter((v) => v.active) }))); if (!r.name && !r.phone && !r.address && !r.items.length) { toast('Nothing useful found in that text', true); return; }
    setF((x) => ({ ...x, name: r.name || x.name, phone: r.phone || x.phone, address: r.address || x.address, city: r.city || x.city })); if (r.area) setArea(r.area);
    if (r.items.length) setLines(r.items.map((i) => { const v = i.product.variants.find((k) => k.id === i.variant_id); return { ...toLine(i.product, v, i.qty), ask: v ? '' : kind(i.colour, i.size) }; }));
    setPaste(''); toast(`Filled in ${[r.items.length && plural(r.items.length, 'item'), r.name && 'name', r.phone && 'phone', r.address && 'address'].filter(Boolean).join(', ')}`);
  };
  const setLine = (key, change) => setLines((l) => l.map((x) => (x.key === key ? { ...x, ...change } : x)));
  const items = lines.reduce((s, l) => s + n(l.price) * n(l.qty), 0), total = items - n(f.discount) + n(f.delivery_charge), profit = total - lines.reduce((s, l) => s + n(l.qty) * (l.cost !== '' ? n(l.cost) : n(l.product?.buy_cost)), 0) - n(f.courier_cost) - n(f.packaging_cost);
  const save = async (allow_short = false) => {
    const missing = lines.find((l) => l.product && !l.variant_id); if (missing) { toast(`Choose the colour or size of ${missing.name}`, true); return; }
    const v = await act(async () => { try { return await call('orders.save', { ...f, id: order?.id, customer_id: known?.id || order?.customer?.id, items: lines.map((l) => ({ variant_id: l.variant_id, name: l.name, qty: l.qty, price: l.price, cost: l.cost })), allow_short }); } catch (error) { if (error.code === 'NO_STOCK' && Array.isArray(error.detail)) return { short: error.detail }; throw error; } });
    if (v?.short) { if (await confirm({ title: 'Not enough in stock', text: `${short(v.short)}. Save the order anyway? The stock will go below zero until you add more.`, yes: 'Save anyway' })) save(true); return; }
    if (v?.id) { toast(order ? `Order #${v.no} changed` : `Order #${v.no} saved. Stock and customer are updated`); onSaved(v); }
  };
  const campaigns = ads.data?.names || [];
  const leave = async () => { if (!order && (lines.length || f.name) && !(await confirm({ title: 'Leave without saving?', text: 'What you typed for this order will be lost.', yes: 'Leave', danger: true }))) return; onClose(); };
  return (<>
    <Window title={order ? `Change order #${order.no}` : 'New order'} onClose={leave} wide foot={<><div className="foot-sum"><span>To collect</span><b>{taka(total - n(f.advance))}</b>{owner && lines.length > 0 && <small>Profit before ads {taka(profit)}</small>}</div><Button kind="main" busy={busy} disabled={!lines.length || !f.name} onClick={() => save()}>{order ? 'Save changes' : 'Save order'}</Button></>}>
      <Load of={stock}>{() => <div className="form">
        {!order && <section className="paste"><Field label="Paste the customer's message" hint="The message from your website fills in everything by itself. Other messages work too: it looks for a name, phone and address."><Area rows={3} value={paste} onChange={setPaste} onPaste={(e) => { const t = e.clipboardData.getData('text'); if (t.length > 25) { e.preventDefault(); fill(t); } }} placeholder="Copy the message in Messenger, then paste it here" /></Field>{paste.trim() && <Button small kind="main" icon="paste" onClick={() => fill(paste)}>Fill in the order</Button>}</section>}
        <section><h3>Items</h3>{lines.length > 0 && <ul className="lines cart">{lines.map((l) => { const v = l.product?.variants.find((x) => x.id === l.variant_id); return <li key={l.key}>
          {l.product ? <Photo photo={l.product.photo_of[v?.colour] || l.product.photo} size={44} /> : <span className="thumb thumb-none" style={{ width: 44 }} />}
          <div className="cart-what">{l.product ? <><b>{l.product.name}</b><Pick aria-label="Colour and size" value={l.variant_id} onChange={(id) => setLine(l.key, { variant_id: id })} options={[...(l.variant_id ? [] : [['', l.ask ? `${l.ask}: choose` : 'Choose']]), ...l.product.variants.filter((x) => x.active || x.id === l.variant_id).map((x) => [x.id, `${kind(x.colour, x.size) || 'One kind'} (${x.qty} left)`])]} /></> : <Text aria-label="What is it" value={l.name} onChange={(name) => setLine(l.key, { name })} placeholder="What is it?" />}{v && n(l.qty) > v.qty && !order && <small className="down">Only {v.qty} in stock</small>}</div>
          <div className="cart-nums"><label className="mini">Qty<Num value={l.qty} onChange={(qty) => setLine(l.key, { qty })} /></label><label className="mini">Price<Num value={l.price} onChange={(price) => setLine(l.key, { price })} /></label>{owner && !l.product && <label className="mini">Your cost<Num value={l.cost} onChange={(c) => setLine(l.key, { cost: c })} /></label>}</div><IconButton icon="close" label={`Remove ${l.name}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))} /></li>; })}</ul>}<Button icon="plus" onClick={() => setPicker(true)}>Add an item</Button></section>
        <section><h3>Customer</h3><div className="row"><Field label="Phone"><Text type="tel" value={f.phone} onChange={put('phone')} inputMode="tel" autoComplete="off" placeholder="017XXXXXXXX" /></Field><Field label="Name" grow><Text value={f.name} onChange={put('name')} autoComplete="off" /></Field></div>
          {known && <p className={`known${known.flag === 'risky' || known.returned >= 2 ? ' known-risky' : ''}`}><Icon name={known.flag === 'risky' || known.returned >= 2 ? 'alert' : 'customers'} size={18} /><span>{known.name} has {plural(known.orders, 'order')}{known.returned > 0 ? `, ${known.returned} returned` : ''}{known.spent > 0 ? `, ${taka(known.spent)} spent` : ''}.{known.flag === 'risky' ? ' Marked as risky. Ask for an advance.' : known.returned >= 2 ? ' Two or more came back. Ask for an advance.' : ''}{known.note && ` Note: ${known.note}`}</span></p>}
          <Field label="Address"><Area rows={2} value={f.address} onChange={put('address')} /></Field><Choices label="Delivery area" value={f.area} onChange={(a) => { touched.current.add('area'); setArea(a); }} options={[['inside', `Inside Dhaka ${taka(settings.delivery.inside)}`], ['outside', `Outside Dhaka ${taka(settings.delivery.outside)}`]]} /></section>
        <section><h3>Money</h3><div className="row"><Field label="Delivery charge"><Taka value={f.delivery_charge} onChange={put('delivery_charge')} /></Field><Field label="Discount"><Taka value={f.discount} onChange={put('discount')} /></Field><Field label="Paid in advance"><Taka value={f.advance} onChange={put('advance')} /></Field></div>{owner && <div className="row"><Field label="Courier takes from you"><Taka value={f.courier_cost} onChange={put('courier_cost')} /></Field><Field label="Packaging"><Taka value={f.packaging_cost} onChange={put('packaging_cost')} /></Field></div>}</section>
        <section><h3>More</h3><div className="row"><Field label="Came from"><Pick value={f.source} onChange={put('source')} options={[['', 'Not sure'], ...['Facebook', 'Instagram', 'Website', 'Repeat customer', 'Friend', 'Other'].map((x) => [x, x])]} /></Field>{owner && <Field label="Which ad" grow hint="Choose the ad to see its real cost per order."><Text value={f.campaign} onChange={put('campaign')} list="campaigns" /></Field>}{!order && <Field label="Date"><input type="date" value={f.placed_day} max={today()} onChange={(e) => put('placed_day')(e.target.value)} /></Field>}</div><datalist id="campaigns">{campaigns.map((c) => <option key={c} value={c} />)}</datalist><Field label="Note"><Area rows={2} value={f.note} onChange={put('note')} /></Field></section>
      </div>}</Load>
    </Window>
    {picker && <ItemPicker products={products} onClose={() => setPicker(false)} onPick={(p, v) => { setLines((l) => { const same = v && l.find((x) => x.variant_id === v.id); return same ? l.map((x) => (x === same ? { ...x, qty: String(n(x.qty) + 1) } : x)) : [...l, toLine(p, v)]; }); setPicker(false); }} />}
  </>);
}
