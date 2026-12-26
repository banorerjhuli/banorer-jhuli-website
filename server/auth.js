// Login, "remember this device", roles and lock-out.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { rpc } from './db.js';
import { setupCode } from './config.js';
import { cookie, cookies, isHttps, sha256, siteUrl } from './lib/http.js';
import { checkCode, unlock } from './lib/totp.js';
import { placeText, readDevice, readPlace } from './lib/device.js';
import { mailReady, sendMail } from './lib/mail.js';

const derive = promisify(scrypt);
const COST = { N: 32768, r: 8, p: 1, maxmem: 80 * 1024 * 1024 };

export class Refuse extends Error {
  constructor(message, status = 400, extra = {}) { super(message); this.status = status; this.extra = extra; }
}

export async function hashPassword(password) {
  const salt = randomBytes(16), key = await derive(password.normalize('NFKC'), salt, 64, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function isPassword(password, stored) {
  const [kind, N, r, p, salt, key] = String(stored).split('$');
  if (kind !== 'scrypt') return false;
  const want = Buffer.from(key, 'base64url');
  const got = await derive(String(password).normalize('NFKC'), Buffer.from(salt, 'base64url'), want.length, { N: Number(N), r: Number(r), p: Number(p), maxmem: COST.maxmem });
  return timingSafeEqual(got, want);
}

export function goodPassword(password) {
  const text = String(password || '');
  if (text.length < 10) throw new Refuse('Use at least 10 characters for the password.');
  if (text.length > 200) throw new Refuse('That password is too long.');
  if (/^(.)\1+$/.test(text) || /^(0?1234567890?|password\d*|qwertyuiop?|banorer ?jhuli\d*)$/i.test(text) || /^(?:\+?88)?01\d{9}$/.test(text)) throw new Refuse('That password is too easy to guess. Try three unrelated words with a number.');
  return text;
}

const same = (a, b) => { const x = Buffer.from(sha256(String(a))), y = Buffer.from(sha256(String(b))); return timingSafeEqual(x, y); };
function checkSetupCode(code) {
  const right = setupCode();
  if (right.length < 16) throw new Refuse('SETUP_CODE in Vercel is missing or shorter than 16 characters. Add it in Vercel, then redeploy.', 503);
  return same(String(code || '').trim(), right);
}

// The __Host- name makes the browser refuse this cookie from any other domain or without https.
const cookieName = (request) => (isHttps(request) ? '__Host-bj' : 'bj_local');
const where = (request, ctx) => {
  const d = readDevice(request.headers.get('user-agent') || '', { model: (request.headers.get('sec-ch-ua-model') || '').replace(/"/g, '') });
  return { ip: ctx.ip, place: placeText(readPlace(ctx.geo)), device: `${d.browser} on ${d.device}` };
};

export async function currentUser(request, ctx) {
  const token = cookies(request)[cookieName(request)];
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const { ip, place } = where(request, ctx);
  return rpc('bj_auth_check', { token_hash: sha256(token), ip, place });
}

async function openSession(request, ctx, user, { remember, attempt = null, step = null }) {
  const token = randomBytes(32).toString('base64url'), at = where(request, ctx);
  const session = await rpc('bj_auth_login', { user_id: user.id, token_hash: sha256(token), ...at, remember: Boolean(remember), attempt, step });
  await rpc('bj_log', { by: user.name, words: `Logged in with ${at.device}${at.place ? `, ${at.place}` : ''}${remember ? ' (remembered for 30 days)' : ''}` });
  if (!session.known && mailReady()) {
    await sendMail({ subject: `New login to your shop dashboard: ${at.device}`, text: `${user.name} just logged in to ${siteUrl(request)}/monitor\n\nDevice: ${at.device}\nPlace: ${at.place || 'unknown'} (from IP ${at.ip})\n\nIf this was not you:\n1. Open ${siteUrl(request)}/monitor/settings\n2. Press "Log out" next to this device\n3. Change your password` });
  }
  return [
    cookie(request, cookieName(request), token, { days: remember ? 30 : null }),
    cookie(request, 'bj_own', '1', { days: 365 }), // your own phone is not counted as a visitor
  ];
}

async function attemptFrom(request, ctx) {
  const { ip, place } = where(request, ctx);
  const attempt = await rpc('bj_auth_attempt', { ip, place });
  if (attempt.locked) throw new Refuse(`Too many wrong tries. Wait ${attempt.wait} minutes and try again.`, 429, { locked: true, wait: attempt.wait });
  return attempt;
}
const triesLeft = (n) => (n > 0 ? `${n} ${n === 1 ? 'try' : 'tries'} left.` : 'Login is now locked for 15 minutes.');

export async function login(request, ctx, { password, code, remember }) {
  if (!password) throw new Refuse('Type your password.');
  const attempt = await attemptFrom(request, ctx);
  // every account is checked, so the time it takes says nothing about which one was close
  let user = null;
  for (const u of attempt.users) if (await isPassword(password, u.hash)) user = u;
  if (!user) throw new Refuse(`Wrong password. ${triesLeft(attempt.left)}`, 401);
  let step = null;
  if (user.totp) {
    if (!code) { await rpc('bj_auth_forgive', { attempt: attempt.attempt }); return { need_code: true }; }
    let secret;
    try { secret = unlock(user.totp, setupCode()); } catch { throw new Refuse('The phone code can not be checked because SETUP_CODE was changed. Use "Forgot password" to start again.', 409); }
    step = checkCode(secret, code, Number(user.totp_step));
    if (step === null) throw new Refuse(`Wrong code. ${triesLeft(attempt.left)}`, 401, { need_code: true });
  }
  return { cookies: await openSession(request, ctx, user, { remember, attempt: attempt.attempt, step }) };
}

export async function setup(request, ctx, { code, name, password, remember }) {
  const attempt = await attemptFrom(request, ctx);
  if (!checkSetupCode(code)) throw new Refuse(`That is not the SETUP_CODE you saved in Vercel. ${triesLeft(attempt.left)}`, 401);
  goodPassword(password);
  const user = await rpc('bj_auth_setup', { name: String(name || '').trim().slice(0, 40) || 'Owner', hash: await hashPassword(password) });
  return { cookies: await openSession(request, ctx, user, { remember, attempt: attempt.attempt }) };
}

/** Forgot password: only someone who can open your Vercel account knows the setup code. */
export async function resetPassword(request, ctx, { code, password }) {
  const attempt = await attemptFrom(request, ctx);
  if (!checkSetupCode(code)) throw new Refuse(`That is not the SETUP_CODE you saved in Vercel. ${triesLeft(attempt.left)}`, 401);
  goodPassword(password);
  const owner = attempt.users.find((u) => u.role === 'owner');
  if (!owner) throw new Refuse('There is no owner yet.');
  await rpc('bj_user_save', { id: owner.id, hash: await hashPassword(password), totp: '' });
  await rpc('bj_log', { by: owner.name, words: 'Password was reset with the setup code' });
  return { cookies: await openSession(request, ctx, owner, { remember: false, attempt: attempt.attempt }) };
}

export async function logout(request) {
  const token = cookies(request)[cookieName(request)];
  if (token) await rpc('bj_auth_logout', { token_hash: sha256(token) });
  return { cookies: [cookie(request, cookieName(request), '', { days: 0 })] };
}
