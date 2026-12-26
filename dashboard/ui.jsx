// Buttons, fields, windows and small helpers shared by every dashboard page.
import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './icons.jsx';
import { addDays, photoUrl, STATUS, today } from './format.js';

export const App = createContext(null);
export const useApp = () => useContext(App);

// ---------------------------------------------------------------- moving between pages
export function go(path) { if (path === location.pathname + location.search) return; history.pushState(null, '', path); window.dispatchEvent(new Event('bj-route')); window.scrollTo(0, 0); }
export const Link = ({ to, children, ...rest }) => <a href={to} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to); }} {...rest}>{children}</a>;

export function SubTabs({ label, tabs, now }) {
  const nav = useRef(null);
  useEffect(() => { const n = nav.current, a = n.querySelector('[aria-current]'); if (a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [now]);
  return <nav className="subtabs" aria-label={label} ref={nav}>{tabs.map(([k, name, to]) => <Link key={k} to={to} aria-current={now === k ? 'page' : undefined}>{name}</Link>)}</nav>;
}

// ---------------------------------------------------------------- short messages at the bottom
let say = () => {};
export const toast = (words, bad = false) => say({ words, bad, id: Date.now() });
export function Toasts() {
  const [note, set] = useState(null); say = set;
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => set(null), note.bad ? 6500 : 3200); return () => clearTimeout(t); }, [note]);
  return <div className={`toast${note?.bad ? ' toast-bad' : ''}`} role="status" aria-live="polite" hidden={!note}>{note && <><Icon name={note.bad ? 'alert' : 'check'} /><span>{note.words}</span></>}</div>;
}

/** Runs something and tells what happened. */
export function useAct() {
  const [busy, set] = useState(false);
  const act = async (job, done) => {
    if (busy) return undefined; set(true);
    try { const value = await job(); if (done) toast(done); return value === undefined ? true : value; } catch (error) { toast(error.message, true); return undefined; } finally { set(false); }
  };
  return [act, busy];
}

// ---------------------------------------------------------------- windows
export function Window({ title, onClose, children, wide = false, foot }) {
  const box = useRef(null), id = useId();
  useEffect(() => { const d = box.current; if (!d.open) d.showModal(); document.documentElement.classList.add('still'); return () => { if (!document.querySelector('dialog[open]:not(.closing)')) document.documentElement.classList.remove('still'); }; }, []);
  useEffect(() => () => { setTimeout(() => { if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('still'); }, 0); }, []);
  return (
    <dialog ref={box} className={`window${wide ? ' window-wide' : ''}`} aria-labelledby={id} onCancel={(e) => { if (e.target !== box.current) return; e.preventDefault(); onClose(); }} onMouseDown={(e) => { if (e.target === box.current) box.current.dataset.out = '1'; else delete box.current.dataset.out; }} onClick={(e) => { if (e.target === box.current && box.current.dataset.out) onClose(); }}>
      <div className="window-in">
        <header><h2 id={id}>{title}</h2><button type="button" className="round" onClick={onClose} aria-label="Close"><Icon name="close" /></button></header>
        <div className="window-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </dialog>
  );
}

let ask = null;
export const confirm = (question) => new Promise((ok) => { ask({ ...question, ok }); });
export function Confirms() {
  const [q, set] = useState(null); ask = set;
  if (!q) return null;
  const end = (v) => { set(null); q.ok(v); };
  return <Window title={q.title} onClose={() => end(false)} foot={<><Button onClick={() => end(false)}>{q.no || 'Cancel'}</Button><Button kind={q.danger ? 'danger' : 'main'} onClick={() => end(true)}>{q.yes || 'Yes'}</Button></>}><p>{q.text}</p></Window>;
}

// ---------------------------------------------------------------- buttons and fields
export const Button = ({ kind = 'plain', icon, busy, children, small, ...rest }) => <button type="button" className={`button button-${kind}${small ? ' button-small' : ''}`} disabled={busy || rest.disabled} {...rest}>{icon && <Icon name={icon} size={small ? 17 : 19} />}{children && <span>{children}</span>}</button>;
export const IconButton = ({ icon, label, ...rest }) => <button type="button" className="round" aria-label={label} title={label} {...rest}><Icon name={icon} size={19} /></button>;

export function Field({ label, hint, children, grow, error }) {
  const id = useId(), child = React.Children.only(children);
  return <div className={`field${grow ? ' field-grow' : ''}`}><label htmlFor={id}>{label}</label>{React.cloneElement(child, { id, 'aria-describedby': hint ? `${id}h` : undefined })}{hint && <p className="hint" id={`${id}h`}>{hint}</p>}{error && <p className="hint bad">{error}</p>}</div>;
}
export const Text = ({ value, onChange, ...rest }) => <input type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />;
export const Area = ({ value, onChange, rows = 3, ...rest }) => <textarea rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />;
export const Taka = ({ value, onChange, ...rest }) => <div className="taka"><span aria-hidden="true">৳</span><input type="text" inputMode="decimal" autoComplete="off" value={value ?? ''} onChange={(e) => onChange(e.target.value.replace(/[^\d.০-৯]/g, ''))} {...rest} /></div>;
export const Num = ({ value, onChange, ...rest }) => <input type="text" inputMode="numeric" autoComplete="off" className="num" value={value ?? ''} onChange={(e) => onChange(e.target.value.replace(/[^\d০-৯]/g, ''))} {...rest} />;
export const Pick = ({ value, onChange, options, ...rest }) => <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>{options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select>;
export const Switch = ({ on, onChange, children }) => <label className="switch"><input type="checkbox" role="switch" checked={Boolean(on)} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden="true" /><span>{children}</span></label>;
export const Tick = ({ on, onChange, children }) => <label className="tick"><input type="checkbox" checked={Boolean(on)} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>;
export const Choices = ({ value, onChange, options, label }) => <div className="choices" role="group" aria-label={label}>{options.map(([v, name, n]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{name}{n !== undefined && <b>{n}</b>}</button>)}</div>;
export function Search({ value, onChange, placeholder }) {
  const [text, set] = useState(value);
  useEffect(() => { const t = setTimeout(() => { if (text !== value) onChange(text); }, 280); return () => clearTimeout(t); }, [text]); // eslint-disable-line
  return <div className="search"><Icon name="search" /><input type="search" value={text} onChange={(e) => set(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></div>;
}

// ---------------------------------------------------------------- showing things
export const Pill = ({ status }) => <span className={`pill pill-${status}`}>{STATUS[status]?.name || status}</span>;
export const Photo = ({ photo, size = 48 }) => (photo ? <img className="thumb" src={photoUrl(photo)} alt="" width={size} height={size * 1.25} loading="lazy" style={{ width: size, background: photo.tone || undefined }} /> : <span className="thumb thumb-none" style={{ width: size }} />);
export const Empty = ({ children, action }) => <div className="empty"><p>{children}</p>{action}</div>;
export const PageHead = ({ title, sub, children }) => <header className="page-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="page-acts">{children}</div>}</header>;
export function Stat({ label, value, sub, delta, good = true, big }) {
  return <div className={`stat${big ? ' stat-big' : ''}`}><span>{label}</span><b>{value}</b>{delta !== undefined && delta !== null && <em className={delta === 0 ? '' : (delta > 0) === good ? 'up' : 'down'}>{delta > 0 ? '+' : delta < 0 ? '−' : ''}{Math.abs(delta).toLocaleString('en-IN')} {sub}</em>}{(delta === undefined || delta === null) && sub && <em>{sub}</em>}</div>;
}
export function Load({ of, children }) {
  if (of.error && !of.data) return <Empty action={<Button icon="refresh" onClick={of.reload}>Try again</Button>}>{of.error.message}</Empty>;
  if (!of.data) return <div className="waiting" aria-busy="true"><i /><i /><i /></div>;
  return <div className={of.loading ? 'loading-old' : undefined}>{children(of.data)}</div>;
}
export const More = ({ shown, total, onMore, busy }) => (shown < total ? <p className="more"><Button onClick={onMore} busy={busy}>Show more ({total - shown} left)</Button></p> : null);

// ---------------------------------------------------------------- choosing a period
const monthStart = (d) => `${d.slice(0, 7)}-01`;
export const PERIODS = {
  today: ['Today', () => [today(), today()]], yesterday: ['Yesterday', () => [addDays(today(), -1), addDays(today(), -1)]], week: ['Last 7 days', () => [addDays(today(), -6), today()]], days30: ['Last 30 days', () => [addDays(today(), -29), today()]],
  month: ['This month', () => [monthStart(today()), today()]], before: ['Last month', () => { const end = addDays(monthStart(today()), -1); return [monthStart(end), end]; }], year: ['Last 12 months', () => [addDays(today(), -364), today()]],
};
export function usePeriod(first = 'week') { const [p, set] = useState(() => { const [from, to] = PERIODS[first][1](); return { key: first, from, to }; }); return [p, set]; }
export function Period({ value, onChange }) {
  return (
    <div className="period">
      <select value={value.key} aria-label="Period" onChange={(e) => { const key = e.target.value; if (key === 'own') onChange({ ...value, key }); else { const [from, to] = PERIODS[key][1](); onChange({ key, from, to }); } }}>{Object.entries(PERIODS).map(([k, [name]]) => <option key={k} value={k}>{name}</option>)}<option value="own">Choose days</option></select>
      {value.key === 'own' && <><input type="date" aria-label="From" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} /><span>to</span><input type="date" aria-label="To" value={value.to} min={value.from} max={today()} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} /></>}
    </div>
  );
}

export async function copyText(text, done = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { const a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); toast(done); }
}
