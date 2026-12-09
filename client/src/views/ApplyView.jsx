import React from 'react';
import { useEffect, useRef, useState } from 'react';
import Field from '../components/Field';
import { request } from '../api';
import { DEMO_ENABLED } from '../demo';
import { GRADES, isValidPhone, isValidSaId } from '../utils';

const STEPS = ['Learner', 'Parent / guardian', 'Review & consent'];

const INITIAL = {
  learner_first_name: '',
  learner_last_name: '',
  date_of_birth: '',
  applying_grade: 'Grade R',
  requires_aftercare: true,
  medical_notes: '',
  parent_full_name: '',
  parent_id_number: '',
  parent_phone: '',
  parent_email: '',
  residential_address: '',
  popia_consent: false
};

export default function ApplyView({ onNavigate, notify, onDemoLogin }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(INITIAL);
  const [stepError, setStepError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const headingRef = useRef(null);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setStepError('');
    setForm((f) => ({ ...f, [key]: value }));
  };

  useEffect(() => {
    headingRef.current?.focus();
  }, [step, done]);

  function validateStep(currentStep) {
    if (currentStep === 0) {
      if (!form.learner_first_name.trim() || !form.learner_last_name.trim()) {
        return 'Please enter the learner’s first name and surname.';
      }
      if (!form.date_of_birth) {
        return 'Please enter the learner’s date of birth.';
      }
      const dob = new Date(form.date_of_birth);
      if (Number.isNaN(dob.getTime()) || dob > new Date()) {
        return 'Date of birth cannot be in the future.';
      }
    }
    if (currentStep === 1) {
      if (!form.parent_full_name.trim()) {
        return 'Please enter the parent or guardian’s full name.';
      }
      if (!isValidSaId(form.parent_id_number)) {
        return 'Parent SA ID number must be 13 digits.';
      }
      if (!isValidPhone(form.parent_phone)) {
        return 'Please enter a valid cellphone or WhatsApp number (at least 9 digits).';
      }
      if (form.parent_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.parent_email.trim())) {
        return 'Please enter a valid email address or leave it blank.';
      }
      if (!form.residential_address.trim()) {
        return 'Please enter your residential address.';
      }
    }
    if (currentStep === 2 && !form.popia_consent) {
      return 'Please tick the POPIA consent box to submit your application.';
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const err = validateStep(step);
    if (err) {
      setStepError(err);
      return;
    }

    if (step < STEPS.length - 1) {
      setStep(step + 1);
      window.scrollTo({ top: 0 });
      return;
    }

    setSubmitting(true);
    try {
      await request('/admissions', { method: 'POST', body: form });
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (errRes) {
      notify(errRes.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="container container-narrow page">
        <div className="card">
          <div className="success-box">
            <h1 className="page-title" tabIndex={-1} ref={headingRef}>Application received 🎉</h1>
            <p>
              Thank you! We have received the application for{' '}
              <strong>{form.learner_first_name} {form.learner_last_name}</strong>. The Principal will review it and
              we will be in touch on <strong>{form.parent_phone}</strong>.
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('home')}>
                Back to home
              </button>
              {DEMO_ENABLED && (
                <button type="button" className="btn btn-secondary" onClick={() => onDemoLogin('admin@playingpenguins.co.za')}>
                  Open Principal admissions view (demo)
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="container container-narrow page">
      <div className="card">
        <h1 className="page-title" tabIndex={-1} ref={headingRef}>Learner online registration</h1>
        <p className="muted">Apply for Grade RR – Grade 7. Fields marked * are required.</p>

        <ol className="stepper" aria-label="Progress">
          {STEPS.map((label, i) => (
            <li
              key={label}
              className={i === step ? 'is-current' : i < step ? 'is-done' : ''}
              aria-current={i === step ? 'step' : undefined}
            >
              <span className="step-dot" aria-hidden="true">{i < step ? '✓' : i + 1}</span>
              <span className="step-label">{label}</span>
            </li>
          ))}
        </ol>

        {stepError && (
          <div className="alert alert-error" role="alert">
            {stepError}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {step === 0 && (
            <>
              <div className="grid-2">
                <Field label="Learner first name" required>
                  {(p) => <input {...p} className="input" autoComplete="off" value={form.learner_first_name} onChange={set('learner_first_name')} />}
                </Field>
                <Field label="Learner surname" required>
                  {(p) => <input {...p} className="input" autoComplete="off" value={form.learner_last_name} onChange={set('learner_last_name')} />}
                </Field>
              </div>
              <div className="grid-2">
                <Field label="Date of birth" required>
                  {(p) => <input {...p} type="date" max={today} className="input" value={form.date_of_birth} onChange={set('date_of_birth')} />}
                </Field>
                <Field label="Applying for grade" required>
                  {(p) => (
                    <select {...p} className="select" value={form.applying_grade} onChange={set('applying_grade')}>
                      {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  )}
                </Field>
              </div>

              <label className="checkbox-row">
                <input type="checkbox" checked={form.requires_aftercare} onChange={set('requires_aftercare')} />
                <span>Include afternoon care until 17:00 (+R100/month)</span>
              </label>

              <Field label="Medical notes or allergies (optional)" hint="Anything the teachers should know to keep your child safe.">
                {(p) => <textarea {...p} rows={3} className="textarea" value={form.medical_notes} onChange={set('medical_notes')} />}
              </Field>
            </>
          )}

          {step === 1 && (
            <>
              <div className="grid-2">
                <Field label="Parent / guardian full name" required>
                  {(p) => <input {...p} className="input" autoComplete="name" value={form.parent_full_name} onChange={set('parent_full_name')} />}
                </Field>
                <Field label="Parent SA ID number" required hint="13 digits, no spaces required.">
                  {(p) => <input {...p} className="input" inputMode="numeric" maxLength={15} autoComplete="off" value={form.parent_id_number} onChange={set('parent_id_number')} />}
                </Field>
              </div>
              <div className="grid-2">
                <Field label="Cellphone / WhatsApp" required>
                  {(p) => <input {...p} type="tel" className="input" inputMode="tel" autoComplete="tel" value={form.parent_phone} onChange={set('parent_phone')} />}
                </Field>
                <Field label="Email address" hint="Used to create your Parent Portal login if approved.">
                  {(p) => <input {...p} type="email" className="input" autoComplete="email" value={form.parent_email} onChange={set('parent_email')} />}
                </Field>
              </div>
              <Field label="Residential address (Phola / Hazyview)" required>
                {(p) => <input {...p} className="input" autoComplete="street-address" value={form.residential_address} onChange={set('residential_address')} />}
              </Field>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="review-title">Please check your details</h2>
              <dl className="review-list">
                <dt>Learner</dt>
                <dd>{form.learner_first_name} {form.learner_last_name}</dd>
                <dt>Date of birth</dt>
                <dd>{form.date_of_birth}</dd>
                <dt>Grade</dt>
                <dd>{form.applying_grade}</dd>
                <dt>Afternoon care</dt>
                <dd>{form.requires_aftercare ? 'Yes, until 17:00' : 'No'}</dd>
                {form.medical_notes.trim() && (
                  <>
                    <dt>Medical notes</dt>
                    <dd>{form.medical_notes}</dd>
                  </>
                )}
                <dt>Parent / guardian</dt>
                <dd>{form.parent_full_name}</dd>
                <dt>SA ID number</dt>
                <dd>{form.parent_id_number.replace(/\s+/g, '')}</dd>
                <dt>Cellphone</dt>
                <dd>{form.parent_phone}</dd>
                <dt>Email</dt>
                <dd>{form.parent_email || 'Not provided'}</dd>
                <dt>Address</dt>
                <dd>{form.residential_address}</dd>
              </dl>

              <label className="checkbox-row">
                <input type="checkbox" required checked={form.popia_consent} onChange={set('popia_consent')} />
                <span>
                  <strong>POPIA consent:</strong> I consent to Playing Penguins Primary School storing my child’s and my
                  contact details for admissions, academic records and school communication.
                </span>
              </label>
            </>
          )}

          <div className="form-actions">
            {step > 0 ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setStepError('');
                  setStep(step - 1);
                }}
              >
                Back
              </button>
            ) : <span />}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {step < STEPS.length - 1 ? 'Next' : submitting ? 'Submitting…' : 'Submit application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
