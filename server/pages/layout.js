// The frame around every customer page: top bar, contact logos, footer and the jumping order box.
import { createHash } from 'node:crypto';
import { html, raw, data } from '../lib/html.js';
import { icon } from '../icons.js';
import { logo } from '../logo.js';
import { photoUrl } from '../catalog.js';
import { VERSION } from '../config.js';
import { channels, contactLogos, messageWords, orderTarget } from '../order-link.js';
import { buildMessage, withText } from '../../web/message.js';

export const FONTS = 'https://fonts.googleapis.com/css2?family=Anek+Bangla:wdth,wght@75..125,100..800&display=swap';
const EARLY = "(function(d){d.classList.add('js');try{if(d.dataset.page==='home'&&!location.hash&&!sessionStorage.getItem('bj-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('intro')}catch(e){}})(document.documentElement)";
export const EARLY_HASH = `'sha256-${createHash('sha256').update(EARLY).digest('base64')}'`;
export const asset = (name) => `/assets/${name}?v=${VERSION}`;

/** Adds /bn or /en in front of a link when the page is not in the shop's first language. */
export const linker = (t, shop) => (path) => (t.lang === shop.settings.shop.lang ? path : path === '/' ? `/${t.lang}` : `/${t.lang}${path}`);

export function orderBox(t, { url, channel, out = false, inline = false }) {
  const [main, second] = out ? t.both('ask_back') : t.both('order');
  return html`<a class="order${inline ? ' order-inline' : ''}${out ? ' order-out' : ''}" href="${url}" data-order="${channel.key}" target="_blank" rel="noopener">
<svg class="order-strap" viewBox="0 0 200 46" aria-hidden="true" preserveAspectRatio="none"><path d="M14 46C24 4 74 4 100 4s76 0 86 42"/></svg>
<span class="order-bag">${icon(channel.key === 'whatsapp' ? 'whatsapp' : channel.key === 'facebook' ? 'facebook' : 'messenger', 30)}<span class="order-words"><b>${main}</b><small lang="${t.other}">${second}</small></span></span></a>`;
}

export function priceTag(t, cost) {
  return html`<span class="price"><b>${t.money(cost.now)}</b>${cost.was ? html` <s>${t.money(cost.was)}</s>` : ''}</span>`;
}

export function stockWords(t, product) {
  if (product.state === 'out') return t('sold_out');
  return product.state === 'low' ? t('only_left', { n: product.stock }) : '';
}

/** One product in a grid. */
export function card(t, link, product, { eager = false, wide = false } = {}) {
  const photo = product.photos[0], second = product.photos[1], note = stockWords(t, product);
  const tone = /^#[0-9a-f]{6}$/i.test(photo?.tone || '') ? photo.tone : '#e6ece7';
  return html`<li class="card${wide ? ' card-wide' : ''}${product.state === 'out' ? ' card-out' : ''}" data-price="${product.cost.now}" data-colours="${product.colours.map((c) => c.name_en).join('|')}" data-sizes="${[...new Set(product.variants.filter((v) => v.qty > 0).map((v) => v.size).filter(Boolean))].join('|')}" data-stock="${product.stock > 0 ? 1 : 0}">
<a href="${link(`/p/${product.slug}`)}"><span class="photo" style="--tone:${tone}">${photo
    ? html`<img src="${photoUrl(photo, wide ? 'full' : 'small')}" alt="${t.of(product, 'name')}" width="${photo.w || 800}" height="${photo.h || 1000}" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async">${second ? html`<img class="photo-second" src="${photoUrl(second, 'small')}" alt="" width="${second.w || 800}" height="${second.h || 1000}" loading="lazy" decoding="async">` : ''}`
    : html`<span class="photo-none">${logo('')}</span>`}${note ? html`<span class="note${product.state === 'out' ? ' note-out' : ''}">${note}</span>` : ''}</span>
<span class="card-name">${t.of(product, 'name')}</span>${priceTag(t, product.cost)}${product.colours.length > 1 ? html`<span class="dots" aria-label="${product.colours.map((c) => t.of(c, 'name')).join(', ')}">${product.colours.slice(0, 5).map((c) => html`<i style="--c:${/^#[0-9a-f]{3,8}$/i.test(c.hex) ? c.hex : '#ccc'}"></i>`)}</span>` : ''}</a></li>`;
}

export function layout({ t, shop, request, page, title, description, path, body, image, imageSize, ld, order = {}, preview = false, noindex = false }) {
  const { settings } = shop, link = linker(t, shop), name = settings.shop.name, base = request.site;
  const target = orderTarget(settings.contact), logos = contactLogos(settings.contact), words = messageWords(t, name);
  const boxUrl = order.url || withText(target, buildMessage(words, []));
  const full = title ? `${title} | ${name}` : `${name}: ${t.of(settings.front, 'line')}`;
  const about = (description || t.of(settings.front, 'line')).replace(/\s+/g, ' ').trim().slice(0, 190);
  const shot = image ? (image.startsWith('http') ? image : base + image) : `${base}/brand/share.jpg`;
  const pageUrl = (lang) => base + linker({ lang }, shop)(path);
  const browser = {
    lang: t.lang, base: link('/') === '/' ? '' : link('/'), page, site: base, words, target, channels: channels(settings.contact).filter((c) => c.key !== 'phone' || c.key !== target.key),
    delivery: { inside: Number(settings.delivery.inside), outside: Number(settings.delivery.outside) }, pixel: /^\d{8,20}$/.test(settings.shop.pixel) ? settings.shop.pixel : '',
    say: Object.fromEntries(['only_left', 'in_stock', 'sold_out', 'pick_size', 'is_in', 'put_in', 'open_jhuli', 'copied', 'message_copied', 'remove', 'less', 'more', 'changed', 'order', 'ask_back', 'none_match'].map((k) => [k, t(k, { n: '{n}' })])),
    saySecond: { order: t.both('order')[1], ask_back: t.both('ask_back')[1] },
  };
  return html`<!doctype html>
<html lang="${t.lang}" data-page="${page}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${full}</title>
<meta name="description" content="${about}">
<meta name="theme-color" content="#062b19">
${noindex || preview ? raw('<meta name="robots" content="noindex">') : html`<link rel="canonical" href="${pageUrl(t.lang)}"><link rel="alternate" hreflang="en" href="${pageUrl('en')}"><link rel="alternate" hreflang="bn" href="${pageUrl('bn')}">`}
<meta property="og:site_name" content="${name}"><meta property="og:type" content="${page === 'item' ? 'product' : 'website'}"><meta property="og:title" content="${title || name}"><meta property="og:description" content="${about}">
<meta property="og:url" content="${pageUrl(t.lang)}"><meta property="og:image" content="${shot}">${imageSize ? html`<meta property="og:image:width" content="${imageSize[0]}"><meta property="og:image:height" content="${imageSize[1]}">` : ''}<meta name="twitter:card" content="summary_large_image">
${order.price ? html`<meta property="product:price:amount" content="${order.price}"><meta property="product:price:currency" content="BDT">` : ''}
<link rel="icon" href="/brand/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/brand/icon-180.png"><link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="${asset('site-style.css')}">
<script>${raw(EARLY)}</script>
<script type="module" src="${asset('site.js')}"></script>
${ld ? html`<script type="application/ld+json">${data(ld)}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">${t('skip')}</a>
${preview ? html`<p class="strip strip-preview">${t('preview')}</p>` : ''}
${shop.banner ? html`<p class="strip">${shop.banner.link ? html`<a href="${shop.banner.link}">${t.of(shop.banner, 'text')}</a>` : t.of(shop.banner, 'text')}${shop.banner.until ? html` <span>${t('offer_until', { date: t.date(shop.banner.until) })}</span>` : ''}</p>` : ''}
<header class="top">
<a class="top-logo" href="${link('/')}" aria-label="${name}, ${t('home')}">${logo('')}</a>
<nav class="tabs" aria-label="${t('menu')}">${shop.sections.map((s) => html`<a href="${link(`/s/${s.slug}`)}"${path === `/s/${s.slug}` ? raw(' aria-current="page"') : ''}>${t.of(s, 'name')}</a>`)}<a href="${link('/how-to-order')}"${path === '/how-to-order' ? raw(' aria-current="page"') : ''}>${t('how_title')}</a></nav>
<div class="tools"><a class="tool" href="${link('/search')}" aria-label="${t('search')}">${icon('search')}</a><a class="tool tool-lang" href="${linker({ lang: t.other }, shop)(path)}" hreflang="${t.other}" lang="${t.other}">${t('other_lang')}</a><a class="tool tool-jhuli" href="${link('/jhuli')}" aria-label="${t('my_jhuli')}">${icon('bag')}<b data-count hidden></b></a></div>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
<section class="talk" id="contact"><h2>${t('contact')}</h2><p>${t('contact_d')}</p>
<ul class="logos">${logos.map((c) => html`<li><a href="${c.url}" data-contact="${c.key}"${/^https/.test(c.url) ? raw(' target="_blank" rel="noopener"') : ''}><span class="logo-dot">${icon(c.key, 28)}</span><span>${c.key === 'email' ? html`${c.name.split('@')[0]}@${raw('<wbr>')}${c.name.split('@')[1]}` : c.name}</span></a></li>`)}</ul></section>
<div class="foot-end">${logo(name)}<nav aria-label="${name}"><a href="${link('/how-to-order')}">${t('how_title')}</a>${t.of(settings.pages, 'returns') ? html`<a href="${link('/how-to-order')}#returns">${t('returns')}</a>` : ''}${t.of(settings.pages, 'about') ? html`<a href="${link('/about')}">${t('about_us')}</a>` : ''}<a href="${link('/privacy')}">${t('privacy')}</a></nav><p>${t('rights')}</p></div>
</footer>
${order.inline ? '' : orderBox(t, { url: boxUrl, channel: target })}
<p class="toast" role="status" aria-live="polite" hidden></p>
<script type="application/json" id="bj">${data(browser)}</script>
<link rel="stylesheet" href="${FONTS}">
</body>
</html>`;
}
