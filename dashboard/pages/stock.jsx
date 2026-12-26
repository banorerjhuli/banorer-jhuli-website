// How many of each colour and size are left.
import React, { useMemo, useState } from 'react';
import { call, useData } from '../api.js';
import { count, kind, plural, taka, when } from '../format.js';
import { Button, Choices, Empty, Field, Load, Num, PageHead, Photo, Pick, Search, Stat, Taka, Text, Tick, useAct, useApp, Window } from '../ui.jsx';

const REASON = { order: 'Order', return: 'Came back', cancel: 'Order cancelled', edit: 'Order changed', restock: 'New stock', count: 'Counted', damaged: 'Damaged', lost: 'Lost', gift: 'Gift' };

export function Stock() {
  const { owner, settings } = useApp(), of = useData('stock.list'), query = new URLSearchParams(location.search), [q, setQ] = useState(''), [filter, setFilter] = useState(query.get('f') || 'all'), [box, setBox] = useState(null), [history, setHistory] = useState(null);
  const only = query.get('p'), low = (p) => p.low_stock ?? settings.shop.low_stock;
  const all = useMemo(() => (of.data || []).flatMap((p) => p.variants.map((v) => ({ p, v }))), [of.data]);
  const is = { all: () => true, low: ({ p, v }) => v.counted && v.qty > 0 && v.qty <= low(p), out: ({ v }) => v.counted && v.qty <= 0, uncounted: ({ v }) => !v.counted };
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), match = ({ p, v }) => is[filter]({ p, v }) && (!only || filter !== 'all' || q || p.id === only) && words.every((w) => `${p.name} ${p.code} ${p.section} ${v.colour} ${v.size}`.toLowerCase().includes(w));
  const groups = (of.data || []).map((p) => ({ p, rows: p.variants.filter((v) => match({ p, v })) })).filter((g) => g.rows.length), value = all.reduce((s, { p, v }) => s + Math.max(0, v.qty) * (p.buy_cost || 0), 0);
  const lasts = (v) => { if (!v.sold30 || v.qty <= 0) return null; const d = Math.floor(v.qty / (v.sold30 / 30)); return d > 60 ? null : d; };
  return (<>
    <PageHead title="Stock">{owner && <Button icon="download" onClick={() => { location.href = '/api/monitor/export?what=stock'; }}>Excel</Button>}</PageHead>
    <Load of={of}>{() => <>
      <section className="stats"><Stat label="Pieces in stock" value={count(all.reduce((s, { v }) => s + Math.max(0, v.qty), 0))} />{owner && <Stat label="What it cost you" value={taka(value)} />}<Stat label="Running low" value={all.filter(is.low).length} /><Stat label="Sold out" value={all.filter(is.out).length} /></section>
      <div className="tools"><Search value={q} onChange={setQ} placeholder="Name, code, colour or size" /></div>
      <Choices label="Show" value={filter} onChange={setFilter} options={[['all', 'All', all.length], ['low', 'Running low', all.filter(is.low).length], ['out', 'Sold out', all.filter(is.out).length], ['uncounted', 'Not counted yet', all.filter(is.uncounted).length]]} />
      {groups.length === 0 ? <Empty>{all.length === 0 ? 'No items yet. Items you add in Website appear here by themselves.' : 'Nothing here.'}</Empty> : <div className="shelves">{groups.map(({ p, rows }) => <section key={p.id} className="shelf"><header><Photo photo={p.photo} size={52} /><div><h2>{p.name}</h2><p className="soft">{p.code}, {p.section}{p.status !== 'live' && `, ${p.status}`}{owner && `, costs you ${taka(p.buy_cost)}`}</p></div><button type="button" className="text-button" onClick={() => setHistory(p)}>History</button></header>
        <ul>{rows.map((v) => <li key={v.id} className={v.counted && v.qty <= 0 ? 'is-out' : v.counted && v.qty <= low(p) ? 'is-low' : ''}><span>{kind(v.colour, v.size) || 'One kind'}<small>{!v.counted ? 'Not counted yet' : v.sold30 ? `${v.sold30} sold in 30 days${lasts(v) !== null ? `, about ${plural(lasts(v), 'day')} left` : ''}` : 'None sold in 30 days'}</small></span><b>{v.qty}</b><Button small icon="plus" onClick={() => setBox({ p, v, mode: 'add' })}>Add</Button><Button small onClick={() => setBox({ p, v, mode: 'set' })}>Change</Button></li>)}</ul></section>)}</div>}
    </>}</Load>
    {box && <ChangeBox {...box} onClose={() => setBox(null)} onDone={() => { setBox(null); of.reload(); }} />}
    {history && <History p={history} onClose={() => setHistory(null)} />}
  </>);
}

function ChangeBox({ p, v, mode: first, onClose, onDone }) {
  const { owner } = useApp(), [act, busy] = useAct(), [mode, setMode] = useState(first), [f, set] = useState({ qty: first === 'set' ? String(Math.max(0, v.qty)) : '', reason: 'damaged', unit_cost: String(p.buy_cost ?? ''), paid: true, note: '' }), put = (k) => (x) => set((y) => ({ ...y, [k]: x }));
  const n = Number(f.qty || 0), cost = Number(f.unit_cost || 0), after = mode === 'add' ? v.qty + n : mode === 'remove' ? v.qty - n : n;
  const save = async () => { if (await act(() => call('stock.change', { variant_id: v.id, mode, qty: f.qty, reason: mode === 'remove' ? f.reason : '', note: f.note, ...(mode === 'add' && owner ? { unit_cost: f.unit_cost, paid: f.paid } : {}) }), `${p.name}: ${after} in stock`)) onDone(); };
  return <Window title={kind(p.name, v.colour, v.size)} onClose={onClose} foot={<Button kind="main" busy={busy} disabled={f.qty === ''} onClick={save}>Save, {after} in stock</Button>}><form className="form" onSubmit={(e) => { e.preventDefault(); if (f.qty !== '') save(); }}><p>Now {v.qty} in stock.</p><Choices label="What happened" value={mode} onChange={(m) => { setMode(m); put('qty')(m === 'set' ? String(Math.max(0, v.qty)) : ''); }} options={[['add', 'New stock'], ['set', 'I counted'], ['remove', 'Take out']]} />
    <Field label={{ add: 'How many new pieces?', set: 'How many do you count on the shelf?', remove: 'How many to take out?' }[mode]}><Num value={f.qty} onChange={put('qty')} autoFocus /></Field>
    {mode === 'add' && owner && <><Field label="You paid for each piece" hint={p.buy_cost > 0 && cost !== p.buy_cost && cost > 0 ? `It was ${taka(p.buy_cost)}. Your average cost is updated by itself.` : undefined}><Taka value={f.unit_cost} onChange={put('unit_cost')} /></Field>{n > 0 && cost > 0 && <Tick on={f.paid} onChange={put('paid')}>Write {taka(n * cost)} as spent in the money book</Tick>}</>}
    {mode === 'remove' && <Field label="Why"><Pick value={f.reason} onChange={put('reason')} options={[['damaged', 'Damaged'], ['lost', 'Lost'], ['gift', 'Given as a gift']]} /></Field>}<Field label="Note"><Text value={f.note} onChange={put('note')} /></Field></form></Window>;
}

function History({ p, onClose }) {
  const of = useData('stock.history', { product_id: p.id });
  return <Window title={`${p.name}: history`} onClose={onClose} wide><Load of={of}>{(rows) => (rows.length === 0 ? <Empty>Nothing has moved yet.</Empty> : <div className="table-box"><table><thead><tr><th>When</th><th>Which</th><th>What happened</th><th className="r">Change</th><th className="r">Left</th></tr></thead><tbody>{rows.map((m, i) => <tr key={i}><td>{when(m.at)}</td><td>{kind(m.colour, m.size) || 'One kind'}</td><td>{REASON[m.reason] || m.reason}{m.order_no && ` #${m.order_no}`}{(m.note || m.by_name) && <small>{[m.note, m.by_name].filter(Boolean).join(', ')}</small>}</td><td className={`r ${m.delta > 0 ? 'up' : 'down'}`}>{m.delta > 0 ? '+' : '−'}{Math.abs(m.delta)}</td><td className="r">{m.after_qty}</td></tr>)}</tbody></table></div>)}</Load></Window>;
}
