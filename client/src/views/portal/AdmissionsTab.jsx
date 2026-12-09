import React from 'react';
import { useState } from 'react';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import { fmtDate, fmtDateTime, statusBadge, statusLabel } from '../../utils';

export default function AdmissionsTab({ admissions, call, notify, reload }) {
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [confirmDecline, setConfirmDecline] = useState(null);
  const [viewItem, setViewItem] = useState(null);
  const [enrolledInfo, setEnrolledInfo] = useState(null);

  const visible = filter === 'all' ? admissions : admissions.filter((a) => a.status === filter);

  async function decide(id, status) {
    setBusyId(id);
    try {
      await call(`/admissions/${id}`, { method: 'PATCH', body: { status } });
      notify(`Application ${status}.`);
      setConfirmDecline(null);
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function enroll(id) {
    setBusyId(id);
    try {
      const res = await call(`/admissions/${id}/enroll`, { method: 'POST' });
      setEnrolledInfo(res);
      notify(`Enrolled ${res.learner.full_name} (${res.learner.student_number}).`);
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="stack-sm">
      <div className="filter-row">
        <h2>Online registration applications</h2>
        <div className="filter-pills" role="group" aria-label="Filter applications by status">
          {['all', 'pending', 'approved', 'declined'].map((s) => (
            <button
              key={s}
              type="button"
              className={`chip-btn ${filter === s ? 'btn-primary' : ''}`}
              style={filter === s ? { background: 'var(--blue-700)', color: '#fff', borderColor: 'var(--blue-700)' } : undefined}
              onClick={() => setFilter(s)}
            >
              {s === 'all' ? `All (${admissions.length})` : `${statusLabel(s)} (${admissions.filter((a) => a.status === s).length})`}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon="📝" title="No matching applications" text="Online applications matching this filter will appear here." />
      ) : (
        visible.map((a) => (
          <article key={a.id} className="card row-between">
            <div>
              <h3 className="card-title">{a.learner_first_name} {a.learner_last_name} — {a.applying_grade}</h3>
              <p className="muted">
                Parent: {a.parent_full_name} ({a.parent_phone}) • Address: {a.residential_address}
              </p>
              <p className="muted">
                Aftercare: {a.requires_aftercare ? 'Yes (until 17:00)' : 'No'} • Submitted {fmtDateTime(a.submitted_at)}
                {a.enrolled_student_number && <> • Student No: <code>{a.enrolled_student_number}</code></>}
              </p>
            </div>
            <div className="btn-row">
              <span className={`badge ${statusBadge(a.status)}`}>{statusLabel(a.status)}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setViewItem(a)}>
                Details
              </button>
              {a.status !== 'declined' && !a.enrolled_learner_id && (
                <button type="button" className="btn btn-accent btn-sm" disabled={busyId === a.id} onClick={() => enroll(a.id)}>
                  {busyId === a.id ? 'Enrolling…' : 'Approve & enroll'}
                </button>
              )}
              {a.status === 'pending' && (
                <>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busyId === a.id} onClick={() => decide(a.id, 'approved')}>
                    Approve only
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" disabled={busyId === a.id} onClick={() => setConfirmDecline(a)}>
                    Decline
                  </button>
                </>
              )}
            </div>
          </article>
        ))
      )}

      {viewItem && (
        <Modal title={`${viewItem.learner_first_name} ${viewItem.learner_last_name}`} onClose={() => setViewItem(null)}>
          <dl className="detail-list">
            <dt>Applying grade</dt>
            <dd>{viewItem.applying_grade}</dd>
            <dt>Date of birth</dt>
            <dd>{fmtDate(viewItem.date_of_birth)}</dd>
            <dt>Afternoon care</dt>
            <dd>{viewItem.requires_aftercare ? 'Yes, until 17:00' : 'No'}</dd>
            <dt>Medical notes</dt>
            <dd>{viewItem.medical_notes || 'None reported'}</dd>
            <dt>Parent / guardian</dt>
            <dd>{viewItem.parent_full_name}</dd>
            <dt>Parent SA ID</dt>
            <dd>{viewItem.parent_id_number}</dd>
            <dt>Cellphone</dt>
            <dd>{viewItem.parent_phone}</dd>
            <dt>Email</dt>
            <dd>{viewItem.parent_email || 'Not provided'}</dd>
            <dt>Address</dt>
            <dd>{viewItem.residential_address}</dd>
            <dt>POPIA consent</dt>
            <dd>{viewItem.popia_consent ? 'Given' : 'Not given'}</dd>
            {viewItem.enrolled_student_number && (
              <>
                <dt>Student number</dt>
                <dd><code>{viewItem.enrolled_student_number}</code></dd>
              </>
            )}
          </dl>
          <div className="form-actions" style={{ marginTop: '18px' }}>
            <span />
            <button type="button" className="btn btn-primary" onClick={() => setViewItem(null)}>Close</button>
          </div>
        </Modal>
      )}

      {enrolledInfo && (
        <Modal title="Learner enrolled!" onClose={() => setEnrolledInfo(null)}>
          <div className="success-box" style={{ padding: '16px', marginBottom: '16px' }}>
            <p>
              <strong>{enrolledInfo.learner.full_name}</strong> has been enrolled in{' '}
              <strong>{enrolledInfo.learner.grade}</strong>.
            </p>
            <p>
              Student number: <code>{enrolledInfo.learner.student_number}</code>
            </p>
          </div>
          <p className="muted">
            A R 500.00 registration fee statement has been created. Share these Parent Portal sign-in details with the family:
          </p>
          <dl className="detail-list">
            <dt>Portal email</dt>
            <dd><code>{enrolledInfo.parentAccount.email}</code></dd>
            <dt>Password</dt>
            <dd>
              {enrolledInfo.parentAccount.temporaryPassword ? (
                <code>{enrolledInfo.parentAccount.temporaryPassword}</code>
              ) : (
                'Linked to existing parent account'
              )}
            </dd>
          </dl>
          <div className="form-actions" style={{ marginTop: '18px' }}>
            <span />
            <button type="button" className="btn btn-primary" onClick={() => setEnrolledInfo(null)}>Done</button>
          </div>
        </Modal>
      )}

      {confirmDecline && (
        <Modal title="Decline this application?" onClose={() => setConfirmDecline(null)}>
          <p>
            You are about to decline the application for{' '}
            <strong>{confirmDecline.learner_first_name} {confirmDecline.learner_last_name}</strong>.
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmDecline(null)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={busyId === confirmDecline.id} onClick={() => decide(confirmDecline.id, 'declined')}>
              Yes, decline
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
