// Makes three small copies of a photo on your phone before sending it. This also removes the GPS location phones hide in photos.
import { sendPhoto } from './api.js';

const toBlob = (canvas, type, quality) => new Promise((ok) => { canvas.toBlob(ok, type, quality); });

function draw(image, w, h, fill, box) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high';
  if (fill) { c.fillStyle = fill; c.fillRect(0, 0, w, h); }
  c.drawImage(image, ...(box || [0, 0, w, h])); return canvas;
}

/** Average colour of the photo's edge, used behind the photo while it loads. */
function edgeTone(image) {
  const c = draw(image, 24, 24).getContext('2d').getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (x < 2 || x > 21 || y < 2 || y > 21) { const i = (y * 24 + x) * 4; r += c[i]; g += c[i + 1]; b += c[i + 2]; n++; }
  return `#${[r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('')}`;
}

export async function uploadPhoto(file) {
  if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|avif)$/i.test(file.name)) throw new Error(`${file.name} is not a photo.`);
  let image;
  try { image = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(`${file.name} can not be opened here. Save it as JPG and try again.`); }
  const { width: w, height: h } = image, tone = edgeTone(image), fit = (max) => { const k = Math.min(1, max / Math.max(w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };
  if (Math.max(w, h) < 300) throw new Error(`${file.name} is too small. Use a photo at least 800 pixels wide.`);
  // Safari can not write WebP, it silently gives PNG; then JPG is used
  const webp = (await toBlob(draw(image, 4, 4), 'image/webp', 0.8))?.type === 'image/webp', type = webp ? 'image/webp' : 'image/jpeg', white = webp ? '' : '#ffffff';
  let quality = 0.84, full = await toBlob(draw(image, ...fit(1600), white), type, quality);
  while (full.size > 1_400_000 && quality > 0.4) { quality -= 0.12; full = await toBlob(draw(image, ...fit(1600), white), type, quality); }
  const small = await toBlob(draw(image, ...fit(720), white), type, 0.8);
  const k = Math.min(1200 / w, 630 / h), share = await toBlob(draw(image, 1200, 630, tone, [(1200 - w * k) / 2, (630 - h * k) / 2, w * k, h * k]), 'image/jpeg', 0.82);
  image.close?.();
  return sendPhoto({ full, small, share }, tone);
}
