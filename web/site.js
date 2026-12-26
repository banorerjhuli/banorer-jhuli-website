// Everything that moves or reacts on the customer website.
import { buildMessage, withText } from './message.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const shop = JSON.parse($('#bj').textContent);
const item = $('#item') ? JSON.parse($('#item').textContent) : null;
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// a phone in private mode may refuse storage; the shop must still work
const store = {
  get(key, box = localStorage) { try { return box.getItem(key); } catch { return null; } },
  set(key, value, box = localStorage) { try { box.setItem(key, value); } catch { /* full or blocked */ } },
};
const digits = (n) => (shop.lang === 'bn' ? String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(n));
const money = (n) => `৳${digits(Number(n).toLocaleString('en-IN'))}`;
const say = (key, n) => shop.say[key].replace('{n}', digits(n));
const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'class') node.className = v; else if (k.startsWith('on')) node.addEventListener(k.slice(2), v); else if (v !== false && v !== null) node.setAttribute(k, v); }
  node.append(...children.filter((c) => c !== null && c !== undefined)); return node;
};

let toastTimer;
function toast(words, link) {
  const box = $('.toast'); box.replaceChildren(words, ...(link ? [link] : [])); box.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { box.hidden = true; }, 3400);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const area = el('textarea', { style: 'position:fixed;opacity:0' }); area.value = text; document.body.append(area); area.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed */ } area.remove(); return ok;
  }
}

// ---------------------------------------------------------------- counting visits

const query = Object.fromEntries(new URLSearchParams(location.search));
let visitor = store.get('bj-v');
if (!/^[a-z0-9]{16,40}$/.test(visitor || '')) { visitor = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('bj-v', visitor); }
const first = {};
async function track(kind, extra = {}) {
  try {
    if (!('model' in first) && navigator.userAgentData?.getHighEntropyValues) {
      const hints = await Promise.race([navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']), new Promise((r) => { setTimeout(r, 250); })]);
      first.model = hints?.model || ''; first.version = hints?.platformVersion || '';
    }
    const body = JSON.stringify({ kind, v: visitor, path: location.pathname, item: item?.id, ref: document.referrer, q: query, lang: navigator.language, screen: `${screen.width}x${screen.height}`, net: navigator.connection?.effectiveType, ...first, ...extra });
    if (!navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' }))) fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
  } catch { /* counting must never break the shop */ }
}
const pixel = (...args) => { if (shop.pixel && window.fbq) window.fbq(...args); };
function startPixel() {
  if (!shop.pixel || window.fbq) return;
  const f = window.fbq = function fbq(...args) { if (f.callMethod) f.callMethod(...args); else f.queue.push(args); };
  window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
  document.head.append(el('script', { async: '', src: 'https://connect.facebook.net/en_US/fbevents.js' }));
  pixel('init', shop.pixel); pixel('track', 'PageView');
  if (item) pixel('track', 'ViewContent', { content_ids: [item.code], content_name: item.name_en, content_type: 'product', value: item.price, currency: 'BDT' });
}
const later = window.requestIdleCallback || ((f) => setTimeout(f, 400));
later(() => {
  track('page'); startPixel();
  if (shop.page === 'search' && query.q) track('search', { detail: query.q });
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') track('leave'); });

// ---------------------------------------------------------------- order links

let currentLines = [], currentOptions = {};
const channelFor = (key) => (shop.target.key === key ? shop.target : shop.channels.find((c) => c.key === key));
function refreshOrderLinks() {
  const message = buildMessage(shop.words, currentLines, currentOptions);
  for (const a of $$('[data-order]')) { const channel = channelFor(a.dataset.order); if (channel && channel.key !== 'contact') a.href = withText(channel, message); }
}
document.addEventListener('click', (event) => {
  const order = event.target.closest('[data-order]');
  if (order) {
    if (order.dataset.order === 'contact') { event.preventDefault(); $('#contact').scrollIntoView(); return; }
    if (needsSize()) { event.preventDefault(); askSize(); return; }
    const channel = channelFor(order.dataset.order);
    if (channel?.paste) copy(buildMessage(shop.words, currentLines, currentOptions)).then((ok) => { if (ok) toast(shop.say.message_copied); });
    track('order', { detail: order.dataset.order });
    pixel('track', 'Contact', item ? { content_ids: [item.code], value: item.price, currency: 'BDT' } : {});
    return;
  }
  const contact = event.target.closest('[data-contact]');
  if (contact) track('contact', { detail: contact.dataset.contact });
});

// ---------------------------------------------------------------- my jhuli (kept on the customer's own phone)

const readJhuli = () => { try { return JSON.parse(store.get('bj-jhuli') || '[]').filter((x) => x && x.id && x.qty > 0).slice(0, 40); } catch { return []; } };
function saveJhuli(list, bump = false) {
  store.set('bj-jhuli', JSON.stringify(list));
  const n = list.reduce((s, x) => s + x.qty, 0), badge = $('[data-count]');
  badge.textContent = digits(n); badge.hidden = n === 0;
  if (bump) { const tool = $('.tool-jhuli'); tool.classList.remove('bump'); void tool.offsetWidth; tool.classList.add('bump'); }
}
saveJhuli(readJhuli());
window.addEventListener('pageshow', () => saveJhuli(readJhuli()));

// ---------------------------------------------------------------- one item

const choice = { colour: '', size: '', qty: 1 };
const variant = (colour, size) => item.variants.find((v) => v.c === colour && v.s === size);
const needsSize = () => Boolean(item && item.sizes.length && !choice.size && item.variants.some((v) => v.left !== 0));
function askSize() {
  const field = $('input[name=size]')?.closest('fieldset'); if (!field) return;
  field.scrollIntoView({ block: 'center' }); field.classList.remove('nudge'); void field.offsetWidth; field.classList.add('nudge'); toast(shop.say.pick_size);
}
const colourName = (key) => item.colours.find((c) => c.key === key)?.name || key;

function startItem() {
  const form = $('[data-choose]'), track1 = $('[data-track]'), figures = $$('figure', track1), thumbs = $$('[data-thumb]');
  const stock = $('[data-stock]'), qtyOut = $('[data-qty]'), less = $('[data-less]'), more = $('[data-more]'), put = $('[data-put]'), box = $('.order-inline');
  choice.colour = form.elements.colour?.value || $('input[name=colour]:checked', form)?.value || '';

  const update = () => {
    for (const input of $$('input[name=size]', form)) { const v = variant(choice.colour, input.value); const gone = !v || v.left === 0; input.closest('label').classList.toggle('gone', gone); input.disabled = gone; if (gone && choice.size === input.value) { choice.size = ''; input.checked = false; } }
    for (const input of $$('input[name=colour]', form)) input.closest('label').classList.toggle('gone', item.variants.filter((v) => v.c === input.value).every((v) => v.left === 0));
    const options = item.variants.filter((v) => v.c === choice.colour && (!choice.size || v.s === choice.size)), chosen = item.sizes.length && !choice.size ? null : options[0];
    const out = options.length === 0 || options.every((v) => v.left === 0), left = chosen?.left;
    const limit = typeof left === 'number' ? left : 20; choice.qty = Math.max(1, Math.min(choice.qty, limit || 1));
    qtyOut.textContent = digits(choice.qty); less.disabled = choice.qty <= 1; more.disabled = choice.qty >= limit;
    stock.textContent = out ? shop.say.sold_out : typeof left === 'number' ? say('only_left', left) : shop.say.in_stock;
    stock.className = `stock stock-${out ? 'out' : typeof left === 'number' ? 'low' : 'in'}`;
    box.classList.toggle('order-out', out); put.disabled = out;
    $('.order-words b', box).textContent = shop.say[out ? 'ask_back' : 'order']; $('.order-words small', box).textContent = shop.saySecond[out ? 'ask_back' : 'order'];
    const name = $('[data-colour-name]'); if (name) name.textContent = colourName(choice.colour);
    currentLines = [{ name: item.name, code: item.code, colour: colourName(choice.colour), size: choice.size, qty: choice.qty, price: item.price }];
    currentOptions = { link: item.url, ask: out }; refreshOrderLinks();
  };
  const goTo = (i, smooth = true) => track1.scrollTo({ left: figures[i].offsetLeft - figures[0].offsetLeft, behavior: smooth && !calm ? 'smooth' : 'auto' });

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('change', (e) => {
    if (e.target.name === 'colour') { choice.colour = e.target.value; const i = figures.findIndex((f) => f.dataset.colour === choice.colour); if (i >= 0) goTo(i); }
    if (e.target.name === 'size') choice.size = e.target.value;
    put.querySelector('span').textContent = shop.say.put_in; update();
  });
  less.addEventListener('click', () => { choice.qty -= 1; update(); });
  more.addEventListener('click', () => { choice.qty += 1; update(); });
  put.addEventListener('click', () => {
    if (needsSize()) return askSize();
    const list = readJhuli(), same = list.find((x) => x.id === item.id && x.colour === choice.colour && x.size === choice.size);
    if (same) same.qty = Math.min(20, same.qty + choice.qty); else list.push({ id: item.id, colour: choice.colour, size: choice.size, qty: choice.qty, price: item.price });
    saveJhuli(list, true); put.querySelector('span').textContent = shop.say.is_in;
    toast(shop.say.is_in, el('a', { href: `${shop.base}/jhuli` }, shop.say.open_jhuli));
    track('jhuli'); pixel('track', 'AddToWishlist', { content_ids: [item.code], value: item.price, currency: 'BDT' });
  });

  // photos: the small ones follow the big one
  const mark = (i) => thumbs.forEach((b, k) => {
    if (k !== i) { b.removeAttribute('aria-current'); return; }
    b.setAttribute('aria-current', 'true');
    const strip = b.parentElement; // scroll only the row of small photos, never the page
    strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2, top: b.offsetTop - strip.clientHeight / 2 });
  });
  if (figures.length > 1) {
    const seen = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) mark(figures.indexOf(e.target)); }, { root: track1, threshold: .6 });
    figures.forEach((f) => seen.observe(f));
  }
  thumbs.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
  track1.addEventListener('keydown', (e) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const at = Math.round(track1.scrollLeft / track1.clientWidth); goTo(Math.max(0, Math.min(figures.length - 1, at + (e.key === 'ArrowRight' ? 1 : -1)))); });
  const light = $('#lightbox'), big = $('img', light);
  $$('[data-zoom]').forEach((img) => img.addEventListener('click', () => { big.src = img.currentSrc || img.src; big.classList.remove('zoomed'); light.showModal(); }));
  big.addEventListener('click', (e) => {
    const pane = big.parentElement, r = big.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    if (big.classList.toggle('zoomed')) pane.scrollTo(fx * big.offsetWidth - pane.clientWidth / 2, fy * big.offsetHeight - pane.clientHeight / 2);
  });
  $('[data-share]').addEventListener('click', async () => {
    if (navigator.share) { try { await navigator.share({ title: item.name, url: item.url }); return; } catch (error) { if (error?.name === 'AbortError') return; } }
    if (await copy(item.url)) toast(shop.say.copied);
  });
  update();
}
if (item) startItem();

document.addEventListener('click', (event) => {
  const open = event.target.closest('[data-open]'); if (open) $(`#${open.dataset.open}`).showModal();
  if (event.target.closest('[data-close]') || (event.target.tagName === 'DIALOG' && event.target.open)) event.target.closest('dialog').close();
});

// ---------------------------------------------------------------- filters on a section page

const filters = $('[data-filters]');
if (filters) {
  const grid = $('[data-grid]'), cards = [...grid.children], none = $('[data-none]');
  const apply = () => {
    const f = new FormData(filters), sizes = f.getAll('size'), colours = f.getAll('colour'), sort = f.get('sort'); let shown = 0;
    for (const c of cards) {
      const has = (value, wanted) => !wanted.length || wanted.some((w) => value.split('|').includes(w));
      const ok = has(c.dataset.sizes, sizes) && has(c.dataset.colours, colours) && (!f.get('stock') || c.dataset.stock === '1');
      c.hidden = !ok; shown += ok;
    }
    const order = sort ? [...cards].sort((a, b) => (sort === 'low' ? 1 : -1) * (a.dataset.price - b.dataset.price)) : cards;
    grid.append(...order); none.hidden = shown > 0;
  };
  filters.hidden = false; filters.addEventListener('change', apply);
  $('[data-clear]').addEventListener('click', () => { filters.reset(); apply(); });
  apply();
}

// ---------------------------------------------------------------- the jhuli page

async function startJhuli() {
  const page = $('[data-jhuli]'), listBox = $('[data-list]'); let list = readJhuli(), info = new Map();
  if (list.length) {
    try { const answer = await fetch(`/api/items?lang=${shop.lang}&ids=${[...new Set(list.map((x) => x.id))].join(',')}`); if (answer.ok) info = new Map((await answer.json()).map((p) => [p.id, p])); } catch { /* offline: try again later */ }
    if (info.size) { list = list.filter((x) => info.has(x.id)); saveJhuli(list); }
  }
  const draw = () => {
    const empty = list.length === 0 || !info.size;
    $('[data-empty]').hidden = !empty; $$('[data-full]').forEach((n) => { n.hidden = empty; });
    if (empty) return;
    const area = $('input[name=area]:checked', page).value; let sum = 0; const lines = [];
    listBox.replaceChildren(...list.map((x, i) => {
      const p = info.get(x.id), v = p.variants.find((k) => k.c === x.colour && k.s === x.size), left = v ? v.left : 0, out = left === 0, limit = left ?? 20;
      if (!out && x.qty > limit) x.qty = limit;
      const colour = p.colours.find((c) => c.key === x.colour)?.name || x.colour, what = [colour, x.size].filter(Boolean).join(', ');
      if (!out) { sum += p.price * x.qty; lines.push({ name: p.name, code: p.code, colour, size: x.size, qty: x.qty, price: p.price }); }
      const step = (d) => () => { x.qty += d; saveJhuli(list); draw(); };
      const minus = el('button', { type: 'button', 'aria-label': shop.say.less, onclick: step(-1) }, '−'), plus = el('button', { type: 'button', 'aria-label': shop.say.more, onclick: step(1) }, '+'); minus.disabled = x.qty <= 1; plus.disabled = x.qty >= limit;
      const note = out ? shop.say.sold_out : p.price !== x.price ? shop.say.changed : typeof left === 'number' ? say('only_left', left) : '';
      return el('li', {}, el('img', { src: p.photos[x.colour] || p.photo, alt: '', width: 84, height: 105 }), el('a', { href: `${shop.base}/p/${p.slug}` }, p.name), el('span', { class: 'sum' }, out ? '' : money(p.price * x.qty)),
        el('p', { class: 'what' }, what, note ? el('span', { class: 'warn' }, `${what ? ' ' : ''}${note}`) : null),
        el('div', { class: 'act' }, out ? null : el('div', { class: 'stepper', role: 'group' }, minus, el('output', {}, digits(x.qty)), plus), el('button', { type: 'button', class: 'text-button', onclick: () => { list.splice(i, 1); saveJhuli(list); draw(); } }, shop.say.remove)));
    }));
    $('[data-items]').textContent = money(sum); $('[data-charge]').textContent = money(shop.delivery[area]); $('[data-total]').textContent = money(sum + shop.delivery[area]);
    currentLines = lines; currentOptions = { area, charge: shop.delivery[area] }; refreshOrderLinks();
    $('.order-inline').hidden = lines.length === 0;
  };
  $$('input[name=area]', page).forEach((r) => r.addEventListener('change', draw)); draw();
}
if ($('[data-jhuli]')) startJhuli();

$('[data-dont-count]')?.addEventListener('click', async (event) => {
  const button = event.currentTarget; const answer = await fetch('/api/track/off', { method: 'POST' }).catch(() => null);
  if (answer?.ok) { button.disabled = true; button.textContent = '✓'; }
});

// on a phone the top bar steps aside while you scroll down and comes back when you scroll up
let lastY = scrollY;
addEventListener('scroll', () => {
  const y = Math.max(0, scrollY); if (Math.abs(y - lastY) < 8) return;
  $('.top').classList.toggle('top-away', y > lastY && y > 160); lastY = y;
}, { passive: true });
$('.top').addEventListener('focusin', () => $('.top').classList.remove('top-away'));

// ---------------------------------------------------------------- front page

const stage = $('#stage');
if (stage) {
  new IntersectionObserver(([e]) => $('.top').classList.toggle('top-solid', !e.isIntersecting), { rootMargin: '-56px 0px 0px' }).observe(stage);
  if (root.classList.contains('intro')) playIntro(); else store.set('bj-intro', '1', sessionStorage);
}

async function playIntro() {
  const monkey = $('.monkey', stage), bag = $('.hung', stage), ground = $('.ground', stage), order = $('.order'), cards = $$('.shelf .card');
  const finish = () => { root.classList.remove('intro', 'intro-on'); bag.classList.remove('hung-open'); store.set('bj-intro', '1', sessionStorage); };
  try {
    const { walkIn } = await import('./hero.js');
    root.classList.add('intro-on');
    const box = stage.getBoundingClientRect(), unit = 1047 / box.width; // drawing units per pixel
    let skip = false; const hurry = () => { skip = true; walkIn.stop?.(); };
    addEventListener('wheel', hurry, { once: true, passive: true }); addEventListener('touchmove', hurry, { once: true, passive: true }); addEventListener('keydown', hurry, { once: true });
    await walkIn({ path: monkey, bag, line: ground, from: 475 + box.left * unit });
    if (skip) return finish();
    const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

    // the jhuli opens and the products jump to their places
    bag.classList.add('hung-open'); await wait(170);
    const mouth = $('.hung-body', bag).getBoundingClientRect(), mx = mouth.left + mouth.width / 2, my = mouth.top;
    const seen = cards.filter((c) => c.getBoundingClientRect().left < innerWidth);
    for (const c of cards) if (!seen.includes(c)) c.style.opacity = 1;
    const jumps = seen.map((c, i) => {
      const r = c.getBoundingClientRect(), dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height * .4), tilt = i % 2 ? 24 : -20;
      return c.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(${tilt}deg)`, opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { transform: `translate(${dx * .45}px, ${Math.min(dy, 0) - 26 - i * 6}px) scale(.5) rotate(${tilt * .5}deg)`, opacity: 1, offset: .46, easing: 'cubic-bezier(.5,0,.75,.6)' },
        { transform: 'translate(0, 0) scale(1.03, .95)', opacity: 1, offset: .82, easing: 'ease-out' }, { transform: 'none', opacity: 1 },
      ], { duration: 640, delay: i * 85, fill: 'both' }).finished;
    });
    await wait(330);

    // then the jhuli itself drops down and becomes the order box
    if (order) {
      const from = $('.hung-body', bag).getBoundingClientRect(), to = $('.order-bag', order).getBoundingClientRect();
      const sx = from.width / to.width, sy = (from.height * 1.1) / to.height, dx = from.left + from.width / 2 - (to.left + to.width / 2), dy = from.bottom - to.bottom;
      bag.style.opacity = 0;
      $('.order-words', order).animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { duration: 760 });
      const drop = order.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 1, easing: 'cubic-bezier(.3,.6,.5,1)' }, { transform: `translate(${dx * .72}px, ${dy - 40}px) rotate(-9deg) scale(${sx * 1.5}, ${sy * 1.15})`, opacity: 1, offset: .3, easing: 'cubic-bezier(.55,0,.9,.6)' },
        { transform: 'translate(0, 0) rotate(0) scale(1.06, .8)', opacity: 1, offset: .74, easing: 'ease-out' }, { transform: 'translateY(-12px) scale(.985, 1.05)', opacity: 1, offset: .87, easing: 'ease-in' }, { transform: 'none', opacity: 1 },
      ], { duration: 820, fill: 'both' });
      await drop.finished; order.style.opacity = 1; drop.cancel();
    }
    await Promise.all(jumps); for (const c of cards) { c.style.opacity = 1; c.getAnimations().forEach((a) => a.cancel()); }
  } catch { /* an old browser: just show everything */ }
  finish(); for (const n of [...cards, order]) n?.style.removeProperty('opacity');
}

// a small hello when someone taps the monkey
stage?.addEventListener('click', async () => {
  if (calm || root.classList.contains('intro')) return;
  $('.monkey', stage).animate([{ transform: 'none' }, { transform: 'translateY(-46px) rotate(-3deg)', offset: .4, easing: 'ease-in' }, { transform: 'translateY(0) scale(1.02, .95)', offset: .75 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
});
