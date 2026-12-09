import React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { request } from '../api';
import HomeworkTab from './portal/HomeworkTab';
import MessagesTab from './portal/MessagesTab';
import FeesTab from './portal/FeesTab';
import AdmissionsTab from './portal/AdmissionsTab';

const ROLE_LABEL = { parent: 'Parent', teacher: 'Teacher', admin: 'Principal / Admin' };

export default function PortalView({ user, token, notify, onLogout }) {
  const [tab, setTab] = useState('homework');
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [overview, setOverview] = useState({ learners: [], fees: [] });
  const [lms, setLms] = useState({ homework: [], submissions: [] });
  const [comms, setComms] = useState({ messages: [], contacts: [], unreadCount: 0 });
  const [admissions, setAdmissions] = useState([]);

  const call = useCallback((path, opts) => request(path, { ...opts, token }), [token]);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setStatus('loading');
      try {
        const [ov, hw, msg, adm] = await Promise.all([
          call('/portal-overview'),
          call('/homework'),
          call('/messages'),
          user.role === 'admin' ? call('/admissions') : Promise.resolve([])
        ]);
        setOverview(ov || { learners: [], fees: [] });
        setLms(hw || { homework: [], submissions: [] });
        setComms(msg || { messages: [], contacts: [], unreadCount: 0 });
        setAdmissions(Array.isArray(adm) ? adm : []);
        setStatus('ready');
      } catch (err) {
        if (silent) notify(err.message, 'error');
        else {
          setError(err.message);
          setStatus('error');
        }
      }
    },
    [call, user.role, notify]
  );

  useEffect(() => {
    load();
  }, [load]);

  const reload = useCallback(() => load(true), [load]);

  if (status === 'loading') {
    return (
      <div className="container page">
        <div className="loading-state" role="status">
          <span className="spinner" aria-hidden="true" /> Loading your portal…
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="container container-narrow page">
        <div className="alert alert-error" role="alert">
          <p><strong>We could not load your portal.</strong></p>
          <p>{error}</p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => load()}>Try again</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  const pendingAdmissions = admissions.filter((a) => a.status === 'pending').length;
  const pendingFees = (overview.fees || []).filter((f) => f.status === 'pending_verification').length;
  const unreadMessages = comms.unreadCount || 0;

  const tabs = [
    { id: 'homework', label: 'Homework' },
    { id: 'messages', label: unreadMessages > 0 ? `Messages (${unreadMessages})` : 'Messages' },
    ...(user.role === 'parent' || user.role === 'admin'
      ? [{ id: 'fees', label: user.role === 'admin' && pendingFees > 0 ? `Fees & POP (${pendingFees})` : 'Fees & POP' }]
      : []),
    ...(user.role === 'admin'
      ? [{ id: 'admissions', label: pendingAdmissions > 0 ? `Admissions (${pendingAdmissions})` : 'Admissions' }]
      : [])
  ];

  const activeTab = tabs.some((t) => t.id === tab) ? tab : 'homework';

  return (
    <div className="container page">
      <div className="card portal-head">
        <span className="badge badge-blue">
          {ROLE_LABEL[user.role] || user.role}
          {user.assigned_grade ? ` · ${user.assigned_grade}` : ''}
        </span>
        <h1 className="page-title">Welcome, {user.full_name}</h1>
        {user.role === 'parent' && overview.learners?.length > 0 && (
          <div className="chip-row">
            {overview.learners.map((l) => (
              <span key={l.id} className="chip">
                {l.full_name} · {l.grade} · {l.student_number}
              </span>
            ))}
          </div>
        )}
        {user.role !== 'parent' && overview.learners?.length > 0 && (
          <p className="muted">
            {overview.learners.length} enrolled {overview.learners.length === 1 ? 'learner' : 'learners'} in the school directory.
          </p>
        )}
      </div>

      <div className="tabs" role="tablist" aria-label="Portal sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            className="tab"
            aria-selected={activeTab === t.id}
            aria-controls="portal-panel"
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="portal-panel" aria-labelledby={`tab-${activeTab}`}>
        {activeTab === 'homework' && (
          <HomeworkTab user={user} token={token} overview={overview} lms={lms} call={call} notify={notify} reload={reload} />
        )}
        {activeTab === 'messages' && (
          <MessagesTab user={user} overview={overview} comms={comms} call={call} notify={notify} reload={reload} />
        )}
        {activeTab === 'fees' && (user.role === 'parent' || user.role === 'admin') && (
          <FeesTab user={user} token={token} overview={overview} call={call} notify={notify} reload={reload} />
        )}
        {activeTab === 'admissions' && user.role === 'admin' && (
          <AdmissionsTab admissions={admissions} call={call} notify={notify} reload={reload} />
        )}
      </div>
    </div>
  );
}
