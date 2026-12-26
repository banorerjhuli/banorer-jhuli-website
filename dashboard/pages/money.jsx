// Money: earned, spent, profit and what is left. Ads: the real cost of every order.
import React, { useState } from 'react';
import { call, useData } from '../api.js';
import { addDays, CATEGORY, count, month, plural, shortDay, taka, today } from '../format.js';
import { Button, Choices, confirm, copyText, Empty, Field, IconButton, Load, More, PageHead, Period, Pick, Stat, Taka, Text, useAct, useApp, usePeriod, Window } from '../ui.jsx';
import { Bars, Columns, dayRows } from '../charts.jsx';

const OUT = ['ads', 'stock', 'packaging', 'courier', 'salary', 'rent', 'phone', 'other', 'owner'], IN = ['other', 'owner', 'opening'];
const NOTES = { stock: 'This lowers “Money left” now. It counts in profit later, when each piece is sold.', packaging: 'This lowers “Money left” now. Profit already counts packaging for every order, from Settings.', owner: 'Money between you and the shop. It does not change the profit.', opening: 'What the shop had before you started this book. Write it once.', ads: 'You also see it on the Ads page.', courier: 'Only for bills that are not part of one order. Order courier costs are added by themselves.' };

export function Money() {
  const [period, setPeriod] = usePeriod('month'), range = { from: period.from, to: period.to }, of = useData('money.report', range), [box, setBox] = useState(null);
  const minus = (label, v, hint) => (v ? <div key={label}><dt>{label}{hint && <small>{hint}</small>}</dt><dd>−{taka(v)}</dd></div> : null);
  return (<>
    <PageHead title="Money"><Period value={period} onChange={setPeriod} /><Button icon="download" onClick={() => { location.href = '/api/monitor/export?what=all'; }}>Excel</Button><Button kind="main" icon="plus" onClick={() => setBox({})}>Write money</Button></PageHead>
    <Load of={of}>{(d) => <>
      <section className="stats"><Stat big label="Profit" value={taka(d.now.profit)} delta={null} sub={`${taka(d.before.profit)} in the period before`} /><Stat big label="Money left" value={taka(d.balance)} sub="All money in, minus all money out" /><Stat label="Coming when delivered" value={taka(d.on_the_way)} sub="From open orders" /><Stat label="Stock on the shelf" value={taka(d.stock_value)} sub="At your buying price" /></section>
      <div className="two">
        <section><h2>How the profit is made</h2><dl className="sums sums-wide"><div><dt>Items sold<small>{plural(d.now.delivered, 'delivered order')}</small></dt><dd>{taka(d.now.sales)}</dd></div>{d.now.delivery_in > 0 && <div><dt>Delivery money from customers</dt><dd>{taka(d.now.delivery_in)}</dd></div>}{d.now.other_in > 0 && <div><dt>Other income</dt><dd>{taka(d.now.other_in)}</dd></div>}<div className="sums-mid"><dt>Earned</dt><dd>{taka(d.now.earned)}</dd></div>
          {minus('What the sold items cost you', d.now.goods)}{minus('Courier', d.now.courier, d.now.returned ? `Includes ${plural(d.now.returned, 'returned order')}` : '')}{minus('Packaging', d.now.packaging)}{minus('Ads', d.now.ads)}{minus('Other costs', d.now.other, 'Salary, rent and so on')}<div className="sums-mid"><dt>Spent</dt><dd>{taka(d.now.spent)}</dd></div><div className="sums-total"><dt>Profit</dt><dd className={d.now.profit < 0 ? 'down' : ''}>{taka(d.now.profit)}</dd></div></dl></section>
        <Columns title="Profit by month" name="profit" rows={d.months.map((m) => ({ key: m.month, label: month(m.month), value: m.profit, more: `Earned ${taka(m.earned)}, spent ${taka(m.spent)}` }))} show={taka} labelAll height={230} />
      </div>
      <div className="two"><section><h2>Profit by item</h2>{d.products.length === 0 ? <p className="soft">No delivered orders in this period.</p> : <div className="table-box"><table><thead><tr><th>Item</th><th className="r">Sold</th><th className="r">Sales</th><th className="r">Profit</th></tr></thead><tbody>{d.products.map((p) => <tr key={p.product_id || p.name}><td>{p.name}<small>{p.code}</small></td><td className="r">{p.qty}</td><td className="r">{taka(p.sales)}</td><td className={`r ${p.profit < 0 ? 'down' : ''}`}>{taka(p.profit)}</td></tr>)}</tbody></table></div>}<p className="hint">Selling price minus buying price. Courier, packaging and ads are not taken off here.</p></section>
        <Bars title="Where the money went" rows={d.spending.map((s) => ({ name: CATEGORY[s.category] || s.category, value: s.amount }))} show={taka} empty="No money went out in this period." /></div>
    </>}</Load>
    <Book range={range} onEdit={setBox} version={of.data} reload={of.reload} />
    {box && <MoneyBox entry={box} onClose={() => setBox(null)} onDone={() => { setBox(null); of.reload(); }} />}
  </>);
}

function Book({ range, onEdit, version, reload }) {
  const [dir, setDir] = useState(''), of = useData('money.list', { ...range, dir }), [extra, setExtra] = useState([]), [act, busy] = useAct(), [seen, setSeen] = useState(null), stamp = JSON.stringify([range, dir]);
  const [last, setLast] = useState(version); if (last !== version) { setLast(version); setExtra([]); of.reload(); }
  if (seen !== stamp) { setSeen(stamp); setExtra([]); }
  const remove = async (m) => { if (await confirm({ title: 'Delete this entry?', text: `${CATEGORY[m.category]}, ${taka(m.amount)} on ${shortDay(m.day)}.`, yes: 'Delete', danger: true }) && await act(() => call('money.delete', { id: m.id }), 'Deleted')) reload(); };
  return <section><h2>Money book</h2><Choices label="Show" value={dir} onChange={setDir} options={[['', 'All'], ['in', 'Came in'], ['out', 'Went out']]} /><Load of={of}>{(d) => { const rows = [...d.rows, ...extra]; return rows.length === 0 ? <Empty>Nothing in this period. Order money is written by itself when you mark an order as delivered.</Empty> : <><ul className="lines book">{rows.map((m) => <li key={m.id}><time>{shortDay(m.day)}</time><span>{CATEGORY[m.category] || m.category}<small>{[m.note, m.campaign && `${m.platform} ${m.campaign}`.trim()].filter(Boolean).join(', ')}</small></span><b className={m.dir === 'in' ? 'up' : ''}>{m.dir === 'in' ? '+' : '−'}{taka(m.amount)}</b>{m.order_id ? <a className="round" href={`/monitor/orders/${m.order_id}`} aria-label={`Order ${m.order_no}`} title="Comes from an order">#{m.order_no}</a> : <span className="book-acts"><IconButton icon="edit" label="Change" onClick={() => onEdit(m)} /><IconButton icon="trash" label="Delete" disabled={busy} onClick={() => remove(m)} /></span>}</li>)}</ul><More shown={rows.length} total={d.total} busy={busy} onMore={() => act(async () => { const r = await call('money.list', { ...range, dir, offset: rows.length }); setExtra((x) => [...x, ...r.rows]); })} /></>; }}</Load></section>;
}

export function MoneyBox({ entry, onClose, onDone, names = [], ads = false }) {
  const [act, busy] = useAct(), [f, set] = useState({ dir: 'out', category: ads ? 'ads' : 'stock', amount: '', day: today(), note: '', platform: 'Facebook', campaign: '', ...entry, ...(entry.amount ? { amount: String(entry.amount) } : {}) }), [usd, setUsd] = useState(''), [rate, setRate] = useState(() => { try { return localStorage.getItem('bj-usd') || '122'; } catch { return '122'; } }), put = (k) => (v) => set((x) => ({ ...x, [k]: v }));
  const convert = (d, r) => { setUsd(d); setRate(r); if (Number(d) && Number(r)) put('amount')(String(Math.round(Number(d) * Number(r)))); try { localStorage.setItem('bj-usd', r); } catch { /* private mode */ } };
  const save = async () => { if (await act(() => call('money.save', { ...f, id: entry.id }), 'Written in the money book')) onDone(); };
  return <Window title={entry.id ? 'Change entry' : ads ? 'Write ad spend' : 'Write money'} onClose={onClose} foot={<Button kind="main" busy={busy} disabled={!f.amount} onClick={save}>Save</Button>}><form className="form" onSubmit={(e) => { e.preventDefault(); if (f.amount) save(); }}>
    {!ads && <><Choices label="Direction" value={f.dir} onChange={(dir) => set((x) => ({ ...x, dir, category: dir === 'in' ? 'other' : 'stock' }))} options={[['out', 'Money went out'], ['in', 'Money came in']]} /><Field label="For what" hint={NOTES[f.category]}><Pick value={f.category} onChange={put('category')} options={(f.dir === 'in' ? IN : OUT).map((c) => [c, c === 'owner' ? (f.dir === 'in' ? 'I put in my own money' : 'I took money for myself') : c === 'other' && f.dir === 'in' ? 'Other income' : CATEGORY[c]])} /></Field></>}
    <div className="row"><Field label="Amount" grow><Taka value={f.amount} onChange={put('amount')} autoFocus /></Field><Field label="Date"><input type="date" value={f.day} max={today()} onChange={(e) => put('day')(e.target.value)} /></Field></div>
    {f.category === 'ads' && f.dir === 'out' && <><div className="row"><Field label="Or in dollars"><Text inputMode="decimal" value={usd} onChange={(v) => convert(v.replace(/[^\d.]/g, ''), rate)} placeholder="$" /></Field><Field label="Taka for one dollar"><Text inputMode="decimal" value={rate} onChange={(v) => convert(usd, v.replace(/[^\d.]/g, ''))} /></Field></div><div className="row"><Field label="Where"><Pick value={f.platform} onChange={put('platform')} options={['Facebook', 'Instagram', 'TikTok', 'Google', 'Other'].map((x) => [x, x])} /></Field><Field label="Ad name" grow hint="Use the same name as in your ad link."><Text value={f.campaign} onChange={put('campaign')} list="adnames" /></Field></div><datalist id="adnames">{names.map((n) => <option key={n} value={n} />)}</datalist></>}
    <Field label="Note"><Text value={f.note} onChange={put('note')} /></Field></form></Window>;
}

export function Ads() {
  const [period, setPeriod] = usePeriod('days30'), range = { from: period.from, to: period.to }, of = useData('ads.report', range), [box, setBox] = useState(null), [maker, setMaker] = useState(false);
  return (<>
    <PageHead title="Ads"><Period value={period} onChange={setPeriod} /><Button icon="link" onClick={() => setMaker(true)}>Make an ad link</Button><Button kind="main" icon="plus" onClick={() => setBox({ day: addDays(today(), -1) })}>Write ad spend</Button></PageHead>
    <Load of={of}>{(d) => <>
      <section className="stats"><Stat big label="Ads cost you per order" value={d.orders && d.spend ? taka(Math.round(d.spend / d.orders)) : '—'} sub={d.orders ? `${taka(d.spend)} for ${plural(d.orders, 'order')}` : 'No orders in this period'} /><Stat label="Spent on ads" value={taka(d.spend)} /><Stat label="Left after ads" value={taka(d.margin - d.spend)} sub="Delivered orders, after item, courier and packaging costs" /></section>
      <div className="two"><Columns title="Spent each day" name="spent" rows={dayRows(d.days, (x) => x.spend)} show={taka} height={170} /><Columns title="Orders each day" name="orders" rows={dayRows(d.days, (x) => x.orders)} height={170} /></div>
      <section><h2>Ad by ad</h2>{d.campaigns.length === 0 ? <Empty>No ads yet. Make an ad link first, use it in your ad, and write here what you spend.</Empty> : <div className="table-box"><table className="table-wide"><thead><tr><th>Ad</th><th className="r">Per order</th><th className="r">Orders</th><th className="r">Spent</th><th className="r">Left after ads</th><th className="r">Visitors</th><th className="r">Tapped order</th></tr></thead><tbody>{d.campaigns.map((c) => <tr key={c.campaign}><td>{c.campaign || 'Without a name'}<small>{c.platform}</small></td><td className="r"><b>{c.orders && c.spend ? taka(Math.round(c.spend / c.orders)) : '—'}</b></td><td className="r">{c.orders}</td><td className="r">{taka(c.spend)}</td><td className={`r ${c.margin - c.spend < 0 ? 'down' : ''}`}>{taka(c.margin - c.spend)}</td><td className="r">{count(c.visitors)}</td><td className="r">{count(c.clicks)}</td></tr>)}</tbody></table></div>}<p className="hint">Visitors are counted only when the ad uses a link from “Make an ad link”. Orders are counted when you choose the ad while writing the order.</p></section>
    </>}</Load>
    {box && <MoneyBox entry={box} ads names={of.data?.names} onClose={() => setBox(null)} onDone={() => { setBox(null); of.reload(); }} />}
    {maker && <LinkMaker names={of.data?.names || []} onClose={() => setMaker(false)} />}
  </>);
}

function LinkMaker({ names, onClose }) {
  const { site } = useApp(), stock = useData('stock.list'), [f, set] = useState({ to: '', where: 'facebook', name: '' }), put = (k) => (v) => set((x) => ({ ...x, [k]: v }));
  const editor = useData('editor.load'), slug = (id) => editor.data?.products.find((p) => p.id === id)?.slug, path = f.to ? `/p/${slug(f.to) || ''}` : '/';
  const link = `${site}${path}?utm_source=${f.where}&utm_medium=ad&utm_campaign=${encodeURIComponent(f.name.trim() || 'my-ad').replace(/%20/g, '+')}`;
  return <Window title="Make an ad link" onClose={onClose} foot={<Button kind="main" icon="copy" disabled={!f.name.trim()} onClick={() => copyText(link, 'Link copied')}>Copy link</Button>}><div className="form"><Field label="Where should the ad take people?"><Pick value={f.to} onChange={put('to')} options={[['', 'Front page'], ...(stock.data || []).filter((p) => p.status === 'live').map((p) => [p.id, p.name])]} /></Field><Field label="Where does the ad run?"><Pick value={f.where} onChange={put('where')} options={[['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['google', 'Google']]} /></Field><Field label="Ad name" hint="Give every ad its own name, for example: Eid bags."><Text value={f.name} onChange={put('name')} list="adnames2" /></Field><datalist id="adnames2">{names.map((n) => <option key={n} value={n} />)}</datalist><p className="code-line">{link}</p><p className="hint">In Meta Ads Manager choose “Website” as the destination and paste this link.</p></div></Window>;
}
