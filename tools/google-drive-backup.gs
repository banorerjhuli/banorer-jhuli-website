/**
 * Banorer Jhuli: a copy of your shop in Google Drive, every night.
 *
 * What it does
 *   1. Saves customers, orders, stock, money and items as one small file in the
 *      Drive folder "Banorer Jhuli backup".
 *   2. Copies new product photos to the folder "photos" inside it.
 *   3. Keeps the last 30 nights and the first file of every month.
 *   4. Sends you an email if a backup fails.
 *
 * How to start: choose "start" in the list above and press Run.
 */
const SITE = 'PASTE-YOUR-WEBSITE-ADDRESS';
const KEY = 'PASTE-YOUR-BACKUP-KEY';
const FOLDER = 'Banorer Jhuli backup';

function start() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('nightly').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Dhaka').create();
  backup();
  Logger.log('Done. Look in Google Drive for the folder "' + FOLDER + '". From now on this runs every night by itself.');
}

function nightly() {
  const memory = PropertiesService.getScriptProperties();
  try {
    backup();
    memory.deleteProperty('failed');
  } catch (error) {
    const failed = Number(memory.getProperty('failed') || 0) + 1;
    memory.setProperty('failed', String(failed));
    // one bad night can be a short network problem; after that, tell the owner once a week
    if (failed === 2 || failed % 7 === 0) MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Banorer Jhuli: the backup did not work', 'The nightly backup failed ' + failed + ' times.\n\nReason: ' + error.message + '\n\nOpen ' + SITE + '/monitor/settings/backup to make a new backup key, and check that the website opens.');
  }
}

function backup() {
  const answer = UrlFetchApp.fetch(SITE + '/api/backup', { headers: { Authorization: 'Bearer ' + KEY }, muteHttpExceptions: true });
  const code = answer.getResponseCode();
  if (code === 401) throw new Error('The backup key is not valid any more.');
  if (code !== 200) throw new Error('The website answered with error ' + code + '.');

  const day = Utilities.formatDate(new Date(), 'Asia/Dhaka', 'yyyy-MM-dd');
  const file = answer.getBlob().setContentType('application/x-gzip');
  const copy = JSON.parse(Utilities.ungzip(file).getDataAsString('UTF-8'));
  if (copy.app !== 'banorer-jhuli' || !copy.tables || !copy.tables.orders) throw new Error('The backup file is not complete.');

  const folder = folderNamed(DriveApp.getRootFolder(), FOLDER), name = 'banorer-jhuli-' + day + '.json.gz';
  const same = folder.getFilesByName(name);
  while (same.hasNext()) same.next().setTrashed(true);
  folder.createFile(file.setName(name).setContentType('application/gzip'));
  tidy(folder);
  copyPhotos(folderNamed(folder, 'photos'), copy.tables.photos || []);
}

function folderNamed(parent, name) {
  const found = parent.getFoldersByName(name);
  return found.hasNext() ? found.next() : parent.createFolder(name);
}

function tidy(folder) {
  const files = [], all = folder.getFiles();
  while (all.hasNext()) { const f = all.next(), m = f.getName().match(/^banorer-jhuli-(\d{4}-\d{2})-(\d{2})\.json\.gz$/); if (m) files.push({ file: f, month: m[1], day: m[1] + '-' + m[2] }); }
  files.sort(function (a, b) { return a.day < b.day ? 1 : -1; });
  const firstOf = {};
  files.forEach(function (f) { firstOf[f.month] = f.day; }); // sorted newest first, so the last one written is the first of the month
  files.forEach(function (f, i) { if (i >= 30 && firstOf[f.month] !== f.day) f.file.setTrashed(true); });
}

function copyPhotos(folder, photos) {
  const have = {}, files = folder.getFiles(), started = Date.now(), missing = [];
  while (files.hasNext()) have[files.next().getName()] = true;
  photos.forEach(function (p) {
    if (p.url) return; // demo pictures are part of the code
    [p.id + '-full.' + p.ext, p.id + '-small.' + p.ext, p.id + '-share.jpg'].forEach(function (name) { if (!have[name]) missing.push(name); });
  });
  // Google stops a script after 6 minutes, so this stops after 4. The rest is copied the next night.
  for (let i = 0; i < missing.length && Date.now() - started < 240000; i += 12) {
    const names = missing.slice(i, i + 12);
    const answers = UrlFetchApp.fetchAll(names.map(function (name) { return { url: SITE + '/img/' + name, muteHttpExceptions: true }; }));
    answers.forEach(function (answer, k) { if (answer.getResponseCode() === 200) folder.createFile(answer.getBlob().setName(names[k])); });
  }
}
