// Who opens the website: IP address, place, device, where they came from and what they looked at.
import React, { useState } from 'react';
import { call, useData } from '../api.js';
import { count, kind, plural, time, when } from '../format.js';
import { Choices, Empty, go, Load, More, PageHead, Period, Search, Stat, usePeriod, Window } from '../ui.jsx';
import { Bars, Columns, dayRows } from '../charts.jsx';
import { Icon } from '../icons.jsx';

const DID = { page: 'Opened', order: 'Tapped the order box', contact: 'Tapped a contact logo', search: 'Searched for', jhuli: 'Put in the jhuli' };
const CHANNEL = { messenger: 'Messenger', whatsapp: 'WhatsApp', instagram: 'Instagram', facebook: 'Facebook', phone: 'Phone', email: 'Email' };

const language = (code) => { try { return code ? new Intl.DisplayNames(['en'], { type: 'language' }).of(code) : 'Unknown'; } catch { return code; } };

export function Visitors() {
  const [period, setPeriod] = usePeriod('week'), range = { from: period.from, to: period.to }, of = useData('visitors.report', range), [q, setQ] = useState(''), [only, setOnly] = useState(''), [open, setOpen] = useState(null), [visitor, setVisitor] = useState('');
  const list = useData('visitors.list', { ...range, q, only, visitor }), one = period.from === period.to, names = (rows) => rows.map((r) => ({ name: r.name, value: r.count }));
  const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(a / b < 0.1 ? 1 : 0)}%` : '0%');
  return (<>
    <PageHead title="Visitors"><Period value={period} onChange={setPeriod} /></PageHead>
    <Load of={of}>{(d) => <>
      <section className="stats"><Stat label="Different visitors" value={count(d.visitors)} delta={d.visitors - d.before.visitors} sub="from the period before" /><Stat label="New visitors" value={count(d.new)} sub={`${count(Math.max(0, d.visitors - d.new))} came back`} /><Stat label="Tapped the order box" value={count(d.clickers)} sub={`${pct(d.clickers, d.visitors)} of visitors`} /><Stat label="Orders you wrote" value={count(d.orders)} sub={d.clickers ? `${pct(d.orders, d.clickers)} of those who tapped` : undefined} /></section>
      <p className="soft">{d.online > 0 && <><i className="dot-live" />{d.online} on the website now. </>}{count(d.pages)} pages opened in {plural(d.visits, 'visit')}. {count(d.all_time)} different visitors since the start.</p>
      {one && d.hours ? <Columns title="Visitors by hour" name="visitors" rows={d.hours.map((h) => ({ key: h.hour, label: `${h.hour % 12 || 12} ${h.hour < 12 ? 'am' : 'pm'}`, value: h.visitors }))} /> : <Columns title="Visitors by day" name="Visitors" partName="Tapped order" rows={dayRows(d.days, (x) => x.visitors, (x) => x.clicks)} />}
      <div className="three"><Bars title="Came from" rows={names(d.sources)} /><Bars title="City" rows={names(d.cities)} /><Bars title="Phone or computer" rows={names(d.devices)} /></div>
      <section><h2>Most viewed items</h2>{d.products.length === 0 ? <p className="soft">Nobody opened an item in this period.</p> : <div className="table-box"><table><thead><tr><th>Item</th><th className="r">Viewed by</th><th className="r">Tapped order</th><th className="r">Rate</th></tr></thead><tbody>{d.products.map((p) => <tr key={p.id}><td>{p.name}<small>{p.code}</small></td><td className="r">{p.views}</td><td className="r">{p.clicks}</td><td className="r">{pct(p.clicks, p.views)}</td></tr>)}</tbody></table></div>}</section>
    </>}</Load>
    <section><h2>Every visit</h2><div className="tools"><Search value={q} onChange={setQ} placeholder="IP, city, device or campaign" /><Choices label="Show" value={only} onChange={setOnly} options={[['', 'All'], ['orders', 'Tapped order']]} /></div>{visitor && <p className="hint">Showing one visitor only. <button type="button" className="text-button" onClick={() => setVisitor('')}>Show everyone</button></p>}
      <Load of={list}>{(d) => (d.rows.length === 0 ? <Empty>No visits in this period.</Empty> : <Visits first={d} args={{ ...range, q, only, visitor }} onOpen={setOpen} />)}</Load>
      <p className="hint">Places come from the IP address, so they are the internet company's city and not a home address. Your own logged-in devices are not counted. IP addresses are deleted after the number of days you choose in <button type="button" className="text-button" onClick={() => go('/monitor/settings/shop')}>Settings</button>.</p></section>
    {open && <Visit id={open} onClose={() => setOpen(null)} onAll={(v) => { setVisitor(v); setOpen(null); }} />}
  </>);
}

function Visits({ first, args, onOpen }) {
  const [extra, setExtra] = useState([]), [busy, setBusy] = useState(false), rows = [...first.rows, ...extra], key = JSON.stringify(args) + first.rows[0]?.id;
  const [was, setWas] = useState(key); if (was !== key) { setWas(key); setExtra([]); }
  const more = async () => { setBusy(true); try { const r = await call('visitors.list', { ...args, offset: rows.length }); setExtra((x) => [...x, ...r.rows]); } finally { setBusy(false); } };
  return <><ul className="lines visits">{rows.map((v) => <li key={v.id}><button type="button" onClick={() => onOpen(v.id)}><Icon name={v.device_type === 'computer' ? 'home' : 'device'} size={20} /><span>{v.city || v.country || 'Unknown place'}<small>{v.device}, {v.browser}</small></span><span className="visits-ip">{v.ip}<small>{v.campaign ? `${v.source}: ${v.campaign}` : v.source}</small></span><span className="visits-when">{when(v.started_at)}<small>{plural(v.pages, 'page')}</small></span>{v.order_clicks > 0 ? <em className="tapped">Tapped order</em> : <em />}</button></li>)}</ul><More shown={rows.length} total={first.total} busy={busy} onMore={more} /></>;
}

function Visit({ id, onClose, onAll }) {
  const of = useData('visitors.get', { id });
  return <Window title="One visit" onClose={onClose} wide><Load of={of}>{(v) => <><dl className="facts"><div><dt>IP address</dt><dd>{v.ip || 'Unknown'}{v.same_ip > 1 && <small>{v.same_ip} different visitors used this IP. Phone companies share one IP between many people.</small>}</dd></div><div><dt>Place</dt><dd>{kind(v.city, v.region !== v.city && v.region, v.country) || 'Unknown'}</dd></div><div><dt>Device</dt><dd>{v.device}<small>{kind(v.os, v.browser, v.screen, v.net && v.net.toUpperCase())}</small></dd></div><div><dt>Came from</dt><dd>{kind(v.source, v.campaign)}{v.referrer && <small>{v.referrer}</small>}</dd></div><div><dt>Language</dt><dd>{language(v.lang)}</dd></div><div><dt>Visits so far</dt><dd>{v.visits_total}{v.visits_total > 1 && <button type="button" className="text-button" onClick={() => onAll(v.visitor)}>Show them all</button>}<small>First seen {when(v.first_seen)}</small></dd></div></dl>
    <h3>What they did</h3><ol className="trail">{v.events.map((e, i) => <li key={i} className={e.kind === 'order' ? 'trail-order' : ''}><time>{time(e.at)}</time><span>{DID[e.kind] || e.kind}{e.kind === 'page' ? ` ${e.product || (e.path === '/' ? 'the front page' : e.path)}` : e.kind === 'search' ? ` “${e.detail}”` : e.kind === 'contact' ? `: ${CHANNEL[e.detail] || e.detail}` : e.product ? `: ${e.product}` : ''}{e.kind === 'order' && e.detail && ` (${CHANNEL[e.detail] || e.detail})`}</span></li>)}</ol></>}</Load></Window>;
}
