// "Paste message": turns a customer's chat message into an order.
// It knows the message the website writes, and does its best with free text.
import { bdPhone, latin } from './format.js';

const LABELS = [
  ['name', /^(?:my\s+|full\s+|customer\s+)?name|^(?:আমার\s+)?নাম/i],
  ['phone', /^(?:my\s+)?(?:phone|mobile|contact|cell|number)(?:\s*(?:no|number))?\.?|^(?:ফোন|মোবাইল|নম্বর|নাম্বার|কন্টাক্ট)(?:\s*(?:নম্বর|নাম্বার|নং))?/i],
  ['address', /^(?:my\s+|full\s+|delivery\s+|shipping\s+)?(?:address|location|thikana)|^(?:পূর্ণ\s+|সম্পূর্ণ\s+|ডেলিভারি\s+)?ঠিকানা/i],
  ['city', /^(?:district|city|zilla|jela)|^(?:জেলা|শহর)/i],
];
const NEAR_DHAKA = /savar|সাভার|gazipur|গাজীপুর|narayanganj|নারায়ণগঞ্জ|নারায়ণগঞ্জ|keraniganj|কেরানীগঞ্জ|dhamrai|ধামরাই|tongi|টঙ্গী|ashulia|আশুলিয়া|dohar|দোহার|nawabganj|নবাবগঞ্জ/i;
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

export function guessArea(address) {
  if (!address) return '';
  if (NEAR_DHAKA.test(address)) return 'outside';
  return /dhaka|ঢাকা/i.test(address) ? 'inside' : 'outside';
}

/** products: the list from Stock (code, colours, variants) */
export function readMessage(raw, products = []) {
  const text = latin(raw).replace(/\r/g, '').replace(/[：]/g, ':'), out = { name: '', phone: '', address: '', city: '', area: '', items: [], left: [] };
  const byCode = new Map(products.map((p) => [p.code.toUpperCase(), p]));

  const add = (p, extras, qty) => {
    const parts = extras.map((x) => x.trim()).filter(Boolean);
    const colour = p.colours.find((c) => parts.some((x) => same(x, c.name_en) || same(x, c.name_bn)));
    const size = [...new Set(p.variants.map((v) => v.size).filter(Boolean))].find((s) => parts.some((x) => same(x, s)));
    const fits = p.variants.filter((v) => (!colour || same(v.colour, colour.name_en)) && (!size || same(v.size, size)));
    out.items.push({ product: p, variant_id: fits.length === 1 ? fits[0].id : '', colour: colour?.name_en || '', size: size || '', qty: Math.max(1, Math.min(100, Number(qty) || 1)) });
  };

  const rest = [];
  for (const line of text.split('\n')) {
    const item = line.match(/\(\s*([A-Za-z0-9][A-Za-z0-9-]{2,23})\s*(?:,([^)]*))?\)\s*(?:x|×|\*)\s*(\d+)/i), known = item && byCode.get(item[1].toUpperCase());
    if (known) { add(known, (item[2] || '').split(','), item[3]); continue; }
    if (/^\s*https?:\/\/\S+\s*$/.test(line)) continue;
    rest.push(line);
  }
  // free text that only mentions a code, like "BJ-B01 black 2 ta"
  if (!out.items.length) {
    for (const [code, p] of byCode) {
      const at = rest.findIndex((l) => l.toUpperCase().split(/[^A-Z0-9-]+/).includes(code));
      if (at < 0) continue;
      const line = rest[at], words = p.colours.flatMap((c) => [c.name_en, c.name_bn]).concat(p.variants.map((v) => v.size)).filter((w) => w && new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu').test(line));
      add(p, words, line.toUpperCase().replace(code, '').match(/(?:^|\s)(\d{1,2})\s*(?:TA|PCS?|P|PIECES?|টা|টি|পিস)(?:\s|$|,|\.)/)?.[1]); rest.splice(at, 1);
    }
  }

  let open = '';
  for (const line of rest) {
    const t = line.trim();
    if (!t) { if (open !== 'address' || out.address) open = ''; continue; }
    const area = /inside dhaka|ঢাকার ভেতরে|ঢাকার ভিতরে/i.test(t) ? 'inside' : /outside dhaka|ঢাকার বাইরে/i.test(t) ? 'outside' : '';
    if (area && /৳|charge|delivery|ডেলিভারি/i.test(t)) { out.area = area; continue; }
    const label = LABELS.find(([, test]) => { const m = t.match(test); return m && /^\s*[:=\-–—]/.test(t.slice(m[0].length)); });
    if (label) {
      const value = t.slice(t.match(label[1])[0].length).replace(/^\s*[:=\-–—]+\s*/, ''); [open] = label;
      if (value) out[open] = out[open] ? `${out[open]}, ${value}` : value;
      if (open !== 'address' && value) open = '';
      continue;
    }
    if (open) { out[open] = out[open] ? `${out[open]}, ${t}` : t; if (open !== 'address') open = ''; continue; }
    out.left.push(t);
  }
  const PHONE = /(?:\+?88)?[\s-]*0?[\s-]*1[3-9](?:[\s-]?\d){8}(?!\d)/;
  if (out.phone) out.phone = bdPhone(out.phone.match(PHONE)?.[0] || out.phone) || out.phone;
  else {
    const m = text.match(PHONE);
    if (m) { out.phone = bdPhone(m[0]); out.left = out.left.map((l) => l.replace(m[0], '').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '')).filter(Boolean); }
  }
  // greetings and order words are not an address
  out.left = out.left.filter((l) => !/^(hi|hello|hey|as+alam\w*|salam|আসসালাম|সালাম|হ্যালো|হাই)(?![\w\p{L}])|want to order|order (?:korte|dite)|অর্ডার করতে চাই|when will this be back/iu.test(l) && !/^(হ্যালো|হাই|আসসালাম|সালাম)/.test(l));
  if (!out.name && out.left.length > 1 && !/\d/.test(out.left[0]) && out.left[0].split(/\s+/).length <= 5) out.name = out.left.shift();
  if (!out.address && out.left.length && (out.name || out.phone)) { out.address = out.left.join(', '); out.left = []; }
  if (!out.area) out.area = guessArea(`${out.address} ${out.city}`.trim());
  return out;
}
