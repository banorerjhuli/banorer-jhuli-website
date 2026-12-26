// Customer book: saved for good, with order history and a short analysis.
import React, { useEffect, useState } from 'react';
import { call, useData } from '../api.js';
import { AREA, count, plural, shortDay, taka } from '../format.js';
import { Area, Button, Choices, confirm, Empty, Field, go, Link, Load, More, PageHead, Pick, Pill, Search, Stat, Text, toast, useAct, useApp, Window } from '../ui.jsx';
import { Bars } from '../charts.jsx';

const FILTERS = [['all', 'All'], ['repeat', 'Bought twice or more'], ['vip', 'VIP'], ['risky', 'Risky'], ['inside', 'Inside Dhaka'], ['outside', 'Outside Dhaka']];

export function Customers({ path }) {
  const { owner } = useApp(), part = path.split('/')[3], [q, setQ] = useState(''), [filter, setFilter] = useState('all'), [sort, setSort] = useState('recent'), [limit, setLimit] = useState(50), [act, busy] = useAct();
  const of = useData('customers.list', { q, filter, sort, limit }), close = () => go('/monitor/customers');
  const trash = async (what, ids) => { if (what === 'forever' && !(await confirm({ title: 'Delete for good?', text: 'The customer is gone for ever. Old orders keep the name and address.', yes: 'Delete', danger: true }))) return; await act(() => call('customers.trash', { ids, what }), what === 'restore' ? 'Customer is back' : 'Deleted'); of.reload(); };
  return (<>
    <PageHead title="Customers">{owner && <Button icon="download" onClick={() => { location.href = '/api/monitor/export?what=customers'; }}>Excel</Button>}<Button kind="main" icon="plus" onClick={() => go('/monitor/customers/new')}>Add customer</Button></PageHead>
    {owner && filter !== 'trash' && <Insight />}
    <div className="tools"><Search value={q} onChange={setQ} placeholder="Name, phone or address" /><Pick aria-label="Sort" value={sort} onChange={setSort} options={[['recent', 'Newest first'], ['spent', 'Spent the most'], ['orders', 'Most orders'], ['name', 'Name A to Z']]} /></div>
    <Choices label="Show" value={filter} onChange={setFilter} options={owner ? [...FILTERS, ['trash', 'Trash']] : FILTERS} />
    {filter === 'trash' && <p className="hint">Customers in the trash are deleted for good after 30 days.</p>}
    <Load of={of}>{(d) => (d.rows.length === 0 ? <Empty>{q ? `No customer matches “${q}”.` : filter === 'trash' ? 'The trash is empty.' : filter === 'all' ? 'No customers yet. They are saved by themselves when you write an order.' : 'Nobody here yet.'}</Empty> : <><ul className="lines people">{d.rows.map((c) => <li key={c.id}>{filter === 'trash' ? <div className="people-trash"><span>{c.name}<small>{c.phone}</small></span><Button small icon="restore" busy={busy} onClick={() => trash('restore', [c.id])}>Bring back</Button><Button small busy={busy} onClick={() => trash('forever', [c.id])}>Delete for good</Button></div>
      : <Link to={`/monitor/customers/${c.id}`}><span>{c.name}{c.flag === 'vip' && <em className="flag-vip">VIP</em>}{(c.flag === 'risky' || c.returned >= 2) && <em className="flag-risky">Risky</em>}<small>{[c.phone, c.city || AREA[c.area]].filter(Boolean).join(', ')}</small></span><span className="people-count">{plural(c.orders, 'order')}{c.returned > 0 && <small className="down">{c.returned} returned</small>}</span><b>{taka(c.spent)}</b></Link>}</li>)}</ul><More shown={d.rows.length} total={d.total} busy={of.loading} onMore={() => setLimit(limit + 50)} /></>)}</Load>
    {part === 'new' && <CustomerForm onClose={close} onSaved={(c) => { of.reload(); go(`/monitor/customers/${c.id}`); }} />}
    {part && part !== 'new' && <CustomerView key={part} id={part} onClose={close} onChange={of.reload} />}
  </>);
}

function Insight() {
  const of = useData('customers.insight');
  return <Load of={of}>{(d) => (d.total === 0 ? null : <details className="insight" open={window.innerWidth > 900}><summary>What your customers tell you</summary>
    <div className="stats"><Stat label="Customers" value={count(d.total)} sub={`${d.new_this_month} new this month`} /><Stat label="Came back to buy again" value={d.buyers ? `${Math.round((d.repeat / d.buyers) * 100)}%` : '0%'} sub={`${d.repeat} of ${plural(d.buyers, 'buyer')}`} /><Stat label="Average order" value={taka(d.average)} sub="Delivered orders" /><Stat label="Orders sent back" value={d.delivered + d.returned ? `${Math.round((d.returned / (d.delivered + d.returned)) * 100)}%` : '0%'} sub={`${d.returned} of ${d.delivered + d.returned}`} /></div>
    <div className="two"><Bars title="Best customers" rows={d.best.map((b) => ({ key: b.id, name: b.name, value: b.spent }))} show={taka} onPick={(r) => go(`/monitor/customers/${r.key}`)} empty="Nobody has a delivered order yet." /><Bars title="Where they live" rows={d.cities.map((c) => ({ name: c.name, value: c.count }))} /></div>
    {d.sleeping > 0 && <p className="soft">{plural(d.sleeping, 'customer')} bought before but not in the last 60 days. A message with a new offer may bring them back.</p>}</details>)}</Load>;
}

function CustomerView({ id, onClose, onChange }) {
  const { owner } = useApp(), of = useData('customers.get', { id }), [edit, setEdit] = useState(false), [act, busy] = useAct(), c = of.data;
  if (edit) return <CustomerForm customer={c} onClose={() => setEdit(false)} onSaved={() => { of.reload(); onChange(); setEdit(false); }} />;
  return <Window title={c?.name || 'Customer'} onClose={onClose} wide foot={c && <><Button kind="order" icon="plus" onClick={() => go(`/monitor/orders/new?c=${c.id}`)}>New order</Button><Button icon="edit" onClick={() => setEdit(true)}>Change</Button>{owner && <Button icon="trash" busy={busy} onClick={async () => { if (await confirm({ title: `Move ${c.name} to the trash?`, text: 'You can bring this customer back for 30 days. Their orders stay.', yes: 'Move to trash' }) && await act(() => call('customers.trash', { ids: [c.id], what: 'trash' }), 'Moved to trash')) { onChange(); onClose(); } }}>Remove</Button>}</>}>
    <Load of={of}>{() => <><div className="two two-tight"><section className="person"><h3>{c.name}{c.flag === 'vip' && <em className="flag-vip">VIP</em>}{(c.flag === 'risky' || c.returned >= 2) && <em className="flag-risky">Risky</em>}</h3>{c.phone && <p><a href={`tel:+88${c.phone}`}>{c.phone}</a></p>}{c.phone2 && <p>{c.phone2}</p>}<p>{c.address || <span className="soft">No address written</span>}</p><p className="soft">{[c.city, AREA[c.area]].filter(Boolean).join(', ')}</p>{c.profile && <p className="soft">{/^https:\/\//.test(c.profile) ? <a href={c.profile} target="_blank" rel="noopener noreferrer">Facebook profile</a> : c.profile}</p>}{c.note && <p className="note">{c.note}</p>}</section>
      <section><dl className="sums"><div><dt>Orders</dt><dd>{c.orders}</dd></div><div><dt>Delivered</dt><dd>{c.delivered}</dd></div><div><dt>Returned</dt><dd>{c.returned}</dd></div><div className="sums-total"><dt>Spent</dt><dd>{taka(c.spent)}</dd></div></dl></section></div>
      <h3>Orders</h3>{c.list.length === 0 ? <p className="soft">No orders yet.</p> : <ul className="lines">{c.list.map((o) => <li key={o.id}><Link to={`/monitor/orders/${o.id}`}><span>#{o.no}, {shortDay(o.placed_at)}<small>{o.items}</small></span><Pill status={o.status} /><b>{taka(o.total)}</b></Link></li>)}</ul>}</>}</Load>
  </Window>;
}

export function CustomerForm({ customer, onClose, onSaved }) {
  const [f, set] = useState({ name: '', phone: '', phone2: '', address: '', area: 'inside', city: '', profile: '', note: '', flag: '', ...customer }), [act, busy] = useAct(), put = (k) => (v) => set((x) => ({ ...x, [k]: v }));
  useEffect(() => { if (customer) set((x) => ({ ...x, ...customer })); }, [customer]);
  const save = async () => { const c = await act(async () => { try { return await call('customers.save', { ...f, id: customer?.id }); } catch (e) { if (e.code === 'PHONE_EXISTS' && e.detail?.id) return { other: e.detail }; throw e; } }); if (c?.other) { if (await confirm({ title: 'This number is saved already', text: `${c.other.name} has this phone number.`, yes: 'Open that customer', no: 'Go back' })) go(`/monitor/customers/${c.other.id}`); return; } if (c?.id) { toast('Customer saved'); onSaved(c); } };
  return <Window title={customer ? 'Change customer' : 'Add customer'} onClose={onClose} foot={<Button kind="main" busy={busy} disabled={!f.name} onClick={save}>Save customer</Button>}><div className="form">
    <Field label="Name"><Text value={f.name} onChange={put('name')} autoComplete="off" /></Field><div className="row"><Field label="Phone" grow><Text type="tel" value={f.phone} onChange={put('phone')} placeholder="017XXXXXXXX" autoComplete="off" /></Field><Field label="Second phone" grow><Text type="tel" value={f.phone2} onChange={put('phone2')} autoComplete="off" /></Field></div>
    <Field label="Address"><Area value={f.address} onChange={put('address')} /></Field><div className="row"><Field label="Area"><Pick value={f.area} onChange={put('area')} options={Object.entries(AREA)} /></Field><Field label="District or city" grow><Text value={f.city} onChange={put('city')} /></Field></div>
    <Field label="Facebook name or profile link"><Text value={f.profile} onChange={put('profile')} /></Field><Field label="Mark" hint="Risky customers show a warning when you write their next order."><Pick value={f.flag} onChange={put('flag')} options={[['', 'Normal'], ['vip', 'VIP: buys often'], ['risky', 'Risky: fake or returned orders']]} /></Field><Field label="Note"><Area rows={2} value={f.note} onChange={put('note')} /></Field></div></Window>;
}
