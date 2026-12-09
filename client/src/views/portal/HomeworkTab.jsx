import React from 'react';
import { useState } from 'react';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import { openProtectedFile, uploadFile } from '../../api';
import { GRADES, fmtDate, isUploadUrl, statusBadge, statusLabel } from '../../utils';

export default function HomeworkTab({ user, token, overview, lms, call, notify, reload }) {
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const defaultGrade = user.assigned_grade || 'Grade 1';

  const [form, setForm] = useState({ grade: defaultGrade, subject: 'Mathematics', title: '', instructions: '', due_date: '' });
  const [hwFile, setHwFile] = useState(null);
  const [gradeFilter, setGradeFilter] = useState('all');
  const [busy, setBusy] = useState(false);

  const [uploadFor, setUploadFor] = useState(null);
  const [selectedLearnerId, setSelectedLearnerId] = useState('');
  const [submissionFile, setSubmissionFile] = useState(null);
  const [note, setNote] = useState('');

  const [reviewSub, setReviewSub] = useState(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const learners = overview.learners || [];
  const homework = lms.homework || [];
  const submissions = lms.submissions || [];

  const filteredHomework = gradeFilter === 'all'
    ? homework
    : homework.filter((h) => h.grade === gradeFilter);

  const gradeOptions = isStaff
    ? GRADES
    : [...new Set(learners.map((l) => l.grade))];

  function openUploadModal(item) {
    const match = learners.find((l) => l.grade === item.grade) || learners[0];
    setSelectedLearnerId(match?.id || '');
    setSubmissionFile(null);
    setNote('');
    setUploadFor(item);
  }

  async function openAttachment(url) {
    try {
      await openProtectedFile(url, token);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  async function publish(e) {
    e.preventDefault();
    setBusy(true);
    try {
      let attachment_url = null;
      if (hwFile) {
        const uploaded = await uploadFile(hwFile, token);
        attachment_url = uploaded.url;
      }
      await call('/homework', { method: 'POST', body: { ...form, attachment_url } });
      setForm({ grade: defaultGrade, subject: 'Mathematics', title: '', instructions: '', due_date: '' });
      setHwFile(null);
      notify('Homework published.');
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitWork(e) {
    e.preventDefault();
    if (!selectedLearnerId) {
      notify('Please select a learner.', 'error');
      return;
    }
    if (!submissionFile && !note.trim()) {
      notify('Please choose a photo/PDF or add a short note for the teacher.', 'error');
      return;
    }
    setBusy(true);
    try {
      let submission_file_url = null;
      if (submissionFile) {
        const uploaded = await uploadFile(submissionFile, token);
        submission_file_url = uploaded.url;
      }
      await call(`/homework/${uploadFor.id}/submit`, {
        method: 'POST',
        body: {
          learner_id: selectedLearnerId,
          parent_notes: note.trim() || 'Completed homework uploaded via Parent Portal',
          submission_file_url
        }
      });
      notify('Homework sent to the teacher.');
      setUploadFor(null);
      setSubmissionFile(null);
      setNote('');
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    setBusy(true);
    try {
      await call(`/homework/submissions/${reviewSub.id}/review`, {
        method: 'PATCH',
        body: { teacher_feedback: feedbackText.trim() }
      });
      notify('Feedback saved and marked reviewed.');
      setReviewSub(null);
      setFeedbackText('');
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await call(`/homework/${deleteTarget.id}`, { method: 'DELETE' });
      notify('Homework deleted.');
      setDeleteTarget(null);
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid-main-side">
      <div className="stack-sm">
        <div className="filter-row">
          <h2>Assigned homework</h2>
          {gradeOptions.length > 0 && (
            <label className="btn-row">
              <span className="muted">Filter:</span>
              <select
                aria-label="Filter homework by grade"
                className="select"
                style={{ width: 'auto', minHeight: '40px' }}
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
              >
                <option value="all">All grades</option>
                {gradeOptions.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        {filteredHomework.length === 0 ? (
          <EmptyState icon="📚" title="No homework yet" text="New homework from the teachers will appear here." />
        ) : (
          filteredHomework.map((item) => {
            const mySubs = submissions.filter((s) => s.homework_id === item.id);
            const canDelete = user.role === 'admin' || (user.role === 'teacher' && item.teacher_id === user.id);

            return (
              <article key={item.id} className="card">
                <div className="row-between">
                  <span className="badge badge-blue">{item.grade} • {item.subject}</span>
                  <span className="muted">Due {fmtDate(item.due_date)}</span>
                </div>
                <h3 className="card-title">{item.title}</h3>
                <p className="muted">{item.instructions}</p>

                {item.attachment_url && isUploadUrl(item.attachment_url) && (
                  <p>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAttachment(item.attachment_url)}>
                      Open worksheet attachment
                    </button>
                  </p>
                )}

                <div className="row-between">
                  <span className="muted">Teacher: {item.teacher_name || 'School staff'}</span>
                  <div className="btn-row">
                    {user.role === 'parent' && mySubs.length > 0 && (
                      <span className="badge badge-success">Submitted ({mySubs.length})</span>
                    )}
                    {user.role === 'parent' && (
                      <button type="button" className="btn btn-accent btn-sm" onClick={() => openUploadModal(item)}>
                        Upload completed work
                      </button>
                    )}
                    {canDelete && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDeleteTarget(item)}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="stack-md">
        {isStaff && (
          <form onSubmit={publish} className="card">
            <h3>Post new homework</h3>
            <Field label="Grade" required>
              {(p) => (
                <select {...p} className="select" value={form.grade} onChange={set('grade')}>
                  {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              )}
            </Field>
            <Field label="Subject" required>
              {(p) => <input {...p} className="input" placeholder="e.g. Mathematics" value={form.subject} onChange={set('subject')} />}
            </Field>
            <Field label="Title" required>
              {(p) => <input {...p} className="input" value={form.title} onChange={set('title')} />}
            </Field>
            <Field label="Instructions for parents" required>
              {(p) => <textarea {...p} rows={3} className="textarea" value={form.instructions} onChange={set('instructions')} />}
            </Field>
            <Field label="Due date" required>
              {(p) => <input {...p} type="date" className="input" value={form.due_date} onChange={set('due_date')} />}
            </Field>
            <Field label="Worksheet photo or PDF (optional)" hint="JPG, PNG, WebP or PDF up to 3.5 MB.">
              {(p) => (
                <input
                  {...p}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="file-input"
                  onChange={(e) => setHwFile(e.target.files?.[0] || null)}
                />
              )}
            </Field>
            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              {busy ? 'Publishing…' : 'Publish homework'}
            </button>
          </form>
        )}

        <div className="card">
          <h3>{isStaff ? `Learner submissions (${submissions.length})` : `Your uploads (${submissions.length})`}</h3>
          {submissions.length === 0 ? (
            <p className="muted">No homework uploads yet.</p>
          ) : (
            <div className="stack-sm">
              {submissions.map((s) => (
                <div key={s.id} className="notice-box">
                  <div className="row-between">
                    <strong>{s.learner_name} ({s.grade})</strong>
                    <span className={`badge ${statusBadge(s.status)}`}>{statusLabel(s.status)}</span>
                  </div>
                  {s.homework_title && <p className="muted">{s.homework_title}</p>}
                  <p>{s.parent_notes}</p>
                  <div className="btn-row">
                    {s.submission_file_url && isUploadUrl(s.submission_file_url) && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openAttachment(s.submission_file_url)}>
                        View uploaded file
                      </button>
                    )}
                    {s.submission_file_url && !isUploadUrl(s.submission_file_url) && (
                      <span className="muted">File: {s.submission_file_url}</span>
                    )}
                    {isStaff && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setReviewSub(s);
                          setFeedbackText(s.teacher_feedback || '');
                        }}
                      >
                        {s.status === 'reviewed' ? 'Edit feedback' : 'Review & feedback'}
                      </button>
                    )}
                  </div>
                  {s.teacher_feedback && (
                    <div className="feedback-box">
                      <strong>Teacher feedback:</strong> {s.teacher_feedback}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {uploadFor && (
        <Modal title="Send completed work" onClose={() => setUploadFor(null)}>
          <form onSubmit={submitWork}>
            <p className="muted">{uploadFor.title} ({uploadFor.grade})</p>
            {learners.length > 0 && (
              <Field label="Learner" required>
                {(p) => (
                  <select
                    {...p}
                    className="select"
                    value={selectedLearnerId}
                    onChange={(e) => setSelectedLearnerId(e.target.value)}
                  >
                    {learners.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.full_name} ({l.grade})
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            )}
            <Field label="Photo or PDF of completed work" hint="JPG, PNG, WebP or PDF up to 3.5 MB.">
              {(p) => (
                <input
                  {...p}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="file-input"
                  onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
                />
              )}
            </Field>
            <Field label="Short note for the teacher (optional)">
              {(p) => <textarea {...p} rows={3} className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />}
            </Field>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setUploadFor(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Uploading…' : 'Send to teacher'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {reviewSub && (
        <Modal title="Review learner homework" onClose={() => setReviewSub(null)}>
          <form onSubmit={submitReview}>
            <p className="muted">
              <strong>{reviewSub.learner_name}</strong> — {reviewSub.homework_title || 'Homework'}
            </p>
            <Field label="Teacher feedback" required>
              {(p) => (
                <textarea
                  {...p}
                  rows={3}
                  className="textarea"
                  placeholder="Well done! Good neat work on..."
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                />
              )}
            </Field>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setReviewSub(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save feedback'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <Modal title="Delete homework?" onClose={() => setDeleteTarget(null)}>
          <p>
            Are you sure you want to delete <strong>{deleteTarget.title}</strong>? Any linked parent submissions will also be removed.
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={confirmDelete}>
              {busy ? 'Deleting…' : 'Yes, delete'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
