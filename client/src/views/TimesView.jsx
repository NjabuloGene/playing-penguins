import React from 'react';
import PageShell from '../components/PageShell';
import { hrefFor } from '../routes';
import { CARE, SCHOOL, SCHOOL_DAY, DAILY_ROUTINE, TERMS, TERMS_NOTE } from '../content/schoolInfo';

export default function TimesView() {
  return (
    <PageShell
      title="School times"
      lead={`Care is available from ${CARE.opens} to ${CARE.closes}, Monday to Friday.`}
      printable
    >
      <div className="stack-lg">
        <section className="card">
          <h2>Teaching hours</h2>
          <div className="table-wrap">
            <table className="data-table table-simple">
              <caption className="sr-only">Teaching hours by grade</caption>
              <thead>
                <tr><th scope="col">Grade</th><th scope="col">Starts</th><th scope="col">Finishes</th></tr>
              </thead>
              <tbody>
                {SCHOOL_DAY.map((r) => (
                  <tr key={r.phase}><td>{r.phase}</td><td>{r.start}</td><td>{r.end}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>A typical day</h2>
          <div className="table-wrap">
            <table className="data-table table-simple">
              <caption className="sr-only">Daily routine</caption>
              <thead>
                <tr><th scope="col">Time</th><th scope="col">What happens</th></tr>
              </thead>
              <tbody>
                {DAILY_ROUTINE.map(([time, what]) => (
                  <tr key={time}><td className="nowrap"><strong>{time}</strong></td><td>{what}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>Term dates</h2>
          <ul className="plain-list">
            {TERMS.map((t) => (
              <li key={t.term} className="row-between">
                <strong>{t.term}</strong>
                <span>{t.dates}</span>
              </li>
            ))}
          </ul>
          <p className="muted">{TERMS_NOTE}</p>
        </section>

        <section className="card">
          <h2>School office</h2>
          <p>{SCHOOL.officeHours}</p>
          <p className="muted">
            Teachers reply to messages during school hours. Need something else?{' '}
            <a href={hrefFor('contact')}>Contact the school</a>.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
