// Counts visits: IP address, city, device, where they came from and what they opened.
import { randomBytes } from 'node:crypto';
import { rpc, deletePhotos, photoFiles } from './db.js';
import { database, withDefaults } from './config.js';
import { cookie, cookies, readJson } from './lib/http.js';
import { isRobot, readDevice, readPlace } from './lib/device.js';

const PAID = /^(ad|ads|paid|cpc|ppc|paid[_-]?social|sponsored|boost)$/i;

export function whereFrom(q = {}, referrer = '', ua = '', host = '') {
  const medium = String(q.utm_medium || ''), campaign = String(q.utm_campaign || '').replace(/^\{\{.*\}\}$/, '').replace(/\+/g, ' ').trim();
  const paid = PAID.test(medium) || Boolean(campaign && /^(fb|ig|facebook|instagram|an|msg)$/i.test(q.utm_source || ''));
  const label = (name) => ({ source: paid ? `${name} ad` : name, medium: paid ? 'ad' : medium, campaign });
  const said = String(q.utm_source || '').toLowerCase();
  if (said) {
    if (/^(fb|facebook)/.test(said)) return label('Facebook');
    if (/^(ig|insta)/.test(said)) return label('Instagram');
    return label(said.charAt(0).toUpperCase() + said.slice(1, 40));
  }
  if (q.gclid) return { source: 'Google ad', medium: 'ad', campaign };
  if (q.ttclid) return { source: 'TikTok ad', medium: 'ad', campaign };
  let from = '';
  try { from = new URL(referrer).hostname.replace(/^www\./, ''); } catch { /* no referrer */ }
  if (from === host.replace(/^www\./, '').split(':')[0]) from = '';
  const known = [[/instagram/, 'Instagram'], [/messenger|^m\.me$/, 'Messenger'], [/facebook|^fb\./, 'Facebook'], [/google\./, 'Google'], [/bing\./, 'Bing'], [/tiktok/, 'TikTok'], [/youtube|youtu\.be/, 'YouTube'], [/whatsapp|wa\.me/, 'WhatsApp'], [/^t\.co$|twitter|x\.com/, 'X']];
  for (const [test, name] of known) if (test.test(from)) return label(name);
  if (from) return label(from);
  if (/Instagram/i.test(ua)) return label('Instagram');
  if (q.fbclid || /FBAN|FBAV|FB_IAB/i.test(ua)) return label('Facebook');
  return label('Direct');
}

const KINDS = new Set(['page', 'order', 'contact', 'search', 'jhuli', 'leave']);
const nothing = (headers = {}) => new Response(null, { status: 204, headers: { 'cache-control': 'no-store', ...headers } });

export async function track(request, ctx) {
  const ua = request.headers.get('user-agent') || '', jar = cookies(request);
  if (!database().ready || isRobot(ua) || jar.bj_own || jar.bj_off) return nothing();
  const b = await readJson(request, 6000);
  if (!KINDS.has(b.kind)) return nothing();
  const visitor = [jar.bj_v, b.v].find((v) => /^[a-z0-9]{16,40}$/.test(v || '')) || randomBytes(12).toString('hex');
  const device = readDevice(ua, { model: b.model, platformVersion: b.version }), place = readPlace(ctx.geo);
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
  const answer = await rpc('bj_track', {
    visitor, ip: ctx.ip, ...place, device: device.device, device_type: device.type, os: device.os, browser: device.browser,
    lang: b.lang, screen: b.screen, net: b.net, ...whereFrom(b.q || {}, b.ref || '', ua, host), referrer: String(b.ref || '').split('?')[0],
    kind: b.kind, path: String(b.path || '/').split('?')[0], product_id: /^[0-9a-f-]{36}$/.test(b.item || '') ? b.item : null, detail: b.detail,
  });
  if (answer?.cleanup) await cleanUp().catch((error) => console.error('clean-up', error.code || error.message));
  return nothing(jar.bj_v === visitor ? {} : { 'set-cookie': cookie(request, 'bj_v', visitor, { days: 365 }) });
}

export const stopCounting = (request) => nothing({ 'set-cookie': cookie(request, 'bj_off', '1', { days: 365 }) });

/** Runs once a day, started by the first visitor: deletes old IP addresses and old trash. */
export async function cleanUp() {
  const { visitors } = withDefaults(await rpc('bj_settings'));
  const done = await rpc('bj_cleanup', { keep_days: visitors.keep_days });
  if (done.photos.length) await deletePhotos(done.photos.flatMap(photoFiles));
  return done;
}
