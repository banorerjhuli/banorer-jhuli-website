// The front door: looks at the address and decides which page or action answers.
import { catalog, forBrowser } from './catalog.js';
import { database } from './config.js';
import { DbError } from './db.js';
import { currentUser } from './auth.js';
import { translator } from './i18n.js';
import { monitorApi } from './monitor.js';
import { servePhoto } from './images.js';
import { track, stopCounting } from './track.js';
import { backupApi, exportFile, slipsPage } from './files.js';
import { json, sameOrigin, siteUrl } from './lib/http.js';
import { asset, EARLY_HASH, FONTS } from './pages/layout.js';
import { homePage, itemPage, jhuliPage, lostPage, searchPage, sectionPage } from './pages/shop.js';
import { aboutPage, brokenPage, howPage, privacyPage } from './pages/info.js';
import { html, escape } from './lib/html.js';

const FOREVER = 'public, max-age=0, s-maxage=30, stale-while-revalidate=600';
const PRIVATE = 'private, no-store';
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function contentRules({ pixel = false, monitor = false } = {}) {
  const meta = pixel ? ' https://connect.facebook.net' : '';
  return [
    "default-src 'none'", `script-src 'self'${monitor ? '' : ` ${EARLY_HASH}`}${meta}`, "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com",
    `img-src 'self' data: blob:${pixel ? ' https://www.facebook.com' : ''}`, `connect-src 'self'${pixel ? ' https://www.facebook.com https://connect.facebook.net' : ''}`, "manifest-src 'self'", "form-action 'self'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'",
  ].join('; ');
}

const SAFE = {
  'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()', 'strict-transport-security': 'max-age=63072000; includeSubDomains', 'cross-origin-opener-policy': 'same-origin-allow-popups',
};

function show(page, { status = 200, cache = FOREVER, rules, headers = {} } = {}) {
  return new Response(String(page), { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache, 'content-security-policy': contentRules(rules), ...headers } });
}

const monitorShell = () => html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#062b19"><title>Monitor</title>
<link rel="icon" href="/brand/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/brand/icon-180.png"><link rel="manifest" href="/monitor.webmanifest">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${asset('monitor-style.css')}"></head>
<body><div id="app"><p class="loading">Opening the dashboard</p></div><noscript>The dashboard needs JavaScript.</noscript><script type="module" src="${asset('monitor.js')}"></script><link rel="stylesheet" href="${FONTS}"></body></html>`;

const manifest = (name, start) => json({
  name, short_name: name, start_url: start, scope: start === '/' ? '/' : '/monitor', display: 'standalone', background_color: '#062b19', theme_color: '#062b19',
  icons: [{ src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/brand/icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, 200, { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=3600' });

async function sitemap(site) {
  const shop = await catalog(), first = shop.settings.shop.lang, other = first === 'bn' ? 'en' : 'bn';
  const paths = ['/', '/how-to-order', ...shop.sections.map((s) => `/s/${s.slug}`), ...shop.products.map((p) => `/p/${p.slug}`)];
  const at = (lang, p) => site + (lang === first ? p : p === '/' ? `/${lang}` : `/${lang}${p}`);
  const entry = (lang, p) => `<url><loc>${escape(at(lang, p))}</loc><xhtml:link rel="alternate" hreflang="${first}" href="${escape(at(first, p))}"/><xhtml:link rel="alternate" hreflang="${other}" href="${escape(at(other, p))}"/></url>`;
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${paths.map((p) => entry(first, p) + entry(other, p)).join('')}</urlset>`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': FOREVER } });
}

async function customerPage(request, ctx, url) {
  let path = decodeURIComponent(url.pathname).replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  const prefix = path.match(/^\/(en|bn)(?=\/|$)/)?.[1];
  if (prefix) path = path.slice(3) || '/';

  // your own preview of drafts
  const wantsPreview = url.searchParams.has('preview');
  const preview = wantsPreview && database().ready ? (await currentUser(request, ctx))?.role === 'owner' : false;
  const shop = await catalog({ drafts: preview });
  const t = translator(prefix || shop.settings.shop.lang), site = siteUrl(request);
  const all = { t, shop, request: { site }, preview };
  const options = { rules: { pixel: /^\d{8,20}$/.test(shop.settings.shop.pixel) }, cache: wantsPreview ? PRIVATE : FOREVER };

  if (path === '/') return show(homePage(all), options);
  if (path === '/search') return show(searchPage({ ...all, query: (url.searchParams.get('q') || '').trim().slice(0, 60) }), options);
  if (path === '/jhuli') return show(jhuliPage(all), options);
  if (path === '/how-to-order') return show(howPage(all), options);
  if (path === '/privacy') return show(privacyPage(all), options);
  if (path === '/about' && t.of(shop.settings.pages, 'about')) return show(aboutPage(all), options);
  const [, kind, slug, more] = path.split('/');
  if (kind === 'p' && !more && shop.bySlug.has(slug)) return show(itemPage({ ...all, product: shop.bySlug.get(slug) }), options);
  if (kind === 's' && !more && shop.sectionBySlug.has(slug)) return show(sectionPage({ ...all, section: shop.sectionBySlug.get(slug) }), options);
  return show(lostPage(all), { ...options, status: 404 });
}

async function answer(request, ctx, url) {
  const { pathname: path } = url, { method } = request;

  if (path.startsWith('/api/')) {
    if (path === '/api/track' && method === 'POST') return sameOrigin(request) ? track(request, ctx) : json({}, 403);
    if (path === '/api/track/off' && method === 'POST') return sameOrigin(request) ? stopCounting(request) : json({}, 403);
    if (path === '/api/items' && method === 'GET') {
      const shop = await catalog(), t = translator(url.searchParams.get('lang') === 'bn' ? 'bn' : 'en');
      const ids = (url.searchParams.get('ids') || '').split(',').filter((x) => ID.test(x)).slice(0, 40);
      return json(ids.map((id) => shop.byId.get(id)).filter(Boolean).map((p) => forBrowser(p, t)), 200, { 'cache-control': FOREVER });
    }
    if (path === '/api/backup' && method === 'GET') return backupApi(request);
    if (path === '/api/monitor/export' && method === 'GET') {
      const user = await currentUser(request, ctx);
      if (user?.role !== 'owner') return json({ error: 'Only the owner can download this.' }, 403);
      return (await exportFile(url.searchParams.get('what'))) || json({ error: 'Not found' }, 404);
    }
    if (path === '/api/monitor') return monitorApi(request, ctx, '');
    if (path === '/api/monitor/photo') return monitorApi(request, ctx, 'photo');
    return json({ error: 'Not found' }, 404);
  }
  if (method !== 'GET' && method !== 'HEAD') return json({ error: 'Not allowed' }, 405, { allow: 'GET, HEAD' });

  if (path.startsWith('/img/')) return (await servePhoto(path.slice(5))) || new Response('Not found', { status: 404, headers: { 'cache-control': 'public, s-maxage=60' } });
  if (path === '/monitor/slips') {
    if (!(await currentUser(request, ctx))) return Response.redirect(`${siteUrl(request)}/monitor`, 302);
    return show(await slipsPage((url.searchParams.get('ids') || '').split(',').filter((x) => ID.test(x)).slice(0, 60)), { cache: PRIVATE, rules: { monitor: true }, headers: { 'x-robots-tag': 'noindex' } });
  }
  if (path === '/monitor' || path.startsWith('/monitor/')) return show(monitorShell(), { cache: PRIVATE, rules: { monitor: true }, headers: { 'x-robots-tag': 'noindex, nofollow' } });
  if (path === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl(request)}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  if (path === '/sitemap.xml') return sitemap(siteUrl(request));
  if (path === '/manifest.webmanifest') return manifest('Banorer Jhuli', '/');
  if (path === '/monitor.webmanifest') return manifest('Jhuli Monitor', '/monitor');
  if (path === '/favicon.ico') return Response.redirect(`${siteUrl(request)}/brand/icon-192.png`, 302);
  if (/\.(php|env|git|asp|aspx|jsp|cgi|sql|bak|zip)(\/|$)|^\/(wp-|\.)/i.test(path)) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, s-maxage=86400' } });
  return customerPage(request, ctx, url);
}

/** request: a standard Request. ctx: { ip, geo: { country, region, city } } from the hosting company. */
export async function handle(request, ctx = {}) {
  const url = new URL(request.url);
  let response;
  try {
    response = await answer(request, { ip: ctx.ip || '', geo: ctx.geo || {} }, url);
  } catch (error) {
    if (error instanceof URIError) response = json({ error: 'Bad address' }, 400);
    else {
      console.error(error instanceof DbError ? `database ${error.code} ${error.info}` : error);
      response = url.pathname.startsWith('/api/') ? json({ error: 'Try again in a minute.' }, 503) : show(brokenPage({ t: translator(url.pathname.startsWith('/bn') ? 'bn' : 'en'), facebook: 'https://www.facebook.com/share/1Mdo8YbM55/' }), { status: 503, cache: PRIVATE, headers: { 'retry-after': '60' } });
    }
  }
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SAFE)) if (!headers.has(name)) headers.set(name, value);
  return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers });
}
