// Two kinds of chart are enough here: columns over time and ranked bars. Each has a table view.
import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { count, shortDay } from './format.js';

function niceTop(max) {
  if (max <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(max)); for (const k of [1, 2, 2.5, 5, 10]) if (k * step >= max) return k * step;
  return max;
}
const short = (n) => (Math.abs(n) >= 100000 ? `${+(n / 100000).toFixed(1)}L` : Math.abs(n) >= 10000 ? `${+(n / 1000).toFixed(1)}K` : n.toLocaleString('en-IN'));

/**
 * rows: [{ key, label, value, part }]  - part is the share of value that is highlighted (for example "tapped order")
 * negative values go below the line.
 */
export function Columns({ title, rows, name, partName, show = count, height = 180, labelAll = false }) {
  const box = useRef(null), [at, setAt] = useState(null), [table, setTable] = useState(false), [W, setW] = useState(640), id = useId();
  useLayoutEffect(() => { if (!box.current) return undefined; const see = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width)))); see.observe(box.current); return () => see.disconnect(); }, [table]);
  const H = height, L = 46, R = 6, T = 14, B = 26, high = niceTop(Math.max(0, ...rows.map((r) => r.value))), lowRaw = Math.min(0, ...rows.map((r) => r.value)), low = lowRaw < 0 ? -niceTop(-lowRaw) : 0;
  const y = (v) => T + (H - T - B) * (1 - (v - low) / (high - low)), slot = (W - L - R) / rows.length, bar = Math.min(24, Math.max(2, slot * 0.72)), x = (i) => L + slot * i + (slot - bar) / 2;
  const ticks = low < 0 ? [low, 0, high] : [0, high / 2, high], every = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - L) / (labelAll ? 40 : 62)))));
  const column = (i, from, to, cls) => { const a = y(Math.max(from, to)), b = y(Math.min(from, to)), h = Math.max(0, b - a); if (h < 0.4) return null; const r = Math.min(4, bar / 2, h), up = to >= from; const X = x(i); const d = up ? `M${X} ${b}V${a + r}q0-${r} ${r}-${r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${b}z` : `M${X} ${a}V${b - r}q0 ${r} ${r} ${r}h${bar - 2 * r}q${r} 0 ${r}-${r}V${a}z`; return <path key={cls} className={cls} d={d} />; };
  const move = (e) => { const r = box.current.getBoundingClientRect(), i = Math.floor((((e.clientX - r.left) / r.width) * W - L) / slot); setAt(i >= 0 && i < rows.length ? i : null); };
  const key = (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); setAt((i) => Math.max(0, Math.min(rows.length - 1, (i ?? (e.key === 'ArrowRight' ? -1 : rows.length)) + (e.key === 'ArrowRight' ? 1 : -1)))); };
  const r = at === null ? null : rows[at];
  return (
    <figure className="chart" aria-labelledby={id}>
      <figcaption><span id={id}>{title}</span>{partName && !table && <span className="legend"><i className="key key-part" />{partName}<i className="key key-all" />{name}</span>}<button type="button" className="text-button" onClick={() => setTable(!table)}>{table ? 'Chart' : 'Table'}</button></figcaption>
      {table ? (
        <div className="table-box"><table><thead><tr><th>Day</th>{partName && <th className="r">{partName}</th>}<th className="r">{partName ? 'All' : name}</th></tr></thead><tbody>{[...rows].reverse().map((d) => <tr key={d.key}><td>{d.label}</td>{partName && <td className="r">{show(d.part)}</td>}<td className="r">{show(d.value)}</td></tr>)}</tbody></table></div>
      ) : (
        <div className="plot" ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)} onKeyDown={key} onBlur={() => setAt(null)} tabIndex={0} role="img" aria-label={`${title}. Use the arrow keys to read each day.`}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            {ticks.map((t) => <line key={t} className={t === 0 ? 'axis' : 'grid'} x1={L} x2={W - R} y1={y(t)} y2={y(t)} />)}
            {at !== null && <rect className="hover" x={L + slot * at} width={slot} y={T - 6} height={H - T - B + 6} />}
            {rows.map((d, i) => { const gap = d.part > 0 && d.part < d.value ? ((high - low) / (H - T - B)) * 2 : 0; return <g key={d.key}>{d.value < 0 ? column(i, 0, d.value, 'mark-bad') : partName ? <>{d.part > 0 && (d.part >= d.value ? column(i, 0, d.part, 'mark-part') : <rect className="mark-part" x={x(i)} width={bar} y={y(d.part)} height={y(0) - y(d.part)} />)}{d.value > d.part && column(i, d.part + gap, d.value, 'mark-all')}</> : column(i, 0, d.value, 'mark')}</g>; })}
          </svg>
          {ticks.map((t) => <span key={t} className="tick-y" style={{ top: `${(y(t) / H) * 100}%` }}>{short(t)}</span>)}
          {rows.map((d, i) => (i % every === (rows.length - 1) % every ? <span key={d.key} className="tick-x" style={{ left: Math.min(L + slot * (i + 0.5), W - 21) }}>{d.tick || d.label}</span> : null))}
          {labelAll && every === 1 && rows.map((d, i) => (d.value ? <span key={d.key} className="cap" style={{ left: `${((L + slot * (i + 0.5)) / W) * 100}%`, top: `${(y(Math.max(0, d.value)) / H) * 100}%` }}>{short(Math.round(d.value))}</span> : null))}
          {r && <div className="tip" style={{ left: `${Math.min(84, Math.max(16, ((L + slot * (at + 0.5)) / W) * 100))}%` }}><small>{r.label}</small>{partName && <p><i className="key-line key-part" /><b>{show(r.part)}</b> {partName}</p>}<p><i className={`key-line ${partName ? 'key-all' : r.value < 0 ? 'key-bad' : 'key-one'}`} /><b>{show(r.value)}</b> {partName ? 'all' : name}</p>{r.more && <p>{r.more}</p>}</div>}
        </div>
      )}
    </figure>
  );
}

export const dayRows = (days, value, part) => days.map((d) => ({ key: d.day, label: shortDay(d.day), value: Number(value(d)), part: part ? Number(part(d)) : 0 }));

/** Ranked list with one bar per row. */
export function Bars({ title, rows, show = count, empty = 'Nothing yet.', onPick }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="bars"><h3>{title}</h3>{rows.length === 0 ? <p className="soft">{empty}</p> : <ol>{rows.map((r) => <li key={r.key || r.name} title={r.title}>{onPick ? <button type="button" className="text-button" onClick={() => onPick(r)}>{r.name}</button> : <span>{r.name}</span>}<b>{show(r.value)}</b><i style={{ width: `${Math.max(1, (r.value / top) * 100)}%` }} /></li>)}</ol>}</section>
  );
}
