// npm test : checks the rules that must never break. No database is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoSnapshot } from '../server/demo-data.js';
import { readMessage } from '../dashboard/read-message.js';
import { bdPhone, messengerName } from '../server/order-link.js';
import { goodPassword, hashPassword, isPassword } from '../server/auth.js';
import { checkCode, lock, newSecret, unlock } from '../server/lib/totp.js';
import { html, prose } from '../server/lib/html.js';
import { inspect } from '../server/images.js';
import { readDevice, isRobot } from '../server/lib/device.js';
import { whereFrom } from '../server/track.js';
import { slugOf } from '../server/monitor.js';
import { handle } from '../server/app.js';

const items = demoSnapshot().products;
const ask = (path, options) => handle(new Request(`http://localhost${path}`, options), {});

test('phone numbers in every way people type them', () => {
  for (const typed of ['01712345678', '+880 1712-345678', '8801712345678', '০১৭১২৩৪৫৬৭৮', '1712345678']) assert.equal(bdPhone(typed), '01712345678', typed);
  for (const typed of ['', '12345', '01212345678', '017123456789']) assert.equal(bdPhone(typed), '', typed);
});

test('only a real page name opens the inbox', () => {
  for (const typed of ['banorerjhuli', 'https://www.facebook.com/banorerjhuli', 'https://m.me/banorerjhuli?ref=x']) assert.equal(messengerName(typed), 'banorerjhuli', typed);
  for (const typed of ['https://www.facebook.com/share/1Mdo8YbM55/', 'javascript:alert(1)', 'a b']) assert.equal(messengerName(typed), '', typed);
});

test('a pasted order message becomes an order', () => {
  const r = readMessage('Hi Banorer Jhuli! I want to order:\nPostman messenger bag (BJ-B01, Olive) x2 = ৳1,500\n\nName: Rafi Ahmed\nPhone: +880 1712 345678\nAddress: Kandirpar, Cumilla', items);
  assert.equal(r.name, 'Rafi Ahmed'); assert.equal(r.phone, '01712345678'); assert.equal(r.address, 'Kandirpar, Cumilla'); assert.equal(r.area, 'outside');
  assert.equal(r.items[0].product.code, 'BJ-B01'); assert.equal(r.items[0].colour, 'Olive'); assert.equal(r.items[0].qty, 2);
});

test('passwords are hashed and weak ones refused', async () => {
  const saved = await hashPassword('blue tiger 42 rain');
  assert.ok(saved.startsWith('scrypt$') && !saved.includes('tiger'));
  assert.equal(await isPassword('blue tiger 42 rain', saved), true); assert.equal(await isPassword('blue tiger 42 rainy', saved), false);
  for (const weak of ['short', '01712345678', 'password123', 'aaaaaaaaaaaa']) assert.throws(() => goodPassword(weak), weak);
});

test('phone code secrets are encrypted, and a wrong code is refused', () => {
  const secret = newSecret(), box = lock(secret, 'a setup code of 16+');
  assert.ok(!box.includes(secret)); assert.equal(unlock(box, 'a setup code of 16+'), secret); assert.throws(() => unlock(box, 'another setup code!!')); assert.equal(checkCode(secret, 'abcdef'), null);
});

test('text typed by people can not become code', () => {
  const evil = '</script><img src=x onerror=alert(1)>';
  assert.ok(!String(html`<p title="${evil}">${evil}</p>`).includes('<img')); assert.ok(!String(prose(`- ${evil}`)).includes('<img'));
});

test('files are judged by their content', () => {
  assert.equal(inspect(Buffer.from('<svg onload="alert(1)">'.repeat(9))), null);
  assert.equal(inspect(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3, 32, 0, 0, 3, 232, 8])).ext, 'png');
});

test('visitors: device, robot and where they came from', () => {
  const phone = 'Mozilla/5.0 (Linux; Android 14; SM-A155F Build/UP1A) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480]';
  assert.match(readDevice(phone).device, /SM-A155F/); assert.equal(isRobot('Googlebot/2.1'), true); assert.equal(isRobot(phone), false);
  assert.deepEqual(whereFrom({ utm_source: 'facebook', utm_medium: 'ad', utm_campaign: 'Eid+bags' }), { source: 'Facebook ad', medium: 'ad', campaign: 'Eid bags' });
  assert.equal(whereFrom({}, 'https://www.google.com/').source, 'Google');
});

test('web addresses are made from the name', () => { assert.equal(slugOf('  Logo Hoodie (XL)! '), 'logo-hoodie-xl'); assert.equal(slugOf('ব্যাগ'), ''); });

test('every page opens in both languages', async () => {
  for (const lang of ['', '/bn']) for (const path of ['/', '/s/bags', `/p/${items[0].slug}`, '/search?q=bag', '/jhuli', '/how-to-order', '/privacy']) {
    const r = await ask(lang + path), page = await r.text();
    assert.equal(r.status, 200, lang + path); assert.ok(!/undefined|\[object|NaN/.test(page.replace(/<script[\s\S]*?<\/script>/g, '')), lang + path); assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
  }
  assert.equal((await ask('/nothing-here')).status, 404);
});

test('the dashboard door is closed for strangers', async () => {
  const post = (body, headers = {}) => ask('/api/monitor', { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost', ...headers }, body: JSON.stringify(body) });
  assert.equal((await post({ do: 'overview' })).status, 403); // no sign that it comes from our own page
  assert.equal((await post({ do: 'overview' }, { 'x-bj': '1', origin: 'https://evil.example' })).status, 403);
  assert.ok([401, 403].includes((await ask('/api/monitor/export?what=all')).status)); assert.equal((await ask('/api/backup')).status, 401);
});
