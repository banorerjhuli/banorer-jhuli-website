// The dashboard frame: login door, menu and pages.
import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { call } from './api.js';
import { App, Button, Confirms, go, Link, Toasts } from './ui.jsx';
import { Icon } from './icons.jsx';
import { Door } from './pages/door.jsx';
import { Overview } from './pages/overview.jsx';
import { Orders } from './pages/orders.jsx';
import { Customers } from './pages/customers.jsx';
import { Stock } from './pages/stock.jsx';
import { Website } from './pages/website.jsx';
import { Visitors } from './pages/visitors.jsx';
import { Ads, Money } from './pages/money.jsx';
import { Settings } from './pages/settings.jsx';

const PAGES = [
  ['', 'Overview', 'home', Overview, 'helper'], ['orders', 'Orders', 'orders', Orders, 'helper'], ['customers', 'Customers', 'customers', Customers, 'helper'], ['stock', 'Stock', 'stock', Stock, 'helper'], ['website', 'Website', 'website', Website, 'owner'],
  ['visitors', 'Visitors', 'visitors', Visitors, 'owner'], ['money', 'Money', 'money', Money, 'owner'], ['ads', 'Ads', 'ads', Ads, 'owner'], ['settings', 'Settings', 'settings', Settings, 'helper'],
];

class Safety extends React.Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error) { console.error(error); }
  render() { return this.state.broken ? <div className="empty"><p>This page stopped working. Your data is safe.</p><Button icon="refresh" onClick={() => location.reload()}>Reload</Button></div> : this.props.children; }
}

function Root() {
  const [me, setMe] = useState(undefined), [path, setPath] = useState(location.pathname), [menu, setMenu] = useState(false);
  const load = useCallback(async () => { try { setMe(await call('me')); } catch (error) { setMe(error.status === 401 ? null : { error: error.message }); } }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const route = () => { setPath(location.pathname); setMenu(false); }, out = () => setMe(null);
    addEventListener('popstate', route); addEventListener('bj-route', route); addEventListener('bj-logged-out', out);
    return () => { removeEventListener('popstate', route); removeEventListener('bj-route', route); removeEventListener('bj-logged-out', out); };
  }, []);
  const slug = path.replace(/^\/monitor\/?/, '').split('/')[0], mine = me?.user ? PAGES.filter((p) => p[4] === 'helper' || me.user.role === 'owner') : [], page = mine.find((p) => p[0] === slug) || mine[0];
  useEffect(() => { document.title = page ? `${page[1]} | Monitor` : 'Monitor'; }, [page?.[0]]); // eslint-disable-line

  if (me === undefined) return <p className="loading">Opening the dashboard</p>;
  if (!me?.user) return <><Door problem={me?.error} onIn={load} /><Toasts /></>;
  const Page = page[3];
  const link = ([s, name, icon]) => <Link key={s} to={s ? `/monitor/${s}` : '/monitor'} aria-current={page[0] === s ? 'page' : undefined}><Icon name={icon} size={21} /><span>{name}</span></Link>;
  const logout = async () => { await call('logout').catch(() => {}); setMe(null); go('/monitor'); };
  return (
    <App.Provider value={{ ...me, owner: me.user.role === 'owner', refresh: load, logout }}>
      <div className={`frame${menu ? ' frame-menu' : ''}`}>
        <nav className="side" aria-label="Dashboard">
          <a className="side-logo" href="/" target="_blank" rel="noopener" aria-label="Open the website"><Logo /></a>
          <div className="side-links">{mine.map(link)}</div>
          <div className="side-end"><a href="/?preview=1" target="_blank" rel="noopener"><Icon name="external" size={21} /><span>Open website</span></a><button type="button" onClick={logout}><Icon name="out" size={21} /><span>Log out</span></button><p>{me.user.name}{me.user.role === 'helper' ? ', helper' : ''}</p></div>
        </nav>
        <button type="button" className="side-shade" aria-label="Close menu" onClick={() => setMenu(false)} />
        <main className="page"><Safety key={path}><Page path={path} /></Safety></main>
        <nav className="tabs" aria-label="Main pages">{[mine[0], mine[1]].map(link)}<Link to="/monitor/orders/new" className="tab-new" aria-label="New order"><Icon name="plus" size={26} /></Link>{link(mine[3])}<button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu}><Icon name="more" size={21} /><span>More</span></button></nav>
      </div>
      <Toasts /><Confirms />
    </App.Provider>
  );
}

const Logo = () => <img src="/brand/logo-white.svg" alt="Banorer Jhuli" width="132" height="73" />;
createRoot(document.getElementById('app')).render(<Root />);
