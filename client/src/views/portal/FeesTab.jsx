import React from 'react';
import { useState } from 'react';
import Field from '../../components/Field';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import { openProtectedFile, uploadFile } from '../../api';
import { fmtMoney, isUploadUrl, statusBadge, statusLabel } from '../../utils';

export default function FeesTab({ user, token, overview, call, notify, reload }) {
  const [busyId, setBusyId] = useState(null);
  const [uploadFor, setUploadFor] = useState(null);
  const [popFile, setPopFile] = useState(null);
  const [popRef, setPopRef] = useState('');

  const [rejectFor, setRejectFor] = useState(null);
  const [rejectNote, setRejectNote] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ learner_id: 'all', billing_month: '', amount_due: '' });
  const [creating, setCreating] = useState(false);

  const fees = overview.fees || [];
  const learners = overview.learners || [];

  const totalUnpaid = fees
    .filter((f) => f.status === 'unpaid')
    .reduce((sum, f) => sum + Number(f.amount_due || 0), 0);
  const totalPending = fees
    .filter((f) => f.status === 'pending_verification')
    .reduce((sum, f) => sum + Number(f.amount_due || 0), 0);
  const totalPaid = fees
    .filter((f) => f.status === 'paid')
    .reduce((sum, f) => sum + Number(f.amount_paid || f.amount_due || 0), 0);

  function openPopModal(fee) {
    setUploadFor(fee);
    setPopFile(null);
    setPopRef(fee.payment_reference || '');
  }

  async function submitPop(e) {
    e.preventDefault();
    if (!popFile) {
      notify('Please choose your proof of payment file (PDF or photo).', 'error');
      return;
    }
    setBusyId(uploadFor.id);
    try {
      const uploaded = await uploadFile(popFile, token);
      await call(`/fees/${uploadFor.id}/upload-pop`, {
        method: 'POST',
        body: {
          pop_file_url: uploaded.url,
          payment_reference: popRef.trim()
        }
      });
      notify('Proof of payment sent for verification.');
      setUploadFor(null);
      setPopFile(null);
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function verifyFee(feeId, action, note = '') {
    setBusyId(feeId);
    try {
      await call(`/fees/${feeId}/verify`, {
        method: 'PATCH',
        body: { action, note }
      });
      notify(action === 'approve' ? 'Receipt verified and marked paid.' : 'Receipt returned to parent for re-upload.');
      setRejectFor(null);
      setRejectNote('');
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function createStatements(e) {
    e.preventDefault();
    if (!createForm.billing_month.trim()) return;
    setCreating(true);
    try {
      const payload = {
        learner_id: createForm.learner_id,
        billing_month: createForm.billing_month.trim(),
        ...(createForm.learner_id !== 'all' && createForm.amount_due !== '' ? { amount_due: Number(createForm.amount_due) } : {})
      };
      const res = await call('/fees', { method: 'POST', body: payload });
      if (createForm.learner_id === 'all') {
        notify(`Generated ${res.createdCount} fee statement(s).`);
      } else {
        notify('Fee statement created.');
      }
      setShowCreate(false);
      setCreateForm({ learner_id: 'all', billing_month: '', amount_due: '' });
      reload();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setCreating(false);
    }
  }

  async function openReceipt(url) {
    try {
      await openProtectedFile(url, token);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  return (
    <div className="card">
      <div className="row-between">
        <div>
          <h2>School fee statements &amp; proof of payment</h2>
          <p className="muted">Use your learner’s student number as the EFT reference.</p>
        </div>
        {user.role === 'admin' && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
            + Generate statement
          </button>
        )}
      </div>

      <div className="stat-strip">
        <div className="stat-card">
          <div className="stat-label">Outstanding</div>
          <div className="stat-value">{fmtMoney(totalUnpaid)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending verification</div>
          <div className="stat-value">{fmtMoney(totalPending)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Paid</div>
          <div className="stat-value">{fmtMoney(totalPaid)}</div>
        </div>
      </div>

      {fees.length === 0 ? (
        <EmptyState icon="🧾" title="No fee statements yet" text="Your monthly statements will appear here." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Learner</th>
                <th scope="col">Month</th>
                <th scope="col">Reference</th>
                <th scope="col">Amount due</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {fees.map((f) => (
                <tr key={f.id}>
                  <td>{f.learner_name} ({f.grade})</td>
                  <td>{f.billing_month}</td>
                  <td><code>{f.payment_reference}</code></td>
                  <td className="nowrap">{fmtMoney(f.amount_due)}</td>
                  <td>
                    <span className={`badge ${statusBadge(f.status)}`}>{statusLabel(f.status)}</span>
                    {f.verification_note && (
                      <div className="muted" style={{ marginTop: '4px', fontSize: '0.82rem' }}>
                        Note: {f.verification_note}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="btn-row">
                      {f.pop_file_url && isUploadUrl(f.pop_file_url) && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openReceipt(f.pop_file_url)}>
                          View receipt
                        </button>
                      )}
                      {f.status === 'unpaid' && user.role === 'parent' && (
                        <button type="button" className="btn btn-primary btn-sm" disabled={busyId === f.id} onClick={() => openPopModal(f)}>
                          Upload POP
                        </button>
                      )}
                      {f.status === 'pending_verification' && user.role === 'admin' && (
                        <>
                          <button type="button" className="btn btn-accent btn-sm" disabled={busyId === f.id} onClick={() => verifyFee(f.id, 'approve')}>
                            Verify
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" disabled={busyId === f.id} onClick={() => setRejectFor(f)}>
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {uploadFor && (
        <Modal title="Upload proof of payment" onClose={() => setUploadFor(null)}>
          <form onSubmit={submitPop}>
            <p className="muted">
              <strong>{uploadFor.learner_name}</strong> · {uploadFor.billing_month} · <strong>{fmtMoney(uploadFor.amount_due)}</strong>
            </p>
            <Field label="EFT payment reference" required>
              {(p) => <input {...p} className="input" value={popRef} onChange={(e) => setPopRef(e.target.value)} />}
            </Field>
            <Field label="Receipt file (PDF or photo)" required hint="JPG, PNG, WebP or PDF up to 3.5 MB.">
              {(p) => (
                <input
                  {...p}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="file-input"
                  required
                  onChange={(e) => setPopFile(e.target.files?.[0] || null)}
                />
              )}
            </Field>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setUploadFor(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busyId === uploadFor.id}>
                {busyId === uploadFor.id ? 'Uploading…' : 'Send proof of payment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {rejectFor && (
        <Modal title="Return receipt to parent" onClose={() => setRejectFor(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyFee(rejectFor.id, 'reject', rejectNote);
            }}
          >
            <p className="muted">
              Return <strong>{rejectFor.billing_month}</strong> for <strong>{rejectFor.learner_name}</strong> to unpaid so the parent can re-upload.
            </p>
            <Field label="Reason / note for parent" required>
              {(p) => (
                <textarea
                  {...p}
                  rows={3}
                  className="textarea"
                  placeholder="e.g. Receipt image is blurry or reference does not match."
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                />
              )}
            </Field>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setRejectFor(null)}>Cancel</button>
              <button type="submit" className="btn btn-danger" disabled={busyId === rejectFor.id}>
                Return to unpaid
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showCreate && (
        <Modal title="Generate fee statement" onClose={() => setShowCreate(false)}>
          <form onSubmit={createStatements}>
            <Field label="Learner" required>
              {(p) => (
                <select
                  {...p}
                  className="select"
                  value={createForm.learner_id}
                  onChange={(e) => setCreateForm((f) => ({ ...f, learner_id: e.target.value }))}
                >
                  <option value="all">All enrolled learners ({learners.length}) — auto-calculate by grade</option>
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.full_name} ({l.grade} · {l.student_number})
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Billing month" required hint="Example: January 2027">
              {(p) => (
                <input
                  {...p}
                  className="input"
                  placeholder="January 2027"
                  value={createForm.billing_month}
                  onChange={(e) => setCreateForm((f) => ({ ...f, billing_month: e.target.value }))}
                />
              )}
            </Field>
            {createForm.learner_id !== 'all' && (
              <Field label="Amount due (ZAR, optional)" hint="Leave blank to auto-calculate from grade and aftercare.">
                {(p) => (
                  <input
                    {...p}
                    type="number"
                    min="1"
                    step="0.01"
                    className="input"
                    value={createForm.amount_due}
                    onChange={(e) => setCreateForm((f) => ({ ...f, amount_due: e.target.value }))}
                  />
                )}
              </Field>
            )}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? 'Generating…' : 'Generate'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
