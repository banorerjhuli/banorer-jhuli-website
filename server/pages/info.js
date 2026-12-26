// How to order, about us, privacy, and the page shown when the database is not reachable.
import { html, prose } from '../lib/html.js';
import { logo } from '../logo.js';
import { layout, asset } from './layout.js';
import { deliveryTable, steps } from './shop.js';

export function howPage({ t, shop, request }) {
  const { pages, delivery } = shop.settings, returns = t.of(pages, 'returns');
  const faq = (pages.faq || []).filter((f) => t.of(f, 'q') && t.of(f, 'a'));
  const body = html`<div class="words"><h1>${t('how_title')}</h1>${steps(t)}
<section id="delivery"><h2>${t('delivery')}</h2>${deliveryTable(t, delivery)}</section>
${returns ? html`<section id="returns"><h2>${t('returns')}</h2><div class="prose">${prose(returns)}</div></section>` : ''}
${faq.length ? html`<section id="questions"><h2>${t('faq')}</h2>${faq.map((f) => html`<details><summary>${t.of(f, 'q')}</summary><div class="prose">${prose(t.of(f, 'a'))}</div></details>`)}</section>` : ''}</div>`;
  return layout({ t, shop, request, page: 'how', path: '/how-to-order', title: t('how_title'), body });
}

export function aboutPage({ t, shop, request }) {
  const body = html`<div class="words"><h1>${t('about_us')}</h1><div class="prose">${prose(t.of(shop.settings.pages, 'about'))}</div></div>`;
  return layout({ t, shop, request, page: 'about', path: '/about', title: t('about_us'), body });
}

export function privacyPage({ t, shop, request }) {
  const { shop: { name, pixel }, contact, visitors } = shop.settings, bn = t.lang === 'bn', days = t.num(visitors.keep_days), pixelOn = /^\d{8,20}$/.test(pixel);
  const part = (en, enText, bnTitle, bnText) => html`<section><h2>${bn ? bnTitle : en}</h2><div class="prose">${prose(bn ? bnText : enText)}</div></section>`;
  const body = html`<div class="words"><h1>${t('privacy')}</h1>
${part('What we note when you visit', `When you open this website, ${name} saves:\n\n- your IP address and the city it points to (we never ask for your exact location)\n- the kind of phone or computer and browser you use\n- the pages you open and whether you tap an order button\n- the ad or website that brought you here\n\nWe do not see your name, your Facebook account or your messages through this website.`,
    'আপনি এলে আমরা যা লিখে রাখি', `এই ওয়েবসাইট খুললে ${name} সংরক্ষণ করে:\n\n- আপনার IP ঠিকানা এবং সেটি থেকে বোঝা যায় এমন শহরের নাম (আপনার সঠিক লোকেশন আমরা কখনো চাই না)\n- আপনার ফোন বা কম্পিউটার ও ব্রাউজারের ধরন\n- কোন পেজ খুলেছেন এবং অর্ডার বাটনে চাপ দিয়েছেন কি না\n- কোন বিজ্ঞাপন বা ওয়েবসাইট থেকে এসেছেন\n\nএই ওয়েবসাইট থেকে আমরা আপনার নাম, ফেসবুক অ্যাকাউন্ট বা মেসেজ দেখতে পাই না।`)}
${part('Why, and for how long', `We use this to learn which items people like and which ads work. IP addresses and visit details are deleted after ${days} days. Only daily totals stay.`, 'কেন এবং কতদিন', `মানুষ কোন পণ্য পছন্দ করে আর কোন বিজ্ঞাপন কাজ করে, তা বুঝতে এগুলো ব্যবহার করি। IP ঠিকানা ও ভিজিটের বিস্তারিত ${days} দিন পর মুছে যায়। শুধু প্রতিদিনের মোট সংখ্যা থাকে।`)}
${part('When you order', 'You order by message. The name, phone number and address you send us are used to deliver your order and to help you afterwards. We share them only with the delivery company.', 'অর্ডার করলে', 'আপনি মেসেজে অর্ডার করেন। যে নাম, ফোন নম্বর ও ঠিকানা পাঠান, তা শুধু ডেলিভারি আর পরবর্তী সহায়তার জন্য ব্যবহার করি। ডেলিভারি কোম্পানি ছাড়া কাউকে দিই না।')}
${pixelOn ? part('Meta Pixel', 'This website uses the Meta Pixel. It tells Facebook and Instagram which pages were opened, so our ads reach the right people. You can control this in your Facebook ad settings.', 'মেটা পিক্সেল', 'এই ওয়েবসাইটে মেটা পিক্সেল আছে। কোন পেজ খোলা হয়েছে তা ফেসবুক ও ইনস্টাগ্রামকে জানায়, যাতে বিজ্ঞাপন সঠিক মানুষের কাছে যায়। আপনার ফেসবুক অ্যাড সেটিংস থেকে এটি নিয়ন্ত্রণ করতে পারেন।') : ''}
<section><h2>${bn ? 'আপনার ইচ্ছা' : 'Your choice'}</h2><p>${bn ? 'চাইলে এই ফোন বা কম্পিউটারের ভিজিট গোনা বন্ধ করতে পারেন।' : 'You can stop us from counting visits from this phone or computer.'} <button type="button" class="text-button" data-dont-count>${bn ? 'আমার ভিজিট গুনবেন না' : 'Do not count my visits'}</button></p>
<p>${bn ? 'আপনার তথ্য দেখতে বা মুছতে চাইলে লিখুন:' : 'To see or delete what we have about you, write to'} ${contact.email ? html`<a href="mailto:${contact.email}">${contact.email}</a>` : name}</p></section></div>`;
  return layout({ t, shop, request, page: 'privacy', path: '/privacy', title: t('privacy'), body });
}

/** Works without the database, so it can always be shown. */
export function brokenPage({ t, facebook }) {
  return html`<!doctype html><html lang="${t.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Banorer Jhuli</title><link rel="stylesheet" href="${asset('site-style.css')}"></head>
<body class="broken"><main>${logo()}<h1>${t('broken')}</h1><p>${t('broken_d')}</p>${facebook ? html`<p><a href="${facebook}">Facebook</a></p>` : ''}</main></body></html>`;
}
