import React from 'react';
import { useId } from 'react';

/**
 * Label + input wrapper that connects the label to the control for screen readers.
 * Usage:
 *   <Field label="Name" required>{(p) => <input {...p} className="input" />}</Field>
 */
export default function Field({ label, hint, required, children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {label}
        {required && <span className="req" aria-hidden="true"> *</span>}
      </label>
      {children({ id, 'aria-describedby': hintId, required: required || undefined })}
      {hint && <p className="field-hint" id={hintId}>{hint}</p>}
    </div>
  );
}
