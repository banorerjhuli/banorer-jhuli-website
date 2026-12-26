// Talks to the server. Every button in the dashboard goes through call().
import { useCallback, useEffect, useRef, useState } from 'react';

export class CallError extends Error {
  constructor(body, status) { super(body.error || 'Something went wrong. Try again.'); Object.assign(this, body); this.status = status; }
}

export async function call(name, body = {}) {
  let answer;
  try {
    answer = await fetch('/api/monitor', { method: 'POST', headers: { 'content-type': 'application/json', 'x-bj': '1' }, body: JSON.stringify({ do: name, ...body }) });
  } catch { throw new CallError({ error: 'No internet. Check your connection and try again.' }, 0); }
  const value = await answer.json().catch(() => ({}));
  if (!answer.ok) {
    if (answer.status === 401 && value.login) window.dispatchEvent(new Event('bj-logged-out'));
    throw new CallError(value, answer.status);
  }
  return value;
}

export async function sendPhoto(files, tone) {
  const form = new FormData();
  for (const [size, blob] of Object.entries(files)) form.append(size, blob, `${size}`);
  form.append('tone', tone);
  const answer = await fetch('/api/monitor/photo', { method: 'POST', headers: { 'x-bj': '1' }, body: form }).catch(() => null);
  if (!answer) throw new CallError({ error: 'No internet. The photo was not sent.' }, 0);
  const value = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new CallError(value.error ? value : { error: 'The photo is too big or could not be saved.' }, answer.status);
  return value;
}

/** Loads something for a page. Old numbers stay on screen while new ones load. */
export function useData(name, body = {}) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const turn = useRef(0), key = JSON.stringify(body);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    set((s) => ({ ...s, loading: true, error: null }));
    try { const data = await call(name, JSON.parse(key)); if (mine === turn.current) set({ data, error: null, loading: false }); return data; } catch (error) { if (mine === turn.current) set((s) => ({ ...s, error, loading: false })); return null; }
  }, [name, key]);
  useEffect(() => { load(); return () => { turn.current += 1; }; }, [load]);
  return { ...state, reload: load, set: (data) => set((s) => ({ ...s, data: typeof data === 'function' ? data(s.data) : data })) };
}
