// Puts a backup back into a new, empty Supabase project.
//
//   npm run restore -- banorer-jhuli-2027-01-31.json.gz
//   npm run restore -- banorer-jhuli-2027-01-31.json.gz photos      (photos = the folder from Google Drive)
//
// Before this: run supabase/schema.sql in the new project, and write its SUPABASE_URL and SUPABASE_SECRET_KEY in the file .env
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

if (existsSync('.env')) for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]; }
const { rpc, savePhoto } = await import('../server/db.js');
const { database } = await import('../server/config.js');

const [file, photos] = process.argv.slice(2);
const stop = (words) => { console.error(`\n  ${words}\n`); process.exit(1); };
if (!file || !existsSync(file)) stop('Write the name of the backup file: npm run restore -- banorer-jhuli-2027-01-31.json.gz');
if (!database().ready) stop('Write SUPABASE_URL and SUPABASE_SECRET_KEY of the new project in the file .env first.');

const bytes = readFileSync(file), copy = JSON.parse((bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString('utf8'));
if (copy.app !== 'banorer-jhuli') stop('This is not a backup of this shop.');
console.log(`\n  Backup from ${new Date(copy.made_at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })}`);

// parents first, so every row finds what it belongs to
for (const table of ['settings', 'sections', 'products', 'variants', 'photos', 'reviews', 'customers', 'orders', 'order_items', 'stock_moves', 'money', 'daily_stats']) {
  const rows = copy.tables[table] || []; let added = 0;
  for (let i = 0; i < rows.length; i += 400) added += (await rpc('bj_restore', { table, rows: rows.slice(i, i + 400) })).added;
  console.log(`  ${table.padEnd(12)} ${added} of ${rows.length} put back`);
}

if (photos) {
  const names = readdirSync(photos).filter((n) => /^[0-9a-f-]{36}-(full|small|share)\.(webp|jpg|png)$/.test(n)), type = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
  for (const [i, n] of names.entries()) { await savePhoto(`p/${n}`, readFileSync(join(photos, n)), type[n.split('.').pop()]); if (i % 20 === 19) console.log(`  photos       ${i + 1} of ${names.length}`); }
  console.log(`  photos       ${names.length} files put back`);
}
console.log('\n  Done. Now open /monitor on your website and create the owner account again.\n');
