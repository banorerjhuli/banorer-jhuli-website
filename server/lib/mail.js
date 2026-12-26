// Sends an email from your own Gmail. Optional: works only when GMAIL_USER and GMAIL_APP_PASSWORD are set in Vercel.
import { connect } from 'node:tls';
import { mailLogin } from '../config.js';

const encodeWord = (text) => `=?UTF-8?B?${Buffer.from(text).toString('base64')}?=`;
const oneLine = (text) => String(text).replace(/[\r\n]+/g, ' ');

export const mailReady = () => { const { user, pass } = mailLogin(); return Boolean(user && pass); };

export function sendMail({ to, subject, text }, server = { host: 'smtp.gmail.com', port: 465 }) {
  const { user, pass } = mailLogin();
  if (!user || !pass) return Promise.resolve(false);
  return new Promise((resolve) => {
    let finished = false, buffer = '', step = 0;
    const message = [
      `From: ${encodeWord('Banorer Jhuli')} <${user}>`, `To: <${oneLine(to || user)}>`, `Subject: ${encodeWord(oneLine(subject))}`, `Date: ${new Date().toUTCString()}`,
      'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '',
      Buffer.from(text).toString('base64').replace(/.{1,76}/g, '$&\r\n').trim(),
    ].join('\r\n');
    const talk = [
      [220, 'EHLO banorerjhuli'], [250, 'AUTH LOGIN'], [334, Buffer.from(user).toString('base64')], [334, Buffer.from(pass).toString('base64')],
      [235, `MAIL FROM:<${user}>`], [250, `RCPT TO:<${oneLine(to || user)}>`], [250, 'DATA'], [354, `${message}\r\n.`], [250, 'QUIT'], [221, null],
    ];
    const end = (ok) => { if (finished) return; finished = true; clearTimeout(timer); socket.destroy(); resolve(ok); };
    const socket = connect({ servername: server.host, ...server });
    const timer = setTimeout(() => end(false), 8000);
    socket.setEncoding('utf8');
    socket.on('error', () => end(false));
    socket.on('close', () => end(step >= 9));
    socket.on('data', (chunk) => {
      buffer += chunk;
      let line;
      while ((line = buffer.match(/^(\d{3})([ -]).*\r?\n/))) {
        buffer = buffer.slice(line[0].length);
        if (line[2] === '-') continue; // more lines follow
        if (Number(line[1]) !== talk[step][0]) return end(step >= 9);
        const next = talk[step][1]; step += 1;
        if (next === null) return end(true);
        socket.write(`${next}\r\n`);
      }
    });
  });
}
