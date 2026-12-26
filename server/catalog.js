// Everything the website shows, loaded with one database call and kept in memory for a few seconds.
import { rpc, DbError } from './db.js';
import { database, withDefaults, SCHEMA_VERSION } from './config.js';
import { today } from './i18n.js';
import { demoSnapshot } from './demo-data.js';

const KEEP = 20_000;
let kept = null;

export const forgetCatalog = () => { kept = null; };

export function photoUrl(photo, size = 'small') {
  if (!photo) return '';
  if (photo.url) return photo.url;
  return `/img/${photo.id}-${size}.${size === 'share' ? 'jpg' : photo.ext}`;
}

export function priceOf(product, day = today()) {
  const now = Number(product.price);
  const offer = product.offer_price === null || product.offer_price === undefined ? null : Number(product.offer_price);
  const active = offer !== null && offer < now && (!product.offer_until || product.offer_until >= day);
  return { now: active ? offer : now, was: active ? now : null, until: active ? product.offer_until : null };
}

function build(snapshot) {
  const settings = withDefaults(snapshot.settings);
  const low = Number(settings.shop.low_stock) || 0;
  const day = today();
  const sections = snapshot.sections.map((s) => ({ ...s, products: [] }));
  const byId = new Map(sections.map((s) => [s.id, s]));
  const products = [];
  for (const p of snapshot.products) {
    const section = byId.get(p.section_id);
    if (!section) continue;
    const variants = p.variants.map((v) => ({ ...v, qty: Math.max(0, v.qty) }));
    const stock = variants.reduce((sum, v) => sum + v.qty, 0);
    const line = p.low_stock ?? low;
    const product = { ...p, section, variants, stock, low: line, cost: priceOf(p, day), photos: p.photos.length ? p.photos : [], state: stock <= 0 ? 'out' : stock <= line ? 'low' : 'in' };
    section.products.push(product); products.push(product);
  }
  const { banner } = settings;
  return {
    settings, sections, products, reviews: snapshot.reviews || [],
    banner: banner.on && (banner.text_en || banner.text_bn) && (!banner.until || banner.until >= day) ? banner : null,
    bySlug: new Map(products.map((p) => [p.slug, p])), byId: new Map(products.map((p) => [p.id, p])),
    sectionBySlug: new Map(sections.map((s) => [s.slug, s])),
  };
}

/** drafts: true is for your own preview and is never kept in memory */
export async function catalog({ drafts = false } = {}) {
  if (!database().ready) return { ...build(demoSnapshot()), demo: true };
  if (!drafts && kept && Date.now() - kept.at < KEEP) return kept.value;
  try {
    const snapshot = await rpc('bj_snapshot', { drafts });
    if (snapshot.version !== SCHEMA_VERSION) console.warn('Database and code are from different versions. Run supabase/schema.sql again.');
    const value = build(snapshot);
    if (!drafts) kept = { at: Date.now(), value };
    return value;
  } catch (error) {
    // a short database problem should not close the shop: show the last known page
    if (!drafts && kept && error instanceof DbError) return kept.value;
    throw error;
  }
}

/** What the browser needs to know about one product. Exact stock stays private: only "low" numbers are sent. */
export function forBrowser(product, t) {
  return {
    id: product.id, code: product.code, slug: product.slug, name: t.of(product, 'name'), name_en: product.name_en,
    price: product.cost.now, was: product.cost.was, photo: photoUrl(product.photos[0]), photos: Object.fromEntries(product.photos.filter((f) => f.colour).reverse().map((f) => [f.colour, photoUrl(f)])),
    colours: product.colours.map((c) => ({ key: c.name_en, name: t.of(c, 'name'), hex: c.hex })), sizes: product.sizes,
    variants: product.variants.map((v) => ({ c: v.colour, s: v.size, left: v.qty === 0 ? 0 : v.qty <= product.low ? v.qty : null })),
  };
}

export function searchProducts(shop, query) {
  const words = query.toLowerCase().normalize('NFC').split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return [];
  const scored = [];
  for (const p of shop.products) {
    const name = `${p.name_en} ${p.name_bn} ${p.code}`.toLowerCase();
    const rest = `${p.section.name_en} ${p.section.name_bn} ${p.colours.map((c) => `${c.name_en} ${c.name_bn || ''}`).join(' ')} ${p.sizes.join(' ')} ${p.about_en} ${p.about_bn}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      const stem = w.length > 4 ? w.replace(/s$/, '') : w;
      if (name.includes(stem)) score += name.startsWith(stem) ? 5 : 3; else if (rest.includes(stem)) score += 1; else { score = 0; break; }
    }
    if (score) scored.push([score, p]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map(([, p]) => p);
}
