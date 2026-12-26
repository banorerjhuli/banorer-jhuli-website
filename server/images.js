// Product photos: checked on the way in, sent with a one-year cache on the way out.
import { randomUUID } from 'node:crypto';
import { rpc, savePhoto, loadPhoto, DbError } from './db.js';
import { Refuse } from './auth.js';

const NAME = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-(full|small|share)\.(webp|jpg|png)$/;
const TYPES = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

export async function servePhoto(name) {
  if (!NAME.test(name)) return null;
  const answer = await loadPhoto(`p/${name}`);
  if (!answer.ok) return null;
  return new Response(await answer.arrayBuffer(), { headers: { 'content-type': TYPES[name.split('.').pop()], 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' } });
}

/** Looks at the bytes, not at the file name. Returns the real type and size, or null. */
export function inspect(bytes) {
  const b = Buffer.from(bytes);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { ext: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return { ext: 'webp', w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { ext: 'webp', w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { ext: 'webp', w: 1 + (n & 0x3fff), h: 1 + ((n >> 14) & 0x3fff) }; }
    return null;
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    for (let i = 2; i < b.length - 9;) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const mark = b[i + 1];
      if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return { ext: 'jpg', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      if (mark === 0xff || (mark >= 0xd0 && mark <= 0xd9) || mark === 1) { i += mark === 0xff ? 1 : 2; continue; }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

export async function receivePhoto(request) {
  if (Number(request.headers.get('content-length') || 0) > 4_400_000) throw new Refuse('This photo is too big. Use one under 4 MB.', 413);
  let form;
  try { form = await request.formData(); } catch { throw new Refuse('The photo did not arrive. Try again.'); }
  const files = {};
  for (const size of ['full', 'small', 'share']) {
    const file = form.get(size);
    if (!file || typeof file === 'string') throw new Refuse('The photo did not arrive. Try again.');
    const bytes = new Uint8Array(await file.arrayBuffer()), info = inspect(bytes);
    if (!info || info.w < 1 || info.h < 1 || info.w > 6000 || info.h > 6000 || bytes.length > 3_500_000) throw new Refuse('This file is not a photo we can use. Use JPG, PNG or WebP.');
    files[size] = { bytes, ...info };
  }
  if (files.full.ext !== files.small.ext || files.share.ext !== 'jpg') throw new Refuse('The photo did not arrive correctly. Try again.');
  const id = randomUUID(), { ext } = files.full;
  await Promise.all(Object.entries(files).map(([size, f]) => savePhoto(`p/${id}-${size}.${f.ext}`, f.bytes, TYPES[f.ext])));
  const tone = String(form.get('tone') || '');
  try { return await rpc('bj_photo_add', { id, ext, w: files.full.w, h: files.full.h, tone: /^#[0-9a-f]{6}$/i.test(tone) ? tone : '' }); } catch (error) { if (error instanceof DbError) throw new Refuse('The photo could not be saved. Try again.', 502); throw error; }
}
