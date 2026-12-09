import React from 'react';
import { useState } from 'react';
import Field from '../components/Field';
import { DEMO_ACCOUNTS, DEMO_ENABLED } from '../demo';

export default function LoginView({ onLogin, onDemoLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="container container-narrow page">
      <div className="card">
        <h1 className="page-title">Sign in to the portal</h1>
        <p className="muted">For parents, teachers and the school office.</p>

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <Field label="Email address" required>
            {(p) => (
              <input
                {...p}
                type="email"
                className="input"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </Field>
          <Field label="Password" required>
            {(p) => (
              <input
                {...p}
                type="password"
                className="input"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {DEMO_ENABLED && (
          <div className="demo-box">
            <p className="muted"><strong>Demo accounts</strong> (development only)</p>
            <div className="btn-row">
              {DEMO_ACCOUNTS.map((a) => (
                <button key={a.email} type="button" className="btn btn-secondary btn-sm" onClick={() => onDemoLogin(a.email)}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
