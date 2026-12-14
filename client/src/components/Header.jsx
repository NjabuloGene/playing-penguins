import React, { useEffect, useRef, useState } from 'react';
import { hrefFor } from '../routes';
import Icon from './Icon';

const INFO_LINKS = [
  { route: 'times', label: 'School times' },
  { route: 'fees', label: 'School fees' },
  { route: 'stationery', label: 'Stationery list' },
  { route: 'policies', label: 'Policies' }
];

export default function Header({ view, user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const infoRef = useRef(null);

  const close = () => {
    setMenuOpen(false);
    setInfoOpen(false);
  };

  // Close menus when the page changes.
  useEffect(close, [view]);

  // Close the School info menu when clicking elsewhere; Escape closes menus.
  useEffect(() => {
    const onDown = (e) => {
      if (infoRef.current && !infoRef.current.contains(e.target)) setInfoOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setInfoOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const link = (route, label) => (
    <a
      href={hrefFor(route)}
      className={`nav-link ${view === route ? 'is-active' : ''}`}
      aria-current={view === route ? 'page' : undefined}
      onClick={close}
    >
      {label}
    </a>
  );

  const infoActive = INFO_LINKS.some((l) => l.route === view);

  return (
    <header className="site-header">

      <div className="container header-inner">
        <a
          href={hrefFor('home')}
          className="brand"
          onClick={close}
          aria-label="Tumblewing Primary School, home page"
        >
          <img src="/favicon.svg" alt="" width="40" height="40" className="brand-logo" />
          <span className="brand-text">
            <span className="brand-title">Tumblewing</span>
            <span className="brand-subtitle">Primary School</span>
          </span>
        </a>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span className="sr-only">{menuOpen ? 'Close menu' : 'Open menu'}</span>
          <span className="menu-bars" aria-hidden="true" />
        </button>

        <nav id="site-nav" className={`site-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main">
          {link('home', 'Home')}

          <div className={`nav-dropdown ${infoOpen ? 'is-open' : ''}`} ref={infoRef}>
            <button
              type="button"
              className={`nav-link nav-dropdown-toggle ${infoActive ? 'is-active' : ''}`}
              aria-expanded={infoOpen}
              aria-controls="info-menu"
              onClick={() => setInfoOpen((o) => !o)}
            >
              School info <Icon name="chevron" size={16} />
            </button>
            <ul id="info-menu" className="nav-dropdown-menu" hidden={!infoOpen}>
              {INFO_LINKS.map((l) => (
                <li key={l.route}>
                  <a
                    href={hrefFor(l.route)}
                    className={`dropdown-link ${view === l.route ? 'is-active' : ''}`}
                    aria-current={view === l.route ? 'page' : undefined}
                    onClick={close}
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {link('contact', 'Contact')}
          {user ? link('portal', 'My portal') : link('login', 'Sign in')}
          {user && (
            <button
              type="button"
              className="nav-link"
              onClick={() => {
                close();
                onLogout();
              }}
            >
              Log out
            </button>
          )}
          <a href={hrefFor('apply')} className="btn btn-accent btn-sm nav-cta" onClick={close}>
            Apply online
          </a>
        </nav>
      </div>
    </header>
  );
}
