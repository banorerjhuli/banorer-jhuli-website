// Home, section, product, search and "my jhuli" pages.
import { html, raw, data, prose } from '../lib/html.js';
import { icon } from '../icons.js';
import { movingLogo } from '../logo.js';
import { forBrowser, photoUrl, searchProducts } from '../catalog.js';
import { channels, messageWords, orderTarget } from '../order-link.js';
import { buildMessage, withText } from '../../web/message.js';
import { card, layout, linker, orderBox, priceTag, stockWords } from './layout.js';

const hexOk = (hex) => (/^#[0-9a-f]{3,8}$/i.test(hex) ? hex : '#cccccc');

const orderHint = (t, target) => t({ messenger: 'order_hint', whatsapp: 'order_hint_wa' }[target.key] || 'order_hint_fb');

export function deliveryTable(t, delivery) {
  const row = (area) => html`<div><dt>${t(area)}</dt><dd><b>${t.money(delivery[area])}</b>${delivery[`days_${area}`] ? html`<span>${t('takes', { n: t.num(delivery[`days_${area}`]) })}</span>` : ''}</dd></div>`;
  return html`<dl class="delivery">${row('inside')}${row('outside')}</dl>`;
}

export function steps(t) {
  return html`<ol class="steps">${[1, 2, 3].map((n) => html`<li><span class="steps-n" aria-hidden="true">${t.num(n)}</span><div><h3>${t(`how_${n}`)}</h3><p>${t(`how_${n}d`)}</p></div></li>`)}</ol>`;
}

export function homePage({ t, shop, request, preview }) {
  const link = linker(t, shop), live = shop.products.filter((p) => p.photos.length);
  const picked = [...live.filter((p) => p.featured && p.stock > 0), ...live.filter((p) => !p.featured && p.stock > 0)].slice(0, 6);
  const racks = shop.sections.filter((s) => s.products.length);
  const body = html`
<section class="hero">
<div class="stage"><h1>${movingLogo(shop.settings.shop.name)}</h1><p class="stage-line">${t.of(shop.settings.front, 'line')}</p></div>
${picked.length ? html`<div class="shelf-wrap"><h2 class="shelf-title">${t('picked')}</h2><ul class="shelf">${picked.map((p, i) => card(t, link, p, { eager: i < 3 }))}</ul></div>` : ''}
</section>
${racks.length ? racks.map((s, i) => html`<section class="rack" id="${s.slug}"><header><h2><a href="${link(`/s/${s.slug}`)}">${t.of(s, 'name')}</a></h2>${t.of(s, 'about') ? html`<p>${t.of(s, 'about')}</p>` : ''}</header>
<ul class="grid">${s.products.slice(0, i === 0 ? 5 : 4).map((p, k) => card(t, link, p, { wide: i === 0 && k === 0 && s.products.length > 4 }))}</ul>
${s.products.length > (i === 0 ? 5 : 4) ? html`<a class="see-all" href="${link(`/s/${s.slug}`)}">${t('see_all', { n: s.products.length })}</a>` : ''}</section>`) : html`<p class="empty">${t('empty_shop')}</p>`}
<section class="how" id="how"><div class="how-in"><h2>${t('how_title')}</h2>${steps(t)}<div class="how-delivery"><h3>${t('delivery')}</h3>${deliveryTable(t, shop.settings.delivery)}<a class="see-all" href="${link('/how-to-order')}">${t('how_more')}</a></div></div></section>
${shop.reviews.length ? html`<section class="reviews"><h2>${t('reviews')}</h2><ul>${shop.reviews.slice(0, 9).map((r) => {
    const bought = shop.byId.get(r.product_id);
    return html`<li>${r.photo ? html`<img src="${photoUrl(r.photo, 'small')}" alt="" loading="lazy" width="${r.photo.w || 600}" height="${r.photo.h || 750}">` : ''}${r.rating ? html`<span class="stars" role="img" aria-label="${t('stars', { n: r.rating })}">${raw('★'.repeat(r.rating))}<i>${raw('★'.repeat(5 - r.rating))}</i></span>` : ''}<blockquote>${r.words}</blockquote><p><b>${r.name}</b>${r.place ? html`, ${r.place}` : ''}${bought ? html`<a href="${link(`/p/${bought.slug}`)}">${t('bought', { name: t.of(bought, 'name') })}</a>` : ''}</p></li>`;
  })}</ul></section>` : ''}`;
  return layout({ t, shop, request, page: 'home', path: '/', body, preview, imageSize: [1200, 630], ld: { '@context': 'https://schema.org', '@type': 'Store', name: shop.settings.shop.name, url: request.site, logo: `${request.site}/brand/icon-512.png`, image: `${request.site}/brand/share.jpg`, sameAs: [shop.settings.contact.facebook, shop.settings.contact.instagram].filter((x) => /^https/.test(x)) } });
}

function filters(t, products) {
  const colours = new Map(), sizes = new Set();
  for (const p of products) { for (const c of p.colours) if (!colours.has(c.name_en)) colours.set(c.name_en, c); for (const s of p.sizes) sizes.add(s); }
  if (products.length < 3) return '';
  return html`<form class="filters" data-filters hidden>
${sizes.size > 1 ? html`<fieldset><legend>${t('size')}</legend>${[...sizes].map((s) => html`<label class="chip"><input type="checkbox" name="size" value="${s}"><span>${s}</span></label>`)}</fieldset>` : ''}
${colours.size > 1 ? html`<fieldset><legend>${t('colour')}</legend>${[...colours.values()].map((c) => html`<label class="swatch" title="${t.of(c, 'name')}"><input type="checkbox" name="colour" value="${c.name_en}" aria-label="${t.of(c, 'name')}"><span style="--c:${hexOk(c.hex)}"></span></label>`)}</fieldset>` : ''}
<div class="filters-end"><label class="chip"><input type="checkbox" name="stock" value="1"><span>${t('only_stock')}</span></label>
<label class="sort">${t('sort')}<select name="sort"><option value="">${t('sort_new')}</option><option value="low">${t('sort_low')}</option><option value="high">${t('sort_high')}</option></select></label></div></form>`;
}

export function sectionPage({ t, shop, request, section, preview }) {
  const link = linker(t, shop), { products } = section;
  const body = html`<section class="rack rack-page"><header><h1>${t.of(section, 'name')}</h1>${t.of(section, 'about') ? html`<p>${t.of(section, 'about')}</p>` : ''}</header>
${products.length ? html`${filters(t, products)}<ul class="grid" data-grid>${products.map((p, i) => card(t, link, p, { eager: i < 2 }))}</ul><p class="empty" data-none hidden>${t('none_match')} <button type="button" class="text-button" data-clear>${t('clear')}</button></p>` : html`<p class="empty">${t('empty_section')}</p>`}</section>`;
  return layout({ t, shop, request, page: 'section', path: `/s/${section.slug}`, title: t.of(section, 'name'), description: t.of(section, 'about'), body, preview, image: products[0]?.photos[0] && photoUrl(products[0].photos[0], 'share') });
}

export function itemPage({ t, shop, request, product, preview }) {
  const link = linker(t, shop), { settings } = shop, name = t.of(product, 'name'), url = request.site + link(`/p/${product.slug}`);
  const words = messageWords(t, settings.shop.name), target = orderTarget(settings.contact), out = product.state === 'out';
  const first = product.variants.find((v) => v.qty > 0) || product.variants[0] || { colour: product.colours[0]?.name_en || '', size: '' };
  const colour = product.colours.find((c) => c.name_en === first.colour);
  const line = { name, code: product.code, colour: colour ? t.of(colour, 'name') : '', size: '', qty: 1, price: product.cost.now };
  const orderUrl = withText(target, buildMessage(words, [line], { link: url, ask: out }));
  const others = channels(settings.contact).filter((c) => c.key !== target.key);
  const chart = product.sizes.length ? product.section.size_chart : null;
  const related = product.section.products.filter((p) => p !== product && p.photos.length).slice(0, 4);
  const photos = product.photos;
  const body = html`<article class="item" data-item>
<div class="gallery"><div class="gallery-track" data-track tabindex="0" aria-label="${name}">${photos.length ? photos.map((f, i) => html`<figure data-colour="${f.colour}" style="--tone:${/^#[0-9a-f]{6}$/i.test(f.tone) ? f.tone : '#e6ece7'}"><img src="${photoUrl(f, 'full')}" alt="${name}${f.colour ? `, ${f.colour}` : ''}" width="${f.w || 800}" height="${f.h || 1000}" ${raw(i ? 'loading="lazy"' : 'fetchpriority="high"')} decoding="async" data-zoom></figure>`) : html`<figure><span class="photo-none"></span></figure>`}</div>
${photos.length > 1 ? html`<div class="thumbs">${photos.map((f, i) => html`<button type="button" data-thumb="${i}" aria-label="${t('photo_of', { n: i + 1 })}"${i ? '' : raw(' aria-current="true"')}><img src="${photoUrl(f, 'small')}" alt="" width="80" height="100" loading="lazy"></button>`)}</div>` : ''}</div>
<div class="info">
<p class="crumb"><a href="${link(`/s/${product.section.slug}`)}">${t.of(product.section, 'name')}</a></p>
<h1>${name}</h1>
<p class="item-price">${priceTag(t, product.cost)}${product.cost.was ? html`<span class="save">${t('you_save', { x: t.money(product.cost.was - product.cost.now) })}</span>` : ''}</p>
${product.cost.until ? html`<p class="until">${t('offer_until', { date: t.date(product.cost.until) })}</p>` : ''}
<p class="item-meta"><span class="stock stock-${product.state}" data-stock>${stockWords(t, product) || t('in_stock')}</span><span>${t('code')} ${product.code}</span></p>
<form class="choose" data-choose>
${product.colours.length ? html`<fieldset><legend>${t('colour')}: <b data-colour-name>${colour ? t.of(colour, 'name') : ''}</b></legend><div class="choices">${product.colours.map((c) => html`<label class="swatch swatch-big" title="${t.of(c, 'name')}"><input type="radio" name="colour" value="${c.name_en}" aria-label="${t.of(c, 'name')}"${c.name_en === first.colour ? raw(' checked') : ''}><span style="--c:${hexOk(c.hex)}"></span></label>`)}</div></fieldset>` : ''}
${product.sizes.length ? html`<fieldset><legend>${t('size')}${chart ? html`<button type="button" class="text-button" data-open="size-chart">${icon('ruler', 16)}${t('size_chart')}</button>` : ''}</legend><div class="choices">${product.sizes.map((s) => html`<label class="chip chip-big"><input type="radio" name="size" value="${s}"><span>${s}</span></label>`)}</div></fieldset>` : ''}
<div class="qty"><span id="qty-label">${t('quantity')}</span><div role="group" aria-labelledby="qty-label"><button type="button" data-less aria-label="${t('less')}">${icon('minus', 18)}</button><output data-qty>1</output><button type="button" data-more aria-label="${t('more')}">${icon('plus', 18)}</button></div></div>
</form>
${orderBox(t, { url: orderUrl, channel: target, out, inline: true })}
<p class="order-hint">${orderHint(t, target)}</p>
<div class="also"><button type="button" class="put" data-put${out ? raw(' disabled') : ''}>${icon('bag', 20)}<span>${t('put_in')}</span></button>
${others.length ? html`<div class="ways"><span>${t('other_ways')}</span>${others.map((c) => html`<a class="logo-dot" href="${withText(c, buildMessage(words, [line], { link: url, ask: out }))}" data-order="${c.key}" aria-label="${c.name}"${c.key === 'phone' ? '' : raw(' target="_blank" rel="noopener"')}>${icon(c.key, 22)}</a>`)}</div>` : ''}</div>
<section class="item-delivery"><h2>${icon('truck', 20)}${t('delivery')}</h2>${deliveryTable(t, settings.delivery)}</section>
${t.of(product, 'about') ? html`<section class="item-about"><h2>${t('about_item')}</h2><div class="prose">${prose(t.of(product, 'about'))}</div></section>` : ''}
<p class="item-end">${t.of(settings.pages, 'returns') ? html`<a href="${link('/how-to-order')}#returns">${t('returns')}</a>` : ''}<button type="button" class="text-button" data-share>${icon('share', 18)}${t('share')}</button></p>
</div></article>
${chart?.rows?.length ? html`<dialog class="sheet" id="size-chart" aria-labelledby="chart-title"><div class="sheet-head"><h2 id="chart-title">${t('size_chart')}</h2><button type="button" data-close aria-label="${t('close')}">${icon('close')}</button></div><p>${t('size_note')}</p><table><thead><tr>${(t.lang === 'bn' && chart.cols_bn?.some(Boolean) ? chart.cols_bn : chart.cols_en).map((c) => html`<th scope="col">${c}</th>`)}</tr></thead><tbody>${chart.rows.map((r) => html`<tr>${r.map((v, i) => (i ? html`<td>${t.num(v)}</td>` : html`<th scope="row">${v}</th>`))}</tr>`)}</tbody></table></dialog>` : ''}
<dialog class="lightbox" id="lightbox" aria-label="${name}"><button type="button" data-close aria-label="${t('close')}">${icon('close', 26)}</button><div class="lightbox-in"><img alt="${name}"></div></dialog>
${related.length ? html`<section class="rack"><header><h2>${t('more_from', { name: t.of(product.section, 'name') })}</h2></header><ul class="grid">${related.map((p) => card(t, link, p))}</ul></section>` : ''}
<script type="application/json" id="item">${data({ ...forBrowser(product, t), url })}</script>`;
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name, sku: product.code, description: t.of(product, 'about').slice(0, 500), image: photos.slice(0, 5).map((f) => request.site + photoUrl(f, 'full')), brand: { '@type': 'Brand', name: settings.shop.name },
    offers: { '@type': 'Offer', price: product.cost.now, priceCurrency: 'BDT', availability: `https://schema.org/${out ? 'OutOfStock' : 'InStock'}`, url, ...(product.cost.until ? { priceValidUntil: product.cost.until } : {}) } };
  return layout({ t, shop, request, page: 'item', path: `/p/${product.slug}`, title: name, description: `${t.money(product.cost.now)}. ${t.of(product, 'about').split('\n')[0]}`, body, preview, ld, image: photos[0] && photoUrl(photos[0], 'share'), order: { inline: true, price: product.cost.now } });
}

export function searchPage({ t, shop, request, query }) {
  const link = linker(t, shop), found = query ? searchProducts(shop, query) : [];
  const body = html`<section class="rack rack-page"><header><h1>${t('search')}</h1></header>
<form class="search" action="${link('/search')}" role="search"><input type="search" name="q" value="${query}" placeholder="${t('search_hint')}" aria-label="${t('search')}" maxlength="60" autocomplete="off"><button>${icon('search', 24)}<span>${t('search')}</span></button></form>
${query ? html`<p class="found" role="status">${found.length ? t('results', { n: found.length, q: query }) : t('no_results', { q: query })}</p>` : ''}
<ul class="grid">${(found.length ? found : shop.products.filter((p) => p.photos.length).slice(0, 8)).map((p) => card(t, link, p))}</ul></section>`;
  return layout({ t, shop, request, page: 'search', path: '/search', title: t('search'), body, noindex: true });
}

export function jhuliPage({ t, shop, request }) {
  const link = linker(t, shop), target = orderTarget(shop.settings.contact);
  const body = html`<section class="jhuli" data-jhuli><header><h1>${t('my_jhuli')}</h1><p data-full hidden>${t('jhuli_d')}</p></header>
<div data-empty><p class="empty">${t('jhuli_empty')}. ${t('jhuli_empty_d')}</p><a class="see-all" href="${link('/')}">${t('look_around')}</a></div>
<div class="jhuli-in" data-full hidden><ul class="jhuli-list" data-list></ul>
<div class="jhuli-sum"><fieldset><legend>${t('where')}</legend>${['inside', 'outside'].map((a, i) => html`<label class="chip chip-big"><input type="radio" name="area" value="${a}"${i ? '' : raw(' checked')}><span>${t(a)} ${t.money(shop.settings.delivery[a])}</span></label>`)}</fieldset>
<dl><div><dt>${t('items_price')}</dt><dd data-items></dd></div><div><dt>${t('delivery')}</dt><dd data-charge></dd></div><div class="jhuli-total"><dt>${t('total')}</dt><dd data-total></dd></div></dl>
${orderBox(t, { url: target.url, channel: target, inline: true })}<p class="order-hint">${orderHint(t, target)}</p></div></div></section>`;
  return layout({ t, shop, request, page: 'jhuli', path: '/jhuli', title: t('my_jhuli'), body, noindex: true, order: { inline: true } });
}

export function lostPage({ t, shop, request }) {
  const link = linker(t, shop);
  const body = html`<section class="rack rack-page"><header><h1>${t('lost')}</h1><p>${t('lost_d')}</p></header><ul class="grid">${shop.products.filter((p) => p.photos.length && p.stock > 0).slice(0, 8).map((p) => card(t, link, p))}</ul></section>`;
  return layout({ t, shop, request, page: 'lost', path: '/', title: t('lost'), body, noindex: true });
}
