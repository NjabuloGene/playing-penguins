import React from 'react';
import Icon from './Icon';
import { SHOW_PLACEHOLDER_NOTICE } from '../content/schoolInfo';

/** Shared layout for the information pages (times, fees, stationery, policies, contact). */
export default function PageShell({ title, lead, printable, children }) {
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1 className="page-title">{title}</h1>
          {lead && <p className="page-lead">{lead}</p>}
          {printable && (
            <button type="button" className="btn btn-secondary btn-sm no-print" onClick={() => window.print()}>
              <Icon name="print" size={18} /> Print this page
            </button>
          )}
        </div>
      </section>

      <div className="container page-body">
        {SHOW_PLACEHOLDER_NOTICE && (
          <p className="placeholder-note no-print" role="note">
            <strong>Placeholder information.</strong> The details on this page are examples and will be replaced with
            the school’s confirmed information.
          </p>
        )}
        {children}
      </div>
    </>
  );
}
