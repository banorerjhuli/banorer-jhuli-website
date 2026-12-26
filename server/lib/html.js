// Safe HTML: everything put inside html`...` is escaped, so nobody can sneak code into a page.

class Html {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
export const escape = (value) => String(value).replace(/[&<>"'`]/g, (c) => MAP[c]);
export const raw = (text) => new Html(String(text ?? ''));

function show(value) {
  if (value === null || value === undefined || value === false || value === true) return '';
  if (Array.isArray(value)) return value.map(show).join('');
  if (value instanceof Html) return value.text;
  return escape(value);
}

export function html(parts, ...values) {
  let out = parts[0];
  for (let i = 0; i < values.length; i++) out += show(values[i]) + parts[i + 1];
  return new Html(out);
}

// Data for the browser inside <script type="application/json">
export const data = (value) => raw(JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'));

// Descriptions are typed as plain text. Blank line = new paragraph, "- " = list.
export function prose(text) {
  const blocks = String(text || '').replace(/\r/g, '').trim().split(/\n{2,}/).filter(Boolean);
  return blocks.map((block) => {
    const lines = block.split('\n');
    const out = [];
    let list = [];
    let words = [];
    const flushWords = () => { if (words.length) out.push(html`<p>${words.map((w, i) => html`${i ? raw('<br>') : ''}${w}`)}</p>`); words = []; };
    const flushList = () => { if (list.length) out.push(html`<ul>${list.map((l) => html`<li>${l}</li>`)}</ul>`); list = []; };
    for (const line of lines) {
      const item = line.match(/^\s*[-•*]\s+(.*)$/);
      if (item) { flushWords(); list.push(item[1]); } else { flushList(); words.push(line); }
    }
    flushWords(); flushList();
    return out;
  });
}
