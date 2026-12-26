// Runs the whole shop on your own computer: npm run dev, then open http://localhost:3000
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
if (!process.argv.includes('--no-build')) { process.argv.push('--watch'); await import('./build.js'); }
const { handle } = await import('../server/app.js');

const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const port = Number(process.env.PORT || 3000);

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const file = join('public', normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''));
  if (req.method === 'GET' && file.startsWith('public') && (await stat(file).catch(() => null))?.isFile()) {
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    return res.end(await readFile(file));
  }
  const chunks = []; for await (const c of req) chunks.push(c);
  const request = new Request(url, { method: req.method, headers: Object.entries(req.headers).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])), body: chunks.length ? Buffer.concat(chunks) : undefined });
  const answer = await handle(request, {
    ip: String(req.headers['x-test-ip'] || req.socket.remoteAddress).replace('::ffff:', ''),
    geo: { country: req.headers['x-test-country'] || 'BD', region: 'C', city: req.headers['x-test-city'] || 'Dhaka' },
  });
  const headers = {}; answer.headers.forEach((v, k) => { if (k !== 'set-cookie') headers[k] = v; });
  const set = answer.headers.getSetCookie(); if (set.length) headers['set-cookie'] = set;
  res.writeHead(answer.status, headers);
  res.end(Buffer.from(await answer.arrayBuffer()));
}).listen(port, () => console.log(`\n  Banorer Jhuli is open:  http://localhost:${port}\n  Dashboard:              http://localhost:${port}/monitor\n`));
