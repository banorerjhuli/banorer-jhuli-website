// Draws a QR code in the browser, so the secret inside it never goes to another website.
// Byte mode, error correction M, versions 1 to 10 (enough for about 210 characters).

const EC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const raw = (v) => { let n = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; } return n; };
const dataBytes = (v) => Math.floor(raw(v) / 8) - EC[v - 1] * BLOCKS[v - 1];
const times = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };

function remainder(data, degree) {
  const poly = new Array(degree).fill(0); poly[degree - 1] = 1; let root = 1;
  for (let i = 0; i < degree; i++) { for (let j = 0; j < degree; j++) { poly[j] = times(poly[j], root); if (j + 1 < degree) poly[j] ^= poly[j + 1]; } root = times(root, 2); }
  const out = new Array(degree).fill(0);
  for (const b of data) { const f = b ^ out.shift(); out.push(0); poly.forEach((c, i) => { out[i] ^= times(c, f); }); }
  return out;
}

export function qrCode(text) {
  const bytes = [...new TextEncoder().encode(text)]; let v = 1;
  while (v <= 10 && dataBytes(v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v += 1;
  if (v > 10) throw new Error('Too long for this QR code');
  const bits = [], put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1); }, room = dataBytes(v) * 8;
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8)); put(0, Math.min(4, room - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < room / 8; pad ^= 0xec ^ 0x11) data.push(pad);
  const nb = BLOCKS[v - 1], ec = EC[v - 1], total = Math.floor(raw(v) / 8), short = nb - (total % nb), len = Math.floor(total / nb), blocks = []; let at = 0;
  for (let i = 0; i < nb; i++) { const d = data.slice(at, at + len - ec + (i < short ? 0 : 1)); at += d.length; const e = remainder(d, ec); if (i < short) d.push(null); blocks.push([...d, ...e]); }
  const stream = []; for (let i = 0; i < blocks[0].length; i++) for (const b of blocks) if (b[i] !== null) stream.push(b[i]);

  const size = v * 4 + 17, grid = Array.from({ length: size }, () => new Array(size).fill(false)), fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { grid[y][x] = Boolean(on); fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  if (v > 1) {
    const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, p = [6]; for (let q = size - 7; p.length < n; q -= step) p.splice(1, 0, q);
    p.forEach((x, i) => p.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  }
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const x = size - 11 + (i % 3), y = Math.floor(i / 3); set(x, y, (b >>> i) & 1); set(y, x, (b >>> i) & 1); } }
  const format = (mask) => {
    let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((mask << 10) | r) ^ 0x5412, bit = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i)); set(8, size - 8, true);
  };
  format(0);
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let i = 0; i < size; i++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - i : i; if (!fixed[y][x] && k < stream.length * 8) { grid[y][x] = ((stream[k >>> 3] >>> (7 - (k & 7))) & 1) === 1; k += 1; } } }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const flip = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[m](x, y) === 0) grid[y][x] = !grid[y][x]; };
  const ugly = () => {
    let s = 0, dark = 0;
    for (const get of [(a, b) => grid[a][b], (a, b) => grid[b][a]]) for (let a = 0; a < size; a++) { let run = 1; for (let b = 1; b <= size; b++) { if (b < size && get(a, b) === get(a, b - 1)) run += 1; else { if (run >= 5) s += run - 2; run = 1; } } }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { if (grid[y][x]) dark += 1; if (x && y && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y - 1][x - 1]) s += 3; }
    return s + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  };
  let best = 0, low = Infinity; for (let m = 0; m < 8; m++) { flip(m); format(m); const s = ugly(); if (s < low) { low = s; best = m; } flip(m); }
  flip(best); format(best);
  let path = ''; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (grid[y][x]) path += `M${x} ${y}h1v1h-1z`;
  return { size, path };
}
