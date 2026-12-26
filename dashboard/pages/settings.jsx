// Settings: contact logos, delivery, shop, security, backup and what happened.
import React, { useMemo, useState } from 'react';
import { call, useData } from '../api.js';
import { ago, plural, shortDay, taka, when } from '../format.js';
import { qrCode } from '../qr.js';
import { Button, confirm, copyText, Empty, Field, IconButton, Load, Num, PageHead, Pick, SubTabs, Taka, Text, useAct, useApp, Window } from '../ui.jsx';
import { NewPassword } from './door.jsx';
import { useSetting } from './website.jsx';
import script from '../../tools/google-drive-backup.gs';

const PARTS = [['contact', 'Contact'], ['delivery', 'Delivery and costs'], ['shop', 'Shop'], ['security', 'Security'], ['backup', 'Backup and demo'], ['activity', 'What happened']];

export function Settings({ path }) {
  const { owner } = useApp(), part = path.split('/')[3] || 'contact';
  if (!owner) return <><PageHead title="Settings" /><section className="form"><h2>Your password</h2><Password /></section></>;
  const Part = { contact: Contact, delivery: Delivery, shop: Shop, security: Security, backup: Backup, activity: Activity }[part] || Contact;
  return <><PageHead title="Settings" /><SubTabs label="Kinds of settings" now={part} tabs={PARTS.map(([k, name]) => [k, name, `/monitor/settings/${k}`])} /><Part /></>;
}
const Save = ({ s }) => <Button kind="main" busy={s.busy} disabled={!s.dirty} onClick={() => s.save()}>Save</Button>;

// ---------------------------------------------------------------- contact

function Contact() {
  const { messenger_ok } = useApp(), s = useSetting('contact'), { f, put } = s;
  return <div className="stack">
    <section className="form"><h2>Where the yellow order box goes</h2>{!messenger_ok && <p className="known known-risky"><span>Until you fill this in, the yellow box opens your Facebook page and copies the order text. The customer then has to press “Message” and paste.</span></p>}
      <Field label="Facebook page name or address" hint="Open your page on a computer, copy the address from the top of the browser, and paste it here. A link with “share” in it does not work: open it first, then copy the new address."><Text value={f.messenger} onChange={put('messenger')} placeholder="banorerjhuli" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></Field>{f.messenger && <p className="hint">Test it: <a href={`https://m.me/${encodeURIComponent(f.messenger.replace(/^.*(facebook|fb|m)\.(com|me)\//i, '').replace(/[/?#].*$/, ''))}`} target="_blank" rel="noopener noreferrer">open the inbox link</a>. Your own page's chat should open.</p>}</section>
    <section className="form"><h2>Contact logos</h2><p className="soft">Customers see a logo for each one you fill in. Empty ones stay hidden.</p>
      <Field label="Facebook page link"><Text type="url" value={f.facebook} onChange={put('facebook')} /></Field><div className="row"><Field label="Instagram name" grow><Text value={f.instagram} onChange={put('instagram')} placeholder="banorerjhuli" autoCapitalize="none" /></Field><Field label="Email" grow><Text type="email" value={f.email} onChange={put('email')} /></Field></div>
      <div className="row"><Field label="WhatsApp number" grow hint="Also adds a WhatsApp button under the order box."><Text type="tel" value={f.whatsapp} onChange={put('whatsapp')} placeholder="017XXXXXXXX" /></Field><Field label="Phone number" grow><Text type="tel" value={f.phone} onChange={put('phone')} placeholder="017XXXXXXXX" /></Field></div><div className="row"><Field label="TikTok link" grow><Text type="url" value={f.tiktok} onChange={put('tiktok')} /></Field><Field label="YouTube link" grow><Text type="url" value={f.youtube} onChange={put('youtube')} /></Field></div></section>
    <div className={s.dirty ? 'save-bar-on save-bar' : 'save-bar'}><Save s={s} /></div></div>;
}

// ---------------------------------------------------------------- delivery and costs

function Delivery() {
  const d = useSetting('delivery'), c = useSetting('costs');
  return <div className="stack">
    <section className="form"><h2>Delivery charge for customers</h2><p className="soft">Shown with every item, on the order page and in the order message.</p><div className="row"><Field label="Inside Dhaka"><Taka value={d.f.inside} onChange={d.put('inside')} /></Field><Field label="Outside Dhaka"><Taka value={d.f.outside} onChange={d.put('outside')} /></Field></div><div className="row"><Field label="Days inside Dhaka" hint="Optional, for example 1-2."><Text value={d.f.days_inside} onChange={d.put('days_inside')} maxLength={12} /></Field><Field label="Days outside Dhaka" hint="Optional, for example 3-5."><Text value={d.f.days_outside} onChange={d.put('days_outside')} maxLength={12} /></Field></div><Save s={d} /></section>
    <section className="form"><h2>What an order costs you</h2><p className="soft">Secret. Every new order starts with these numbers, and you can change them in each order. They make your profit right.</p><div className="row"><Field label="Courier, inside Dhaka"><Taka value={c.f.courier_inside} onChange={c.put('courier_inside')} /></Field><Field label="Courier, outside Dhaka"><Taka value={c.f.courier_outside} onChange={c.put('courier_outside')} /></Field><Field label="Packaging for one order"><Taka value={c.f.packaging} onChange={c.put('packaging')} /></Field></div>{(Number(c.f.courier_inside) > Number(d.f.inside) || Number(c.f.courier_outside) > Number(d.f.outside)) && <p className="hint">The courier costs you more than the customer pays, so each order loses {taka(Math.max(Number(c.f.courier_inside) - Number(d.f.inside), Number(c.f.courier_outside) - Number(d.f.outside)))} on delivery.</p>}<Save s={c} /></section></div>;
}

// ---------------------------------------------------------------- shop

function Shop() {
  const s = useSetting('shop'), v = useSetting('visitors'), [act, busy] = useAct();
  return <div className="stack">
    <section className="form"><h2>Shop</h2><div className="row"><Field label="Shop name" grow><Text value={s.f.name} onChange={s.put('name')} /></Field><Field label="First language" hint="Customers can switch at any time."><Pick value={s.f.lang} onChange={s.put('lang')} options={[['en', 'English'], ['bn', 'বাংলা']]} /></Field><Field label="Running low means" hint="Pieces left."><Num value={s.f.low_stock} onChange={s.put('low_stock')} /></Field></div><Field label="Meta Pixel ID" hint="Optional. Lets Facebook show your ads to people who tap the order box. You find it in Meta Events Manager. The privacy page of your shop then mentions it by itself."><Text value={s.f.pixel} onChange={s.put('pixel')} inputMode="numeric" /></Field><Save s={s} /></section>
    <section className="form"><h2>Visitor details</h2><p className="soft">IP addresses and single visits are deleted after this many days. The daily numbers stay for ever. Your privacy page tells visitors the same number.</p><div className="row"><Field label="Keep for (days)"><Num value={v.f.keep_days} onChange={v.put('keep_days')} /></Field></div><div className="line-acts"><Save s={v} /><Button busy={busy} onClick={() => act(() => call('cleanup.now'), 'Old visitor details are deleted')}>Delete old ones now</Button></div></section></div>;
}

// ---------------------------------------------------------------- security

function Password() {
  const [f, set] = useState({ now: '', next: '' }), [act, busy] = useAct();
  return <form onSubmit={async (e) => { e.preventDefault(); if (await act(() => call('password.change', f), 'New password saved. Your other devices are logged out')) set({ now: '', next: '' }); }} className="form form-narrow"><Field label="Current password"><Text type="password" value={f.now} onChange={(now) => set((x) => ({ ...x, now }))} autoComplete="current-password" required /></Field><NewPassword value={f.next} onChange={(next) => set((x) => ({ ...x, next }))} /><Button kind="main" type="submit" busy={busy} disabled={!f.now || f.next.length < 10}>Change password</Button></form>;
}

function Security() {
  const of = useData('security.load'), { refresh, logout } = useApp(), [act, busy] = useAct(), [box, setBox] = useState(null), done = () => { setBox(null); of.reload(); refresh(); };
  return <Load of={of}>{(d) => <div className="stack">
    <section><h2>Devices that are logged in</h2><ul className="lines">{d.devices.map((v) => <li key={v.id} className="flat"><span>{v.device}{v.id === d.current && <em className="flag-vip">This one</em>}<small>{[v.user, v.place, v.ip, `last used ${ago(v.last_at)}`, v.remember ? `remembered until ${shortDay(v.expires_at)}` : ''].filter(Boolean).join(', ')}</small></span>{v.id === d.current ? <Button small onClick={logout}>Log out</Button> : <Button small busy={busy} onClick={() => act(async () => { await call('device.remove', { id: v.id }); await of.reload(); }, 'That device is logged out')}>Log out</Button>}</li>)}</ul>{d.devices.length > 1 && <Button busy={busy} onClick={() => act(async () => { await call('devices.others'); await of.reload(); }, 'All other devices are logged out')}>Log out all other devices</Button>}</section>
    <section className="form"><h2>Phone codes</h2><p className="soft">A 6-digit code from an app on your phone, asked for when a new device logs in. Even if someone learns your password, they stay outside.</p>{d.has_totp ? <div className="line-acts"><span className="ok">Phone codes are on.</span><Button onClick={() => setBox('totp-off')}>Turn off</Button></div> : <Button kind="main" icon="shield" onClick={() => setBox('totp')}>Turn on phone codes</Button>}</section>
    <section className="form"><h2>Email when a new device logs in</h2>{d.mail ? <><p className="ok">Email alerts are on.</p><Button busy={busy} onClick={() => act(() => call('mail.test'), 'Test email sent. Look in your inbox')}>Send a test email</Button></> : <p className="soft">Off. To turn it on, add <code>GMAIL_USER</code> and <code>GMAIL_APP_PASSWORD</code> in Vercel. DEPLOY-GUIDE.md shows how in “Extra 1”.</p>}</section>
    <section className="form"><h2>Helpers</h2><p className="soft">A helper has their own password and sees orders, customers and stock. They never see profit, costs, visitors or this page.</p>{d.users.filter((u) => u.role === 'helper').length > 0 && <ul className="lines">{d.users.filter((u) => u.role === 'helper').map((u) => <li key={u.id} className="flat"><span>{u.name}<small>{u.active ? `Since ${shortDay(u.created_at)}` : 'Locked out'}</small></span><Button small onClick={() => setBox(u)}>Change</Button><Button small busy={busy} onClick={() => act(async () => { await call('helper.save', { id: u.id, name: u.name, active: !u.active }); await of.reload(); }, u.active ? `${u.name} is locked out` : `${u.name} can log in again`)}>{u.active ? 'Lock out' : 'Let in'}</Button><IconButton icon="trash" label={`Remove ${u.name}`} onClick={async () => { if (await confirm({ title: `Remove ${u.name}?`, text: 'They are logged out now and can not come back.', yes: 'Remove', danger: true })) act(async () => { await call('helper.delete', { id: u.id }); await of.reload(); }, `${u.name} is removed`); }} /></li>)}</ul>}<Button icon="plus" onClick={() => setBox({})}>Add a helper</Button></section>
    <section className="form"><h2>Password</h2><Password /></section>
    {d.failed.length > 0 && <section><h2>Wrong passwords lately</h2><ul className="lines">{d.failed.map((x, i) => <li key={i} className="flat"><span>{when(x.at)}<small>{[x.ip, x.place].filter(Boolean).join(', ')}</small></span></li>)}</ul><p className="hint">After 5 wrong tries the door stays locked for 15 minutes.</p></section>}
    {box === 'totp' && <TotpOn onClose={() => setBox(null)} onDone={done} />}{box === 'totp-off' && <TotpOff onClose={() => setBox(null)} onDone={done} />}{box && typeof box === 'object' && <Helper u={box} onClose={() => setBox(null)} onDone={done} />}
  </div>}</Load>;
}

function TotpOn({ onClose, onDone }) {
  const of = useData('totp.start'), [code, setCode] = useState(''), [act, busy] = useAct(), qr = useMemo(() => (of.data ? qrCode(of.data.link) : null), [of.data]);
  return <Window title="Turn on phone codes" onClose={onClose} foot={<Button kind="main" busy={busy} disabled={code.replace(/\D/g, '').length !== 6} onClick={async () => { if (await act(() => call('totp.finish', { secret: of.data.secret, code }), 'Phone codes are on')) onDone(); }}>Turn on</Button>}><Load of={of}>{(d) => <div className="form"><ol className="steps"><li>Install Google Authenticator or Microsoft Authenticator on your phone.</li><li>In the app choose “Add” and scan this picture.</li><li>Type the 6 digits you see.</li></ol><svg className="qr" viewBox={`-4 -4 ${qr.size + 8} ${qr.size + 8}`} role="img" aria-label="QR code for your authenticator app"><rect x="-4" y="-4" width={qr.size + 8} height={qr.size + 8} fill="#fff" /><path d={qr.path} fill="#000" /></svg><p className="hint">On this same phone? Copy the secret and choose “Enter a setup key” in the app. <button type="button" className="text-button" onClick={() => copyText(d.secret, 'Secret copied')}>Copy the secret</button></p><Field label="6-digit code"><Text value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code" maxLength={7} /></Field><p className="hint">Lost your phone? “Forgot password” with your setup code turns this off again.</p></div>}</Load></Window>;
}

function TotpOff({ onClose, onDone }) {
  const [password, set] = useState(''), [act, busy] = useAct();
  return <Window title="Turn off phone codes" onClose={onClose} foot={<Button kind="danger" busy={busy} disabled={!password} onClick={async () => { if (await act(() => call('totp.off', { password }), 'Phone codes are off')) onDone(); }}>Turn off</Button>}><Field label="Your password"><Text type="password" value={password} onChange={set} autoComplete="current-password" /></Field></Window>;
}

function Helper({ u, onClose, onDone }) {
  const [f, set] = useState({ name: u.name || '', password: '' }), [act, busy] = useAct();
  return <Window title={u.id ? `Change ${u.name}` : 'Add a helper'} onClose={onClose} foot={<Button kind="main" busy={busy} disabled={!f.name || (!u.id && f.password.length < 10)} onClick={async () => { if (await act(() => call('helper.save', { id: u.id, name: f.name, password: f.password }), 'Helper saved')) onDone(); }}>Save</Button>}><div className="form"><Field label="Name"><Text value={f.name} onChange={(name) => set((x) => ({ ...x, name }))} /></Field><NewPassword value={f.password} onChange={(password) => set((x) => ({ ...x, password }))} label={u.id ? 'New password, or leave empty' : 'Password for this helper'} /><p className="hint">Tell the helper this password in person. It must be different from yours.</p></div></Window>;
}

// ---------------------------------------------------------------- backup and demo

function Backup() {
  const { site, refresh } = useApp(), of = useData('overview'), [key, setKey] = useState(null), [act, busy] = useAct();
  const code = key ? script.replace('PASTE-YOUR-WEBSITE-ADDRESS', key.site).replace('PASTE-YOUR-BACKUP-KEY', key.key) : '';
  const clear = async (only) => { if (await confirm({ title: only ? 'Remove demo orders and visitors?' : 'Remove all demo data?', text: only ? 'Demo orders, customers, money and visits are deleted. Demo items stay.' : 'Demo items, orders, customers, money and visits are deleted. Everything you added yourself stays.', yes: 'Remove', danger: true })) await act(async () => { await call('demo.clear', only ? { only: 'records' } : {}); await of.reload(); await refresh(); }, 'Demo data removed'); };
  return <Load of={of}>{(o) => <div className="stack">
    <section className="form"><h2>Copy to your Google Drive, every night</h2><p className="soft">A small script in your own Google account saves customers, orders, stock, money and photos to your Drive. It uses very little of your 15 GB.</p>
      <p className={o.backup?.last_at ? 'ok' : 'soft'}>{o.backup?.last_at ? `Last backup: ${when(o.backup.last_at)}, with ${plural(o.backup.orders, 'order')} and ${plural(o.backup.customers, 'customer')}.` : 'No backup yet.'}</p>
      {!key ? <Button kind="main" icon="cloud" busy={busy} onClick={async () => { if (o.backup?.last_at && !(await confirm({ title: 'Make a new script?', text: 'The old script in your Google account stops working. Replace it with the new one.', yes: 'Make a new one' }))) return; const k = await act(() => call('backup.key')); if (k) setKey(k); }}>Make my backup script</Button> : <><ol className="steps"><li>Press “Copy the script”.</li><li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener noreferrer">script.google.com</a> with your business Gmail. A new project opens.</li><li>Delete what is in the box, paste the script, and press the save icon.</li><li>Choose <b>start</b> in the list next to “Debug”, then press <b>Run</b>.</li><li>Google asks for permission. Choose your account. It warns that the app is not verified, because you made it yourself: press “Advanced”, then “Go to project”, then “Allow”.</li><li>Look in Google Drive for the folder “Banorer Jhuli backup”.</li></ol><Button kind="main" icon="copy" onClick={() => copyText(code, 'Script copied')}>Copy the script</Button><p className="hint">The script holds a secret key that can only read backups. Do not share it. This page shows it once.</p></>}</section>
    <section className="form"><h2>Download now</h2><div className="line-acts"><Button icon="download" onClick={() => { location.href = '/api/monitor/export?what=all'; }}>Excel file</Button><Button icon="download" onClick={() => { location.href = '/api/monitor/export?what=backup'; }}>Full backup file</Button></div><p className="hint">The Excel file is for reading. The backup file can rebuild the whole shop: README.md shows how.</p>{o.size > 0 && <p className="hint">Your database uses {Math.ceil(o.size / 1048576)} MB of the free 500 MB.</p>}</section>
    <section className="form"><h2>Demo data</h2>{o.demo_items + o.demo_records > 0 ? <><p className="soft">{o.demo_items > 0 ? `${plural(o.demo_items, 'demo item')} in the shop. A demo item you change and save becomes your own.` : 'Demo orders and visitors are in your numbers.'}</p><div className="line-acts">{o.demo_records > 0 && <Button busy={busy} onClick={() => clear(true)}>Remove demo orders and visitors</Button>}<Button kind="danger" busy={busy} onClick={() => clear(false)}>Remove everything demo</Button></div></> : <><p className="soft">There is no demo data in your shop.</p><Button busy={busy} onClick={() => act(async () => { await call('demo.add', { records: false }); await of.reload(); }, 'Demo items added')}>Put demo items back</Button></>}</section>
    <p className="soft">Website address: {site}</p></div>}</Load>;
}

// ---------------------------------------------------------------- what happened

function Activity() {
  const of = useData('activity.list');
  return <Load of={of}>{(rows) => (rows.length === 0 ? <Empty>Nothing yet.</Empty> : <ul className="lines">{rows.map((a, i) => <li key={i} className="flat"><span>{a.words}<small>{[a.by, when(a.at)].filter(Boolean).join(', ')}</small></span></li>)}</ul>)}</Load>;
}
