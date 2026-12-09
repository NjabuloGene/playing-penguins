import React from 'react';
/** Small pop-up messages that replace browser alert() boxes. */
export default function Toasts({ toasts }) {
  return (
    <div className="toast-region" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
