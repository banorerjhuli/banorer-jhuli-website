// Small helpers for requests, cookies and answers.
import { createHash } from 'node:crypto';

export const sha256 = (text) => createHash('sha256').update(text).digest('hex');

export function cookies(request) {
  const out = {};
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const at = part.indexOf('=');
    if (at < 1) continue;
    try { out[part.slice(0, at).trim()] = decodeURIComponent(part.slice(at + 1).trim()); } catch { /* broken cookie */ }
  }
  return out;
}

export const isHttps = (request) => (request.headers.get('x-forwarded-proto') || new URL(request.url).protocol).startsWith('https');

export function cookie(request, name, value, { days = null, httpOnly = true, sameSite = 'Lax' } = {}) {
  const age = days === null ? '' : `; Max-Age=${Math.round(days * 86400)}`;
  return `${name}=${encodeURIComponent(value)}; Path=/${age}; SameSite=${sameSite}${httpOnly ? '; HttpOnly' : ''}${isHttps(request) ? '; Secure' : ''}`;
}

export function siteUrl(request) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || new URL(request.url).host;
  return `${isHttps(request) ? 'https' : 'http'}://${host.split(',')[0].trim()}`;
}

// A change is only accepted from your own pages, never from another website.
export function sameOrigin(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = request.headers.get('origin');
  if (origin) return origin === siteUrl(request);
  return site === 'same-origin' || request.headers.get('x-bj') === '1';
}

export function json(value, status = 200, headers = {}) {
  return new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
}

export async function readJson(request, limit = 1_000_000) {
  const text = await request.text();
  if (text.length > limit) throw Object.assign(new Error('TOO_BIG'), { status: 413 });
  if (!text) return {};
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { throw Object.assign(new Error('BAD_JSON'), { status: 400 }); }
}
