// Edit the customer website: items, sections, front page, reviews and pages.
import React, { useEffect, useRef, useState } from 'react';
import { call, useData } from '../api.js';
import { uploadPhoto } from '../photos.js';
import { kind, photoUrl, plural, priceNow, shortDay, taka, today } from '../format.js';
import { Area, Button, Choices, confirm, Empty, Field, go, IconButton, Link, Load, Num, PageHead, Photo, Pick, Search, SubTabs, Switch, Taka, Text, Tick, toast, useAct, useApp, Window } from '../ui.jsx';
import { Icon } from '../icons.jsx';

const PARTS = [['', 'Items'], ['sections', 'Sections'], ['front', 'Front page'], ['reviews', 'Reviews'], ['pages', 'Rules and questions']];

export function Website({ path }) {
  const [, , , part = '', id] = path.split('/'), of = useData('editor.load'), tab = part === 'items' ? '' : part, close = () => go('/monitor/website');
  return (<>
    <PageHead title="Website"><Button icon="external" onClick={() => window.open('/', '_blank')}>Open website</Button>{tab === '' && <Button kind="main" icon="plus" onClick={() => go('/monitor/website/items/new')}>Add item</Button>}</PageHead>
    <SubTabs label="Parts of the website" now={tab} tabs={PARTS.map(([k, name]) => [k, name, `/monitor/website${k && `/${k}`}`])} />
    <Load of={of}>{(d) => <>
      {tab === '' && <Items d={d} reload={of.reload} />}{tab === 'sections' && <Sections d={d} reload={of.reload} />}{tab === 'front' && <Front d={d} reload={of.reload} />}{tab === 'reviews' && <Reviews d={d} reload={of.reload} />}{tab === 'pages' && <Pages />}
      {part === 'items' && id && (id === 'new' || d.products.some((p) => p.id === id) ? <ItemForm key={id} d={d} product={d.products.find((p) => p.id === id)} from={d.products.find((p) => p.id === new URLSearchParams(location.search).get('copy'))} onClose={close} onSaved={of.reload} /> : <Window title="Item" onClose={close}><Empty>This item is not here any more.</Empty></Window>)}
    </>}</Load>
  </>);
}

/** Moves one entry up or down and saves the new order. */
function useOrder(what, rows, reload) {
  const [act, busy] = useAct();
  return [(i, step) => { const ids = rows.map((r) => r.id), [one] = ids.splice(i, 1); ids.splice(i + step, 0, one); return act(async () => { await call('sort', { what, ids }); await reload(); }); }, busy];
}
const Movers = ({ i, last, move, busy, name }) => <span className="movers"><IconButton icon="up" label={`Move ${name} up`} disabled={busy || i === 0} onClick={() => move(i, -1)} /><IconButton icon="down" label={`Move ${name} down`} disabled={busy || i === last} onClick={() => move(i, 1)} /></span>;

// ---------------------------------------------------------------- items

const STATE = { live: 'In the shop', draft: 'Draft', hidden: 'Hidden' };

function Items({ d, reload }) {
  const [q, setQ] = useState(''), [show, setShow] = useState('all'), [sorting, setSorting] = useState(false), [act, busy] = useAct(), words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (p) => (show === 'all' || (show === 'front' ? p.featured : p.status === show)) && words.every((w) => `${p.name_en} ${p.name_bn} ${p.code}`.toLowerCase().includes(w));
  const quick = (body, done) => act(async () => { await call('product.quick', body); await reload(); }, done), n = (k) => d.products.filter((p) => (k === 'front' ? p.featured : p.status === k)).length;
  const remove = async (p) => { if (await confirm({ title: `Remove ${p.name_en}?`, text: 'It leaves the shop now. You can bring it back for 30 days. Old orders keep their details.', yes: 'Remove', danger: true })) quick({ id: p.id, trash: true }, `${p.name_en} is in the trash`); };
  if (!d.sections.length) return <Empty action={<Button kind="main" icon="plus" onClick={() => go('/monitor/website/sections')}>Add a section</Button>}>First make a section, for example Bags. Then add items to it.</Empty>;
  return (<>
    <div className="tools"><Search value={q} onChange={setQ} placeholder="Name or code" /><Button icon={sorting ? 'check' : 'drag'} onClick={() => setSorting(!sorting)}>{sorting ? 'Done' : 'Change order'}</Button></div>
    <Choices label="Show" value={show} onChange={setShow} options={[['all', 'All', d.products.length], ['live', 'In the shop', n('live')], ['front', 'First on front page', n('front')], ['draft', 'Drafts', n('draft')], ['hidden', 'Hidden', n('hidden')]]} />
    {d.sections.map((s) => { const all = d.products.filter((p) => p.section_id === s.id), rows = all.filter(match); if (!rows.length && (q || show !== 'all')) return null;
      return <section key={s.id} className="shelf"><header><div><h2>{s.name_en}{s.hidden && <em className="soft"> (hidden)</em>}</h2></div><Link className="text-button" to={`/monitor/website/items/new?s=${s.id}`}><Icon name="plus" size={17} />Add item</Link></header>
        {rows.length === 0 ? <p className="soft">No items yet.</p> : <SortList sorting={sorting} all={all} rows={rows} reload={reload} render={(p) => <>
          <Link className="ware" to={`/monitor/website/items/${p.id}`}><Photo photo={p.photos[0]} size={56} /><span><b>{p.name_en}</b><small>{p.code}{p.photos.length ? '' : ', no photo'}, {plural(p.variants.reduce((x, v) => x + Math.max(0, v.qty), 0), 'piece')}</small></span><span className="ware-price">{priceNow(p) < Number(p.price) ? <><b className="offer">{taka(priceNow(p))}</b><s>{taka(p.price)}</s></> : <b>{taka(p.price)}</b>}</span></Link>
          {!sorting && <div className="ware-acts">{p.status !== 'live' && <span className={`state state-${p.status}`}>{STATE[p.status]}</span>}{p.is_demo && <span className="state">Demo</span>}<IconButton icon="star" label={p.featured ? 'Shown first on the front page. Tap to change' : 'Show first on the front page'} aria-pressed={p.featured} disabled={busy} onClick={() => quick({ id: p.id, featured: !p.featured }, p.featured ? 'Not shown first any more' : 'Shown first on the front page')} /><IconButton icon={p.status === 'live' ? 'eye' : 'hidden'} label={p.status === 'live' ? 'Hide from the shop' : 'Show in the shop'} disabled={busy} onClick={() => (p.status !== 'live' && !p.photos.length ? toast('Add a photo first', true) : quick({ id: p.id, status: p.status === 'live' ? 'hidden' : 'live' }, p.status === 'live' ? `${p.name_en} is hidden` : `${p.name_en} is in the shop`))} /><IconButton icon="copy" label="Make a similar item" onClick={() => go(`/monitor/website/items/new?copy=${p.id}`)} /><IconButton icon="trash" label="Remove" disabled={busy} onClick={() => remove(p)} /></div>}</>} />}</section>; })}
    {d.trash.length > 0 && <details className="insight"><summary>Trash ({d.trash.length})</summary><ul className="lines">{d.trash.map((p) => <li key={p.id} className="flat"><span>{p.name_en}<small>{p.code}, removed {shortDay(p.deleted_at)}</small></span><Button small icon="restore" busy={busy} onClick={() => quick({ id: p.id, trash: false }, `${p.name_en} is back`)}>Bring back</Button></li>)}</ul><p className="hint">Deleted for good after 30 days.</p></details>}
  </>);
}

function SortList({ sorting, all, rows, reload, render }) {
  const [move, busy] = useOrder('products', all, reload);
  return <ul className="lines wares">{rows.map((p) => { const i = all.indexOf(p); return <li key={p.id} className={p.status === 'live' ? '' : 'is-off'}>{render(p)}{sorting && <Movers i={i} last={all.length - 1} move={move} busy={busy} name={p.name_en} />}</li>; })}</ul>;
}

// ---------------------------------------------------------------- one item

const COMMON = [['Black', 'কালো', '#1b1b1b'], ['White', 'সাদা', '#f4f4f1'], ['Grey', 'ধূসর', '#8b8f92'], ['Navy', 'নেভি ব্লু', '#1f2f4d'], ['Blue', 'নীল', '#2f66ad'], ['Sky', 'আকাশি', '#8fb9d8'], ['Green', 'সবুজ', '#2f6e4a'], ['Olive', 'জলপাই', '#6a6b3c'], ['Red', 'লাল', '#b3261e'], ['Maroon', 'মেরুন', '#6d1f2b'], ['Pink', 'গোলাপি', '#d98a9c'], ['Purple', 'বেগুনি', '#6b4a86'], ['Yellow', 'হলুদ', '#e3b52f'], ['Orange', 'কমলা', '#d9762c'], ['Brown', 'বাদামি', '#6b4630'], ['Khaki', 'খাকি', '#b59b6d'], ['Beige', 'বেইজ', '#d8c8ac'], ['Cream', 'ক্রিম', '#efe4cd']];
const SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
let serial = 0; const key = () => `k${++serial}`;

function nextCode(d, section) {
  const letters = (section?.name_en || 'Item').replace(/[^a-z]/gi, '').slice(0, 1).toUpperCase() || 'I', used = d.products.map((p) => p.code), mine = d.products.filter((p) => p.section_id === section?.id).map((p) => p.code.match(/^([A-Z]+-?)(\d+)$/)).filter(Boolean);
  const head = mine[0]?.[1] || `BJ-${letters}`, size = Math.max(2, ...mine.map((m) => m[2].length)); let n = Math.max(0, ...mine.filter((m) => m[1] === head).map((m) => Number(m[2]))) + 1; while (used.includes(head + String(n).padStart(size, '0'))) n++; return head + String(n).padStart(size, '0');
}

function start(d, p, from) {
  const src = p || from, section = src?.section_id || new URLSearchParams(location.search).get('s') || d.sections[0]?.id, colours = (src?.colours || []).map((c) => ({ ...c, key: key(), was: p ? c.name_en : '' }));
  return {
    section_id: section, code: p?.code || nextCode(d, d.sections.find((s) => s.id === section)), slug: p?.slug || '', name_en: p ? p.name_en : from ? `${from.name_en} copy` : '', name_bn: src?.name_bn || '', about_en: src?.about_en || '', about_bn: src?.about_bn || '', price: src ? String(src.price) : '', offer_price: p?.offer_price ? String(p.offer_price) : '', offer_until: p?.offer_until || '',
    buy_cost: src ? String(src.buy_cost || '') : '', low_stock: p?.low_stock ?? '', featured: Boolean(p?.featured), status: p?.status || 'draft', colours, sizes: src?.sizes || [], photos: (p?.photos || []).map((f) => ({ ...f, c: colours.find((c) => c.name_en === f.colour)?.key || '' })), qty: {},
  };
}

function ItemForm({ d, product, from, onClose, onSaved }) {
  const { settings } = useApp(), [f, setF] = useState(() => start(d, product, from)), [act, busy] = useAct(), [sending, setSending] = useState([]), [dirty, setDirty] = useState(false), [size, setSize] = useState(''), files = useRef(null), code = useRef(false);
  const put = (k) => (v) => { setDirty(true); setF((x) => ({ ...x, [k]: typeof v === 'function' ? v(x[k]) : v })); }, isNew = !product, section = d.sections.find((s) => s.id === f.section_id);
  const now = (c, s) => product?.variants.find((v) => v.colour === (c?.was || (c ? '\u0000' : '')) && v.size === s), cell = (c, s) => `${c?.key || ''}|${s}`;
  const chooseSection = (id) => { setDirty(true); setF((x) => ({ ...x, section_id: id, ...(isNew && !code.current ? { code: nextCode(d, d.sections.find((s) => s.id === id)) } : {}) })); };

  const addFiles = async (picked) => {
    const list = [...picked]; if (!list.length) return; if (f.photos.length + list.length > 30) { toast('One item can have 30 photos', true); return; }
    setDirty(true);
    const wait = list.map((file) => ({ key: key(), url: URL.createObjectURL(file) })); setSending((s) => [...s, ...wait]);
    for (const [i, file] of list.entries()) {
      try { const photo = await uploadPhoto(file); setF((x) => ({ ...x, photos: [...x.photos, { ...photo, c: '' }] })); } catch (error) { toast(error.message, true); }
      URL.revokeObjectURL(wait[i].url); setSending((s) => s.filter((w) => w.key !== wait[i].key));
    }
  };
  const movePhoto = (i, step) => put('photos')((l) => { const c = [...l], [one] = c.splice(i, 1); c.splice(i + step, 0, one); return c; });
  const setColour = (k, change) => put('colours')((l) => l.map((c) => (c.key === k ? { ...c, ...change } : c)));
  const addColour = ([name_en, name_bn, hex]) => put('colours')((l) => [...l, { key: key(), was: '', name_en, name_bn, hex }]);
  const addSize = (s) => { const v = s.trim().toUpperCase(); if (v && !f.sizes.includes(v)) put('sizes')((l) => [...l, v].sort((a, b) => { const x = SIZES.indexOf(a), y = SIZES.indexOf(b); return x < 0 || y < 0 ? 0 : x - y; })); setSize(''); };
  const rows = f.colours.length ? f.colours : [null], cols = f.sizes.length ? f.sizes : [''];

  const save = async (status) => {
    const body = { ...f, id: product?.id, status, colours: f.colours.map(({ name_en, name_bn, hex }) => ({ name_en, name_bn, hex })), renames: f.colours.filter((c) => c.was && c.was !== c.name_en.trim()).map((c) => ({ from: c.was, to: c.name_en.trim() })),
      photos: f.photos.map((p) => ({ id: p.id, colour: f.colours.find((c) => c.key === p.c)?.name_en || '' })), variants: rows.flatMap((c) => cols.map((s) => ({ colour: c?.name_en.trim() || '', size: s, qty: f.qty[cell(c, s)] ?? '' }))) };
    delete body.qty; const r = await act(() => call('product.save', body)); if (!r) return null;
    setDirty(false); await onSaved(); return r;
  };
  const finish = async (status) => { const r = await save(status); if (r) { toast(status === 'live' ? (product?.status === 'live' ? 'Saved. The shop shows it within a minute' : `${f.name_en} is in the shop`) : 'Saved as a draft'); onClose(); } };
  const preview = async () => { const w = window.open('about:blank', '_blank'); const r = dirty || isNew ? await save(product?.status || 'draft') : product; if (!r) { w?.close(); return; } if (w) w.location = `/p/${r.slug}?preview`; if (isNew) { history.replaceState(null, '', `/monitor/website/items/${r.id}`); window.dispatchEvent(new Event('bj-route')); } };
  const leave = async () => { if (dirty && !(await confirm({ title: 'Leave without saving?', text: 'Your changes to this item will be lost.', yes: 'Leave', danger: true }))) return; onClose(); };
  const p = Number(f.price || 0), o = Number(f.offer_price || 0), sell = o && o < p ? o : p, cost = Number(f.buy_cost || 0), live = product?.status === 'live';
  return (
    <Window title={isNew ? 'Add item' : f.name_en || 'Item'} onClose={leave} wide foot={<><Button icon="eye" busy={busy || sending.length > 0} disabled={!f.name_en || !f.price} onClick={preview}>Preview</Button>{!live && <Button busy={busy || sending.length > 0} disabled={!f.name_en || !f.price} onClick={() => finish('draft')}>Save as draft</Button>}<Button kind="main" busy={busy || sending.length > 0} disabled={!f.name_en || !f.price} onClick={() => finish('live')}>{sending.length ? 'Sending photos' : live ? 'Save' : 'Save and show in shop'}</Button></>}>
      <div className="form">
        {product?.is_demo && <p className="known"><Icon name="info" size={18} /><span>This is a demo item. When you save it, it becomes your own item and stays when you remove the demo data.</span></p>}
        <section><h3>Photos</h3><ul className="photos">{f.photos.map((ph, i) => <li key={ph.id}><img src={photoUrl(ph)} alt="" style={{ background: ph.tone }} />{i === 0 && <em>First photo</em>}<div><IconButton icon="left" label="Move earlier" disabled={i === 0} onClick={() => movePhoto(i, -1)} /><IconButton icon="right" label="Move later" disabled={i === f.photos.length - 1} onClick={() => movePhoto(i, 1)} /><IconButton icon="trash" label="Remove photo" onClick={() => put('photos')((l) => l.filter((x) => x.id !== ph.id))} /></div>{f.colours.length > 0 && <Pick aria-label="Which colour is on this photo" value={ph.c} onChange={(c) => put('photos')((l) => l.map((x) => (x.id === ph.id ? { ...x, c } : x)))} options={[['', 'All colours'], ...f.colours.map((c) => [c.key, c.name_en || 'New colour'])]} />}</li>)}{sending.map((s) => <li key={s.key} className="sending"><img src={s.url} alt="" /><em>Sending</em></li>)}<li className="photos-add"><button type="button" onClick={() => files.current.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}><Icon name="image" size={26} /><span>Add photos</span></button><input ref={files} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} /></li></ul><p className="hint">Tall photos look best. Choose the colour under a photo, so it opens when a customer taps that colour.</p></section>
        <section><h3>Name</h3><div className="row"><Field label="Name in English" grow><Text value={f.name_en} onChange={put('name_en')} placeholder="Canvas cross-body bag" /></Field><Field label="Name in Bangla" grow><Text value={f.name_bn} onChange={put('name_bn')} lang="bn" placeholder="ক্যানভাস ক্রস-বডি ব্যাগ" /></Field></div><div className="row"><Field label="Section" grow><Pick value={f.section_id} onChange={chooseSection} options={d.sections.map((s) => [s.id, s.name_en])} /></Field><Field label="Item code" hint="Customers see it in their order message."><Text value={f.code} onChange={(v) => { code.current = true; put('code')(v); }} /></Field></div></section>
        <section><h3>Price</h3><div className="row"><Field label="Price"><Taka value={f.price} onChange={put('price')} /></Field><Field label="Offer price" hint="Leave empty for no offer."><Taka value={f.offer_price} onChange={put('offer_price')} /></Field>{f.offer_price && <Field label="Offer ends after" hint="Empty: until you remove it."><input type="date" value={f.offer_until} min={today()} onChange={(e) => put('offer_until')(e.target.value)} /></Field>}<Field label="You buy it for" hint="Secret. Used for your profit."><Taka value={f.buy_cost} onChange={put('buy_cost')} /></Field></div>{o > 0 && o >= p && <p className="hint bad">The offer price must be lower than the price.</p>}{sell > 0 && cost > 0 && <p className="hint">You keep {taka(sell - cost)} from each piece, before courier, packaging and ads. Customers also see delivery: {taka(settings.delivery.inside)} inside Dhaka, {taka(settings.delivery.outside)} outside.</p>}</section>
        <section><h3>Colours</h3>{f.colours.length > 0 && <ul className="colours">{f.colours.map((c) => <li key={c.key}><input type="color" aria-label={`Colour of ${c.name_en}`} value={c.hex} onChange={(e) => setColour(c.key, { hex: e.target.value })} /><Text aria-label="Colour name in English" value={c.name_en} onChange={(v) => setColour(c.key, { name_en: v })} placeholder="Name" /><Text aria-label="Colour name in Bangla" lang="bn" value={c.name_bn} onChange={(v) => setColour(c.key, { name_bn: v })} placeholder="বাংলা নাম" /><IconButton icon="close" label={`Remove ${c.name_en}`} onClick={() => put('colours')((l) => l.filter((x) => x.key !== c.key))} /></li>)}</ul>}<div className="chips">{COMMON.filter((c) => !f.colours.some((x) => x.name_en.toLowerCase() === c[0].toLowerCase())).map((c) => <button key={c[0]} type="button" onClick={() => addColour(c)}><i style={{ background: c[2] }} />{c[0]}</button>)}<button type="button" onClick={() => addColour(['', '', '#7d8b83'])}><Icon name="plus" size={15} />Other colour</button></div></section>
        <section><h3>Sizes</h3><div className="chips">{[...SIZES, ...f.sizes.filter((s) => !SIZES.includes(s))].map((s) => <button key={s} type="button" aria-pressed={f.sizes.includes(s)} onClick={() => (f.sizes.includes(s) ? put('sizes')((l) => l.filter((x) => x !== s)) : addSize(s))}>{s}</button>)}<span className="chip-input"><Text aria-label="Another size" value={size} onChange={setSize} placeholder="Other" maxLength={16} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSize(size); } }} />{size && <Button small onClick={() => addSize(size)}>Add</Button>}</span></div><p className="hint">No size for bags: choose nothing.</p></section>
        <section><h3>How many you have</h3><div className="table-box"><table className="grid-table"><thead><tr><th />{cols.map((s) => <th key={s}>{s || 'Pieces'}</th>)}</tr></thead><tbody>{rows.map((c, i) => <tr key={c?.key || i}><th>{c ? <><i style={{ background: c.hex }} />{c.name_en || 'New colour'}</> : 'This item'}</th>{cols.map((s) => { const v = now(c, s); return <td key={s}><Num aria-label={`Stock of ${kind(c?.name_en, s) || 'this item'}`} value={f.qty[cell(c, s)] ?? (v ? v.qty : '')} placeholder="0" onChange={(n) => put('qty')((q) => ({ ...q, [cell(c, s)]: n }))} /></td>; })}</tr>)}</tbody></table></div><p className="hint">{isNew ? 'After this, new stock is added on the Stock page.' : 'Only numbers you change here are saved. New deliveries go in on the Stock page, so the cost is counted too.'}</p></section>
        <section><h3>Description</h3><Field label="In English" hint="What it is made of, how big it is, what fits inside. Start a line with - to make a list."><Area rows={5} value={f.about_en} onChange={put('about_en')} /></Field><Field label="In Bangla" hint="Empty: Bangla readers see the English text."><Area rows={5} lang="bn" value={f.about_bn} onChange={put('about_bn')} /></Field></section>
        <section><h3>More</h3><Switch on={f.featured} onChange={put('featured')}>Show first on the front page</Switch><div className="row"><Field label="Tell me when this many are left" hint={`Empty: ${settings.shop.low_stock}, from Settings.`}><Num value={f.low_stock} onChange={put('low_stock')} /></Field><Field label="Web address" grow hint="Made from the name. Do not change it after you share the link in an ad."><Text value={f.slug} onChange={put('slug')} placeholder={f.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'made-from-the-name'} /></Field></div>{section?.size_chart && f.sizes.length > 0 && <p className="hint">The size chart of {section.name_en} is shown with this item.</p>}</section>
      </div>
    </Window>
  );
}

// ---------------------------------------------------------------- sections

function Sections({ d, reload }) {
  const [box, setBox] = useState(null), [move, busy] = useOrder('sections', d.sections, reload), [act, acting] = useAct();
  const remove = async (s) => { if (s.items) { toast(`${s.name_en} still has ${plural(s.items, 'item')}. Move or remove them first`, true); return; } if (await confirm({ title: `Delete the section ${s.name_en}?`, text: 'It disappears from the menu of the shop.', yes: 'Delete', danger: true })) act(async () => { await call('section.delete', { id: s.id }); await reload(); }, 'Section deleted'); };
  return <><p className="soft">Sections are the menu of your shop. Add one when you start to sell something new, for example perfume.</p><ul className="lines">{d.sections.map((s, i) => <li key={s.id} className="flat"><button type="button" className="flat-main" onClick={() => setBox(s)}><span>{s.name_en}{s.name_bn && <> <span lang="bn" className="soft">{s.name_bn}</span></>}<small>{plural(s.items, 'item')}{s.size_chart ? ', size chart' : ''}{s.hidden ? ', hidden' : ''}</small></span></button><Movers i={i} last={d.sections.length - 1} move={move} busy={busy} name={s.name_en} /><IconButton icon="edit" label={`Change ${s.name_en}`} onClick={() => setBox(s)} /><IconButton icon="trash" label={`Delete ${s.name_en}`} disabled={acting} onClick={() => remove(s)} /></li>)}</ul><Button kind="main" icon="plus" onClick={() => setBox({})}>Add section</Button>{box && <SectionForm s={box} onClose={() => setBox(null)} onSaved={() => { setBox(null); reload(); }} />}</>;
}

const CHART = { cols_en: ['Size', 'Chest', 'Length'], cols_bn: ['সাইজ', 'বুক', 'লম্বা'], rows: [['M', '', ''], ['L', '', ''], ['XL', '', '']] };
function SectionForm({ s, onClose, onSaved }) {
  const [f, set] = useState({ name_en: '', name_bn: '', about_en: '', about_bn: '', slug: '', hidden: false, size_chart: null, ...s }), [act, busy] = useAct(), put = (k) => (v) => set((x) => ({ ...x, [k]: v })), c = f.size_chart;
  const chart = (change) => put('size_chart')({ ...c, ...change }), cellAt = (r, i, v) => chart({ rows: c.rows.map((row, k) => (k === r ? row.map((x, j) => (j === i ? v : x)) : row)) });
  return <Window title={s.id ? `Change ${s.name_en}` : 'Add section'} onClose={onClose} wide foot={<Button kind="main" busy={busy} disabled={!f.name_en} onClick={async () => { if (await act(() => call('section.save', f), 'Section saved')) onSaved(); }}>Save section</Button>}><div className="form"><div className="row"><Field label="Name in English" grow><Text value={f.name_en} onChange={put('name_en')} placeholder="Perfumes" /></Field><Field label="Name in Bangla" grow><Text lang="bn" value={f.name_bn} onChange={put('name_bn')} placeholder="পারফিউম" /></Field></div><div className="row"><Field label="One line about it, in English" grow><Text value={f.about_en} onChange={put('about_en')} maxLength={160} /></Field><Field label="In Bangla" grow><Text lang="bn" value={f.about_bn} onChange={put('about_bn')} maxLength={160} /></Field></div>
    <section><h3>Size chart</h3>{!c ? <Button icon="plus" onClick={() => put('size_chart')(CHART)}>Add a size chart</Button> : <><div className="table-box"><table className="grid-table"><thead><tr>{c.cols_en.map((x, i) => <th key={i}><Text aria-label={`Column ${i + 1} in English`} value={x} onChange={(v) => chart({ cols_en: c.cols_en.map((y, k) => (k === i ? v : y)) })} /><Text lang="bn" aria-label={`Column ${i + 1} in Bangla`} value={c.cols_bn[i]} onChange={(v) => chart({ cols_bn: c.cols_en.map((_, k) => (k === i ? v : c.cols_bn[k] || '')) })} /></th>)}<th /></tr></thead><tbody>{c.rows.map((row, r) => <tr key={r}>{c.cols_en.map((_, i) => <td key={i}><Text aria-label={`${row[0]} ${c.cols_en[i]}`} value={row[i]} onChange={(v) => cellAt(r, i, v)} /></td>)}<td><IconButton icon="close" label={`Remove row ${r + 1}`} onClick={() => chart({ rows: c.rows.filter((_, k) => k !== r) })} /></td></tr>)}</tbody></table></div><div className="chips"><button type="button" onClick={() => chart({ rows: [...c.rows, c.cols_en.map(() => '')] })}><Icon name="plus" size={15} />Row</button>{c.cols_en.length < 6 && <button type="button" onClick={() => chart({ cols_en: [...c.cols_en, 'Sleeve'], cols_bn: [...c.cols_bn, 'হাতা'], rows: c.rows.map((r) => [...r, '']) })}><Icon name="plus" size={15} />Column</button>}{c.cols_en.length > 2 && <button type="button" onClick={() => chart({ cols_en: c.cols_en.slice(0, -1), cols_bn: c.cols_bn.slice(0, -1), rows: c.rows.map((r) => r.slice(0, -1)) })}>Remove last column</button>}<button type="button" onClick={() => put('size_chart')(null)}>Remove the chart</button></div><p className="hint">Measure your own hoodies and t-shirts. Write the unit too, for example 40 in.</p></>}</section>
    <Switch on={f.hidden} onChange={put('hidden')}>Hide this section and its items from the shop</Switch></div></Window>;
}

// ---------------------------------------------------------------- front page and offer strip

function useSetting(group) {
  const { settings, refresh } = useApp(), [f, set] = useState(settings[group]), [act, busy] = useAct(), was = JSON.stringify(settings[group]);
  useEffect(() => { set(JSON.parse(was)); }, [was]);
  return { f, put: (k) => (v) => set((x) => ({ ...x, [k]: v })), busy, dirty: JSON.stringify(f) !== was, save: (done = 'Saved. The shop shows it within a minute') => act(async () => { await call('settings.save', { group, value: f }); await refresh(); }, done) };
}
export { useSetting };
const SaveBar = ({ s, children }) => <Button kind="main" busy={s.busy} disabled={!s.dirty} onClick={() => s.save()}>{children || 'Save'}</Button>;

function Front({ d }) {
  const front = useSetting('front'), banner = useSetting('banner'), first = d.products.filter((p) => p.featured && p.status === 'live');
  return <div className="stack">
    <section className="form"><h2>Offer strip</h2><p className="soft">A red line above the whole website. Use it for Eid, winter or a big sale.</p><Switch on={banner.f.on} onChange={banner.put('on')}>Show the offer strip</Switch><div className="row"><Field label="Text in English" grow><Text value={banner.f.text_en} onChange={banner.put('text_en')} maxLength={120} placeholder="Winter offer: 10% off all hoodies" /></Field><Field label="Text in Bangla" grow><Text lang="bn" value={banner.f.text_bn} onChange={banner.put('text_bn')} maxLength={120} /></Field></div><div className="row"><Field label="When tapped, open" grow><Pick value={banner.f.link} onChange={banner.put('link')} options={[['', 'Nothing'], ...d.sections.filter((s) => !s.hidden).map((s) => [`/s/${s.slug}`, `Section: ${s.name_en}`]), ...d.products.filter((p) => p.status === 'live').map((p) => [`/p/${p.slug}`, p.name_en]), ...(banner.f.link && !d.sections.some((s) => `/s/${s.slug}` === banner.f.link) && !d.products.some((p) => `/p/${p.slug}` === banner.f.link) ? [[banner.f.link, banner.f.link]] : [])]} /></Field><Field label="Last day" hint="Shown next to the text. Empty: no end."><input type="date" min={today()} value={banner.f.until} onChange={(e) => banner.put('until')(e.target.value)} /></Field></div><SaveBar s={banner} /></section>
    <section className="form"><h2>Line under the logo</h2><div className="row"><Field label="In English" grow><Text value={front.f.line_en} onChange={front.put('line_en')} maxLength={120} /></Field><Field label="In Bangla" grow><Text lang="bn" value={front.f.line_bn} onChange={front.put('line_bn')} maxLength={120} /></Field></div><SaveBar s={front} /></section>
    <section><h2>Items that jump out of the bag</h2>{first.length ? <ul className="mini-shelf">{first.slice(0, 6).map((p) => <li key={p.id}><Photo photo={p.photos[0]} size={72} /><span>{p.name_en}</span></li>)}</ul> : null}<p className="soft">{first.length ? 'Up to six items with a star come first. If there are fewer, other items in stock fill the shelf.' : 'Tap the star on an item to show it first. Until then, items in stock fill the shelf.'} <Link to="/monitor/website">Go to items</Link></p></section>
  </div>;
}

// ---------------------------------------------------------------- reviews

function Reviews({ d, reload }) {
  const [box, setBox] = useState(null), [act, busy] = useAct(), [move, moving] = useOrder('reviews', d.reviews, reload);
  const remove = async (r) => { if (await confirm({ title: 'Delete this review?', text: `From ${r.name}.`, yes: 'Delete', danger: true })) act(async () => { await call('review.delete', { id: r.id }); await reload(); }, 'Review deleted'); };
  return <><p className="soft">Write what real customers told you in the inbox, after you ask them. New visitors trust real words more than any offer. The section stays hidden until you add the first one.</p><ul className="lines">{d.reviews.map((r, i) => <li key={r.id} className="flat">{r.photo && <Photo photo={r.photo} size={44} />}<button type="button" className="flat-main" onClick={() => setBox(r)}><span>“{r.words}”<small>{kind(r.name, r.place, r.rating && `${r.rating} of 5 stars`, r.hidden && 'hidden')}</small></span></button><Movers i={i} last={d.reviews.length - 1} move={move} busy={moving} name={r.name} /><IconButton icon="trash" label={`Delete the review from ${r.name}`} disabled={busy} onClick={() => remove(r)} /></li>)}</ul><Button kind="main" icon="plus" onClick={() => setBox({})}>Add a review</Button>{box && <ReviewForm d={d} r={box} onClose={() => setBox(null)} onSaved={() => { setBox(null); reload(); }} />}</>;
}

function ReviewForm({ d, r, onClose, onSaved }) {
  const [f, set] = useState({ name: '', place: '', words: '', product_id: '', photo_id: '', hidden: false, ...r, rating: r.rating ? String(r.rating) : r.id ? '' : '5' }), [photo, setPhoto] = useState(r.photo || null), [act, busy] = useAct(), file = useRef(null), put = (k) => (v) => set((x) => ({ ...x, [k]: v }));
  return <Window title={r.id ? 'Change review' : 'Add a review'} onClose={onClose} foot={<Button kind="main" busy={busy} disabled={!f.name || !f.words} onClick={async () => { if (await act(() => call('review.save', { ...f, id: r.id, product_id: f.product_id || '', photo_id: photo?.id || '' }), 'Review saved')) onSaved(); }}>Save review</Button>}><div className="form"><Field label="What the customer said"><Area rows={4} value={f.words} onChange={put('words')} /></Field><div className="row"><Field label="Customer name" grow><Text value={f.name} onChange={put('name')} /></Field><Field label="Place"><Text value={f.place} onChange={put('place')} placeholder="Mirpur, Dhaka" /></Field></div><div className="row"><Field label="Stars"><Pick value={f.rating} onChange={put('rating')} options={[['', 'No stars'], ...[5, 4, 3, 2, 1].map((n) => [String(n), `${n} of 5`])]} /></Field><Field label="About which item" grow><Pick value={f.product_id || ''} onChange={put('product_id')} options={[['', 'The shop'], ...d.products.map((p) => [p.id, p.name_en])]} /></Field></div><div className="photo-one">{photo && <Photo photo={photo} size={72} />}<Button icon="image" busy={busy} onClick={() => file.current.click()}>{photo ? 'Change photo' : 'Add their photo'}</Button>{photo && <Button onClick={() => setPhoto(null)}>Remove</Button>}<input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const x = e.target.files[0]; e.target.value = ''; if (x) act(async () => setPhoto(await uploadPhoto(x))); }} /></div><Tick on={f.hidden} onChange={put('hidden')}>Hide for now</Tick></div></Window>;
}

// ---------------------------------------------------------------- return rules, about, questions

function Pages() {
  const s = useSetting('pages'), faq = s.f.faq || [], setFaq = (i, change) => s.put('faq')(faq.map((q, k) => (k === i ? { ...q, ...change } : q)));
  return <div className="stack">
    <section className="form"><h2>Return and exchange rules</h2><p className="soft">Customers ask this before they order. Say how many days they have, who pays the courier, and what you do when the item is damaged or wrong.</p><Field label="In English"><Area rows={5} value={s.f.returns_en} onChange={s.put('returns_en')} /></Field><Field label="In Bangla"><Area rows={5} lang="bn" value={s.f.returns_bn} onChange={s.put('returns_bn')} /></Field></section>
    <section className="form"><h2>Questions people ask</h2>{faq.map((q, i) => <div className="faq-edit" key={i}><div className="row"><Field label="Question in English" grow><Text value={q.q_en} onChange={(v) => setFaq(i, { q_en: v })} /></Field><Field label="In Bangla" grow><Text lang="bn" value={q.q_bn} onChange={(v) => setFaq(i, { q_bn: v })} /></Field></div><div className="row"><Field label="Answer in English" grow><Area rows={2} value={q.a_en} onChange={(v) => setFaq(i, { a_en: v })} /></Field><Field label="In Bangla" grow><Area rows={2} lang="bn" value={q.a_bn} onChange={(v) => setFaq(i, { a_bn: v })} /></Field></div><Button small icon="trash" onClick={() => s.put('faq')(faq.filter((_, k) => k !== i))}>Remove question</Button></div>)}<Button icon="plus" onClick={() => s.put('faq')([...faq, { q_en: '', q_bn: '', a_en: '', a_bn: '' }])}>Add a question</Button></section>
    <section className="form"><h2>About your shop</h2><p className="soft">Optional. The page appears in the footer when you write something.</p><Field label="In English"><Area rows={5} value={s.f.about_en} onChange={s.put('about_en')} /></Field><Field label="In Bangla"><Area rows={5} lang="bn" value={s.f.about_bn} onChange={s.put('about_bn')} /></Field></section>
    <div className={s.dirty ? 'save-bar-on save-bar' : 'save-bar'}><SaveBar s={s}>Save rules and questions</SaveBar></div>
  </div>;
}
