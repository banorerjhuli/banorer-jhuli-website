// Vercel starts here. Vercel adds the visitor's IP address and city to every request.
import { handle } from '../server/app.js';

/** vercel.json sends every address to this one function and repeats the address in "__path". */
function original(request) {
  const url = new URL(request.url), path = url.searchParams.get('__path');
  if (path === null) return request;
  url.searchParams.delete('__path');
  if (/^\/api(\/index(\.js)?)?\/?$/.test(url.pathname)) url.pathname = path;
  return new Request(url, request);
}

export default {
  fetch(request) {
    const h = (name) => request.headers.get(name) || '';
    return handle(original(request), {
      ip: h('x-real-ip') || h('x-forwarded-for').split(',')[0].trim(),
      geo: { country: h('x-vercel-ip-country'), region: h('x-vercel-ip-country-region'), city: h('x-vercel-ip-city') },
    });
  },
};
