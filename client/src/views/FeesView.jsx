import React from 'react';
import PageShell from '../components/PageShell';
import { hrefFor } from '../routes';
import { FEES } from '../content/schoolInfo';

const rand = (n) => `R ${Number(n).toLocaleString('en-ZA')}`;

export default function FeesView() {
  return (
    <PageShell
      title="School fees"
      lead={`Monthly fees for ${FEES.year}, by grade. Afternoon care is optional.`}
      printable
    >
      <div className="stack-lg">
        <section className="card">
          <h2>Monthly tuition</h2>
          <div className="table-wrap">
            <table className="data-table table-simple">
              <caption className="sr-only">Monthly tuition fees by grade</caption>
              <thead>
                <tr><th scope="col">Grade</th><th scope="col">Monthly fee</th><th scope="col">Notes</th></tr>
              </thead>
              <tbody>
                {FEES.tuition.map((r) => (
                  <tr key={r.phase}>
                    <td>{r.phase}</td>
                    <td className="nowrap"><strong>{rand(r.monthly)}</strong></td>
                    <td className="muted">{r.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>Other fees</h2>
          <div className="table-wrap">
            <table className="data-table table-simple">
              <caption className="sr-only">Other fees</caption>
              <thead>
                <tr><th scope="col">Item</th><th scope="col">Amount</th><th scope="col">Notes</th></tr>
              </thead>
              <tbody>
                {FEES.extras.map((r) => (
                  <tr key={r.item}>
                    <td>{r.item}</td>
                    <td className="nowrap"><strong>{r.amount}</strong></td>
                    <td className="muted">{r.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>How to pay</h2>
          <ul className="bullet-list">
            {FEES.paymentNotes.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <dl className="review-list">
            {FEES.banking.map(([k, v]) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </React.Fragment>
            ))}
          </dl>
          <div className="btn-row no-print">
            <a href={hrefFor('portal')} className="btn btn-primary btn-sm">Upload proof of payment</a>
            <a href={hrefFor('policies')} className="btn btn-secondary btn-sm">Fees policy</a>
          </div>
        </section>

        <section className="card callout no-print">
          <div>
            <h2>Ready to apply?</h2>
            <p className="muted">Applications for {FEES.year} are open for Grade RR to Grade 7.</p>
          </div>
          <a href={hrefFor('apply')} className="btn btn-accent">Apply online</a>
        </section>
      </div>
    </PageShell>
  );
}
