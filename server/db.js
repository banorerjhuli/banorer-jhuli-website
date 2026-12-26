// Talks to Supabase. Only this file knows the secret key, and it only runs on the server.
import { database } from './config.js';

export class DbError extends Error {
  constructor(code, { status = 500, detail = null, info = '' } = {}) {
    super(code);
    this.code = code; this.status = status; this.detail = detail; this.info = info;
  }
}

function headers(key, extra) {
  // New "sb_secret_" keys and the old service_role keys are both accepted this way.
  return { apikey: key, authorization: `Bearer ${key}`, ...extra };
}

async function send(path, options, ms = 12000) {
  const { url, key, ready } = database();
  if (!ready) throw new DbError('NOT_CONNECTED', { status: 503 });
  try {
    return await fetch(url + path, { ...options, headers: headers(key, options.headers), signal: AbortSignal.timeout(ms) });
  } catch (error) {
    throw new DbError('DB_OFFLINE', { status: 503, info: String(error?.message || error) });
  }
}

/** Runs one database function from supabase/schema.sql */
export async function rpc(name, p) {
  const answer = await send(`/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(p === undefined ? {} : { p }),
  });
  const text = await answer.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (answer.ok) return body;

  const code = body?.code || '';
  if (code === 'P0001') {
    let detail = body.details || null;
    try { detail = JSON.parse(detail); } catch { /* plain text */ }
    throw new DbError(body.message, { status: 409, detail });
  }
  if (code === 'PGRST202' || code === '42883' || code === '42P01' || code === 'PGRST205') throw new DbError('NO_TABLES', { status: 503, info: body?.message });
  if (answer.status === 401 || answer.status === 403 || code === '42501') throw new DbError('BAD_KEY', { status: 503, info: body?.message || text.slice(0, 200) });
  if (answer.status >= 520 || answer.status === 503 || answer.status === 540) throw new DbError('DB_OFFLINE', { status: 503, info: text.slice(0, 200) });
  if (code.startsWith('22') || code.startsWith('23')) throw new DbError('BAD_INPUT', { status: 400, info: body?.message });
  throw new DbError('DB_ERROR', { status: 500, info: `${answer.status} ${code} ${body?.message || text.slice(0, 200)}` });
}

const BUCKET = 'media';

export async function savePhoto(path, bytes, type) {
  const put = () => send(`/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', headers: { 'content-type': type, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' }, body: bytes }, 25000);
  let answer = await put();
  if (!answer.ok) {
    const text = await answer.text();
    if (!/bucket not found/i.test(text)) throw new DbError('PHOTO_NOT_SAVED', { status: 502, info: text.slice(0, 200) });
    // first photo ever: make the private photo folder
    const made = await send('/storage/v1/bucket', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false, file_size_limit: 5_000_000, allowed_mime_types: ['image/webp', 'image/jpeg', 'image/png'] }) });
    if (!made.ok && !/exists|duplicate/i.test(await made.text())) throw new DbError('PHOTO_NOT_SAVED', { status: 502, info: 'bucket' });
    answer = await put();
    if (!answer.ok) throw new DbError('PHOTO_NOT_SAVED', { status: 502, info: (await answer.text()).slice(0, 200) });
  }
}

export const loadPhoto = (path) => send(`/storage/v1/object/${BUCKET}/${path}`, { method: 'GET' }, 20000);

export async function deletePhotos(paths) {
  if (!paths.length) return;
  await send(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: paths }) });
}

export const photoFiles = (photo) => ['full', 'small', 'share'].map((size) => `p/${photo.id}-${size}.${size === 'share' ? 'jpg' : photo.ext}`);
