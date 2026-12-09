import React, { useCallback, useEffect, useRef, useState } from 'react';
import './styles.css';

import { request } from './api';
import { DEMO_PASSWORD } from './demo';
import { parseHash, goTo } from './routes';
import Header from './components/Header';
import Footer from './components/Footer';
import ChatWidget from './components/ChatWidget';
import Toasts from './components/Toasts';
import HomeView from './views/HomeView';
import ApplyView from './views/ApplyView';
import LoginView from './views/LoginView';
import PortalView from './views/PortalView';
import TimesView from './views/TimesView';
import FeesView from './views/FeesView';
import StationeryView from './views/StationeryView';
import PoliciesView from './views/PoliciesView';
import ContactView from './views/ContactView';

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('pp_user') || 'null');
  } catch {
    return null;
  }
}

export default function App() {
  const [view, setView] = useState(parseHash); // follows the address bar: /#/fees etc.
  const [token, setToken] = useState(() => localStorage.getItem('pp_token') || '');
  const [user, setUser] = useState(readStoredUser);
  const [chatOpen, setChatOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const mainRef = useRef(null);
  const firstRender = useRef(true);

  useEffect(() => {
    const onHash = () => setView(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // On every page change: scroll to the top and move focus to the content (helps screen readers).
  useEffect(() => {
    window.scrollTo(0, 0);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [view]);

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);

  async function login(email, password) {
    const data = await request('/auth/login', { method: 'POST', body: { email, password } });
    if (!data?.token) throw new Error('Sign in failed. Please check your details and try again.');
    localStorage.setItem('pp_token', data.token);
    localStorage.setItem('pp_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    goTo('portal');
  }

  async function demoLogin(email) {
    try {
      await login(email, DEMO_PASSWORD);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function logout() {
    localStorage.removeItem('pp_token');
    localStorage.removeItem('pp_user');
    setToken('');
    setUser(null);
    goTo('home');
  }

  const loggedIn = Boolean(user && token);

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault(); // keep the address bar on the current page
          mainRef.current?.focus();
        }}
      >
        Skip to main content
      </a>

      <Header view={view} user={user} onLogout={logout} onDemoLogin={demoLogin} />

      <main id="main" tabIndex={-1} ref={mainRef} className="main-content">
        {view === 'home' && <HomeView onOpenChat={() => setChatOpen(true)} />}
        {view === 'apply' && <ApplyView onNavigate={goTo} notify={notify} onDemoLogin={demoLogin} />}
        {view === 'login' && <LoginView onLogin={login} onDemoLogin={demoLogin} />}
        {view === 'portal' &&
          (loggedIn ? (
            <PortalView user={user} token={token} notify={notify} onLogout={logout} />
          ) : (
            <LoginView onLogin={login} onDemoLogin={demoLogin} />
          ))}
        {view === 'times' && <TimesView />}
        {view === 'fees' && <FeesView />}
        {view === 'stationery' && <StationeryView />}
        {view === 'policies' && <PoliciesView />}
        {view === 'contact' && <ContactView />}
      </main>

      <Footer />
      <ChatWidget open={chatOpen} setOpen={setChatOpen} />
      <Toasts toasts={toasts} />
    </div>
  );
}
