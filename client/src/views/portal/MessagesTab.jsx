import React from 'react';
import { useEffect, useRef, useState } from 'react';
import Field from '../../components/Field';
import EmptyState from '../../components/EmptyState';
import { fmtDateTime } from '../../utils';

export default function MessagesTab({ user, overview, comms, call, notify, reload }) {
  const [form, setForm] = useState({ receiver_id: '', learner_id: '', subject: '', body: '' });
  const [busy, setBusy] = useState(false);
  const [markingId, setMarkingId] = useState(null);
  const bodyRef = useRef(null);

  const contacts = comms.contacts || [];
  const messages = comms.messages || [];
  const learners = overview?.learners || [];

  // Pre-select the first contact once the list has loaded.
  useEffect(() => {
    if (!form.receiver_id && contacts.length) {
      setForm((f) => ({ ...f, receiver_id: contacts[0].id }));
    }
  }, [contacts, form.receiver_id]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function send(e) {
    e.preventDefault();
    if (!form.body.trim()) return;
    setBusy(true);
    try {
      await call('/messages', {
        method: 'POST',
        body: {
          receiver_id: form.receiver_id,
          learner_id: form.learner_id || null,
          subject: form.subject.trim(),
          body: form.body.trim()
        }
      });
      setForm((f) => ({ ...f, subject: '', body: '' }));
      notify('Message sent.');
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function markRead(id) {
    setMarkingId(id);
    try {
      await call(`/messages/${id}/read`, { method: 'PATCH' });
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setMarkingId(null);
    }
  }

  function startReply(m) {
    const subj = m.subject && !m.subject.startsWith('Re:') ? `Re: ${m.subject}` : m.subject || '';
    setForm((f) => ({
      ...f,
      receiver_id: m.sender_id,
      learner_id: m.learner_id || '',
      subject: subj
    }));
    bodyRef.current?.focus();
    if (m.receiver_id === user.id && !m.is_read) {
      markRead(m.id);
    }
  }

  return (
    <div className="grid-main-side">
      <form onSubmit={send} className="card">
        <h2>New message</h2>
        <p className="notice-box">Teachers reply during school hours (07:00–16:30). Quiet hours apply after 17:00.</p>
        <Field label="Recipient" required>
          {(p) => (
            <select {...p} className="select" value={form.receiver_id} onChange={set('receiver_id')}>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} ({c.assigned_grade || c.role})
                </option>
              ))}
            </select>
          )}
        </Field>
        {learners.length > 0 && (
          <Field label="Regarding learner (optional)">
            {(p) => (
              <select {...p} className="select" value={form.learner_id} onChange={set('learner_id')}>
                <option value="">General enquiry</option>
                {learners.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name} ({l.grade})
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        <Field label="Subject">
          {(p) => <input {...p} className="input" value={form.subject} onChange={set('subject')} />}
        </Field>
        <Field label="Message" required>
          {(p) => <textarea {...p} ref={bodyRef} rows={4} className="textarea" value={form.body} onChange={set('body')} />}
        </Field>
        <button type="submit" className="btn btn-primary btn-full" disabled={busy || !contacts.length}>
          {busy ? 'Sending…' : 'Send message'}
        </button>
      </form>

      <div className="stack-sm">
        <h2>Message history</h2>
        {messages.length === 0 ? (
          <EmptyState icon="💬" title="No messages yet" text="Messages you send and receive will appear here." />
        ) : (
          messages.map((m) => {
            const isMine = m.sender_id === user.id;
            const isUnread = m.receiver_id === user.id && !m.is_read;
            const canReply = !isMine && contacts.some((c) => c.id === m.sender_id);

            return (
              <article
                key={m.id}
                className={`card message-card ${isMine ? 'is-mine' : ''} ${isUnread ? 'is-unread' : ''}`}
              >
                <div className="row-between">
                  <span className="muted">
                    <strong>{m.sender_name}</strong> to {m.receiver_name}
                    {m.learner_name && <> · re: <em>{m.learner_name}</em></>}
                  </span>
                  <div className="btn-row">
                    {isUnread && <span className="badge badge-blue">New</span>}
                    <span className="muted">{fmtDateTime(m.sent_at)}</span>
                  </div>
                </div>
                {m.subject && <h3 className="card-title">{m.subject}</h3>}
                <p>{m.body}</p>
                {(isUnread || canReply) && (
                  <div className="btn-row">
                    {canReply && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => startReply(m)}>
                        Reply
                      </button>
                    )}
                    {isUnread && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={markingId === m.id}
                        onClick={() => markRead(m.id)}
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
