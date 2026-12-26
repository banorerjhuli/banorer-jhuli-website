// The locked door: first setup, login, phone code and forgotten password.
import React, { useEffect, useState } from 'react';
import { call } from '../api.js';
import { Button, Field, Text, Tick, toast } from '../ui.jsx';

const strength = (p) => { const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^\w]|\s/].filter((r) => r.test(p)).length, n = p.length + kinds * 2; return p.length < 10 ? 0 : n < 16 ? 1 : n < 22 ? 2 : 3; };
export function NewPassword({ value, onChange, label = 'New password' }) {
  const [show, set] = useState(false), s = strength(value);
  return <><Field label={label} hint={value ? ['Too short: use at least 10 characters', 'OK. Longer is stronger', 'Good', 'Very strong'][s] : 'At least 10 characters. Three random words and a number are easy to remember and hard to guess.'}><Text type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete="new-password" required /></Field><meter className="strength" min="0" max="3" value={value ? s : 0} aria-label="Password strength" /><Tick on={show} onChange={set}>Show password</Tick></>;
}

export function Door({ onIn, problem }) {
  const [door, setDoor] = useState(null), [mode, setMode] = useState('login'), [busy, setBusy] = useState(false), [error, setError] = useState(problem || '');
  const [f, setF] = useState({ password: '', code: '', setup: '', name: '', next: '', remember: true, demo: true, records: true }), [needCode, setNeedCode] = useState(false);
  const put = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const look = () => { setDoor(null); call('door').then((d) => (d.step === 'in' ? onIn() : setDoor(d))).catch((e) => setDoor({ step: 'problem', error: e.message })); };
  useEffect(look, []); // eslint-disable-line

  const send = (name, body) => async (event) => {
    event.preventDefault(); if (busy) return; setBusy(true); setError('');
    try {
      const r = await call(name, body());
      if (r.need_code) { setNeedCode(true); setBusy(false); return; }
      await onIn(); if (name === 'setup') toast('Welcome. Your shop is ready.');
    } catch (e) { setError(e.message); if (e.need_code) setNeedCode(true); setF((x) => ({ ...x, code: '' })); setBusy(false); }
  };
  const problemBox = error && <p className="door-error" role="alert">{error}</p>;

  let inside = <p className="soft">One moment</p>;
  if (door?.step === 'connect') inside = <><h1>Connect the database</h1><p>The website works, but the dashboard needs Supabase to save things.</p><ol className="door-steps"><li>Open Vercel, then your project, then Settings, then Environment Variables.</li><li>Add {!door.has_url && <code>SUPABASE_URL</code>}{!door.has_url && !door.has_key && ' and '}{!door.has_key && <code>SUPABASE_SECRET_KEY</code>} and <code>SETUP_CODE</code>.</li><li>Open Deployments and press Redeploy on the newest one.</li></ol><p>DEPLOY-GUIDE.md in your code shows every step.</p><Button kind="main" icon="refresh" onClick={look}>Check again</Button></>;
  else if (door?.step === 'problem') inside = <><h1>{{ NO_TABLES: 'One step left', BAD_KEY: 'The key was refused' }[door.code] || 'The database did not answer'}</h1>{door.code === 'NO_TABLES' ? <p>Open <code>supabase/schema.sql</code> from your code, copy all of it, paste it in the Supabase SQL Editor and press Run.</p> : door.code === 'DB_OFFLINE' ? <p>If your Supabase project is paused, open Supabase and press “Restore project”. Your data is safe.</p> : <p>{door.error}</p>}<Button kind="main" icon="refresh" onClick={look}>Check again</Button></>;
  else if (door?.step === 'setup') inside = (
    <form onSubmit={send('setup', () => ({ code: f.setup, name: f.name, password: f.next, remember: f.remember, demo: f.demo, records: f.demo && f.records }))}><h1>Create your owner account</h1><p>You do this only once.</p>
      {!door.has_code && <p className="door-error">Add <code>SETUP_CODE</code> (at least 16 characters) in Vercel and redeploy, then come back.</p>}
      <Field label="Setup code" hint="The SETUP_CODE you saved in Vercel. It proves this shop is yours."><Text type="password" value={f.setup} onChange={put('setup')} autoComplete="off" required /></Field>
      <Field label="Your name"><Text value={f.name} onChange={put('name')} autoComplete="given-name" required /></Field><NewPassword value={f.next} onChange={put('next')} label="Password for the dashboard" />
      <Tick on={f.demo} onChange={put('demo')}>Put demo items in the shop</Tick>{f.demo && <Tick on={f.records} onChange={put('records')}>Also add demo orders and visitors, so I can see how it looks</Tick>}<Tick on={f.remember} onChange={put('remember')}>Remember this device for one month</Tick>
      {problemBox}<Button kind="main" type="submit" busy={busy || !door.has_code}>{busy ? 'Filling the shelves' : 'Open my shop'}</Button></form>);
  else if (door?.step === 'login' && mode === 'login') inside = (
    <form onSubmit={send('login', () => ({ password: f.password, code: f.code, remember: f.remember }))}><h1>{needCode ? 'Phone code' : 'Monitor'}</h1>
      {needCode ? <Field label="6-digit code" hint="Open your authenticator app and type the newest code."><Text value={f.code} onChange={put('code')} inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus required /></Field> : <Field label="Password"><Text type="password" value={f.password} onChange={put('password')} autoComplete="current-password" autoFocus required /></Field>}
      <Tick on={f.remember} onChange={put('remember')}>Remember this device for one month</Tick>{problemBox}<Button kind="main" type="submit" busy={busy}>Log in</Button>
      <button type="button" className="text-button" onClick={() => { setMode('reset'); setError(''); }}>Forgot password</button></form>);
  else if (door?.step === 'login') inside = (
    <form onSubmit={send('reset', () => ({ code: f.setup, password: f.next }))}><h1>New password</h1><p>You need the setup code you saved when you made the shop. Is it lost? Write a new <code>SETUP_CODE</code> in Vercel (Settings, Environment Variables), press Redeploy, and use the new one here.</p>
      <Field label="Setup code"><Text type="password" value={f.setup} onChange={put('setup')} autoComplete="off" required /></Field><NewPassword value={f.next} onChange={put('next')} />
      <p className="soft">This also logs out every device and turns off phone codes.</p>{problemBox}<Button kind="main" type="submit" busy={busy}>Save new password</Button><button type="button" className="text-button" onClick={() => { setMode('login'); setError(''); }}>Back to login</button></form>);
  return <div className="door"><img src="/brand/logo-white.svg" alt="Banorer Jhuli" width="240" height="134" /><section>{inside}</section></div>;
}
