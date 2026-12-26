// First page: today, what needs doing, and what is running low.
import React, { useState } from 'react';
import { call, useData } from '../api.js';
import { ago, kind, longDay, plural, taka, when } from '../format.js';
import { Button, confirm, go, Link, Load, PageHead, Pill, Stat, useAct, useApp } from '../ui.jsx';
import { Columns, dayRows } from '../charts.jsx';
import { Icon } from '../icons.jsx';

function Todo({ o }) {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('bj-todo') === 'off'; } catch { return false; } });
  const backupOld = !o.backup?.last_at || Date.now() - new Date(o.backup.last_at).getTime() > 10 * 86400000;
  const list = [
    o.todo.messenger && ['Add your Facebook page name, so the yellow box opens your inbox', '/monitor/settings/contact'],
    o.demo_items > 0 && ['Replace the demo items with your own', '/monitor/website'],
    o.todo.returns && ['Write your return and exchange rules', '/monitor/website/pages'],
    o.todo.whatsapp && ['Add a WhatsApp or phone number', '/monitor/settings/contact'],
    backupOld && [o.backup?.last_at ? `Last backup was ${ago(o.backup.last_at)}. Check the Google Drive script` : 'Turn on the nightly backup to your Google Drive', '/monitor/settings/backup'],
    o.todo.totp && ['Turn on phone codes, so a stolen password is not enough', '/monitor/settings/security'],
  ].filter(Boolean);
  if (!list.length || hidden) return null;
  return <section className="todo"><header><h2>Before you share the shop</h2><button type="button" className="text-button" onClick={() => { setHidden(true); try { localStorage.setItem('bj-todo', 'off'); } catch { /* private mode */ } }}>Hide</button></header><ul>{list.map(([words, to]) => <li key={to + words}><Link to={to}><i /><span>{words}</span><Icon name="right" size={18} /></Link></li>)}</ul></section>;
}

export function Overview() {
  const { owner, refresh } = useApp(), of = useData('overview'), [act, busy] = useAct();
  const clear = async (only) => {
    const ok = await confirm({ title: only ? 'Remove demo orders and visitors?' : 'Remove all demo data?', text: only ? 'Demo orders, customers, money and visits are deleted. Demo items stay.' : 'Demo items, orders, customers, money and visits are deleted. Everything you added yourself stays.', yes: 'Remove', danger: true });
    if (ok) await act(async () => { await call('demo.clear', only ? { only: 'records' } : {}); await of.reload(); await refresh(); }, 'Demo data removed');
  };
  return (
    <Load of={of}>{(o) => (<>
      <PageHead title="Overview" sub={longDay()}><Button kind="order" icon="plus" onClick={() => go('/monitor/orders/new')}>New order</Button></PageHead>
      {owner && o.demo_records > 0 && <div className="banner"><p><b>These numbers are demo data.</b> Remove them before you write real orders, so your profit is right.</p><div><Button small busy={busy} onClick={() => clear(true)}>Remove demo orders and visitors</Button><Button small busy={busy} onClick={() => clear(false)}>Remove demo items too</Button></div></div>}
      <section className="stats">
        {owner && <Stat label="Visitors today" value={o.today.visitors} sub={`${o.yesterday.visitors} yesterday`} />}
        {owner && <Stat label="Tapped the order box" value={o.today.clicks} sub={`${o.yesterday.clicks} yesterday`} />}
        <Stat label="New orders today" value={o.today.orders} sub={`${o.yesterday.orders} yesterday`} />
        {owner && <Stat label="Ordered today" value={taka(o.today.sales)} sub={`${taka(o.yesterday.sales)} yesterday`} />}
      </section>
      {owner && <Todo o={o} />}
      <div className="two">
        <section><h2>Orders to move</h2><ul className="lines">
          <li><Link to="/monitor/orders?s=confirmed"><span>To pack</span><b>{o.waiting.confirmed}</b></Link></li><li><Link to="/monitor/orders?s=packed"><span>Packed, waiting for courier</span><b>{o.waiting.packed}</b></Link></li>
          <li><Link to="/monitor/orders?s=shipped"><span>On the way{o.waiting.late > 0 && <em className="down"> {o.waiting.late} for more than 6 days</em>}</span><b>{o.waiting.shipped}</b></Link></li></ul></section>
        <section><h2>Running low</h2>{o.low.length === 0 && !o.uncounted ? <p className="soft">Every item has enough stock.</p> : <ul className="lines">{o.low.slice(0, 6).map((v) => <li key={v.product_id + v.colour + v.size}><Link to={`/monitor/stock?p=${v.product_id}`}><span>{v.name}<small>{kind(v.colour, v.size)}</small></span><b className={v.qty <= 0 ? 'down' : ''}>{v.qty <= 0 ? 'Sold out' : v.qty}</b></Link></li>)}{o.uncounted > 0 && <li><Link to="/monitor/stock?f=uncounted"><span>{plural(o.uncounted, 'item')} not counted yet</span><Icon name="right" size={18} /></Link></li>}</ul>}{o.low.length > 6 && <Link className="see" to="/monitor/stock?f=low">See all {o.low.length}</Link>}</section>
      </div>
      {owner && <section className="stats stats-money"><Stat label="Profit this month" value={taka(o.month.profit)} sub={`Earned ${taka(o.month.earned)}, spent ${taka(o.month.spent)}`} big /><Stat label="Money left" value={taka(o.balance)} sub="All money in, minus all money out" big /></section>}
      <div className="two">{owner && <Columns title="Visitors, last 14 days" name="visitors" rows={dayRows(o.days, (d) => d.visitors)} />}<Columns title="Orders, last 14 days" name="orders" rows={dayRows(o.days, (d) => d.orders)} /></div>
      <section><h2>Newest orders</h2>{o.recent.length === 0 ? <p className="soft">No orders yet. When a customer confirms in the chat, press New order.</p> : <ul className="lines">{o.recent.map((r) => <li key={r.id}><Link to={`/monitor/orders/${r.id}`}><span>#{r.no} {r.name}<small>{when(r.placed_at)}</small></span><Pill status={r.status} /><b>{taka(r.total)}</b></Link></li>)}</ul>}</section>
    </>)}</Load>
  );
}
