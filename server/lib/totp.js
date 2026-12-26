// Phone codes (Google Authenticator and similar apps). Standard: RFC 6238.
import { createHmac, createCipheriv, createDecipheriv, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function newSecret() {
  let out = '';
  for (const byte of randomBytes(32)) out += LETTERS[byte % 32];
  return out;
}

function fromBase32(text) {
  let bits = 0, value = 0; const out = [];
  for (const c of text.toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    value = (value << 5) | LETTERS.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; value &= (1 << bits) - 1; }
  }
  return Buffer.from(out);
}

export function codeAt(secret, step) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const at = hash[19] & 15;
  return String((hash.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Returns the time step of a correct code, or null. Accepts a phone clock that is 30 seconds off. */
export function checkCode(secret, code, lastStep = 0, now = Date.now()) {
  const digits = String(code || '').replace(/\D/g, '');
  if (digits.length !== 6) return null;
  const step = Math.floor(now / 30000);
  for (const s of [step, step - 1, step + 1]) {
    if (s > lastStep && timingSafeEqual(Buffer.from(codeAt(secret, s)), Buffer.from(digits))) return s;
  }
  return null;
}

// The secret is stored locked with your SETUP_CODE, so a copy of the database alone is useless.
export function lock(text, password) {
  const salt = randomBytes(16), iv = randomBytes(12);
  const box = createCipheriv('aes-256-gcm', scryptSync(password, salt, 32), iv);
  const body = Buffer.concat([box.update(text, 'utf8'), box.final()]);
  return ['v1', salt, iv, box.getAuthTag(), body].map((x) => (typeof x === 'string' ? x : x.toString('base64url'))).join('.');
}

export function unlock(packed, password) {
  const [, salt, iv, tag, body] = packed.split('.').map((x, i) => (i ? Buffer.from(x, 'base64url') : x));
  const box = createDecipheriv('aes-256-gcm', scryptSync(password, salt, 32), iv);
  box.setAuthTag(tag);
  return Buffer.concat([box.update(body), box.final()]).toString('utf8');
}
