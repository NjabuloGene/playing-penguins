import React from 'react';
import PageShell from '../components/PageShell';
import { STATIONERY, STATIONERY_NOTE } from '../content/schoolInfo';

export default function StationeryView() {
  return (
    <PageShell
      title="Stationery list"
      lead="What your child needs at the start of the year. Print the list and tick items off as you buy them."
      printable
    >
      <div className="stack-lg">
        <div className="grid-3">
          {STATIONERY.map((g) => (
            <section key={g.phase} className="card">
              <h2 className="h3">{g.phase}</h2>
              <ul className="check-list">
                {g.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </section>
          ))}
        </div>
        <p className="notice-box">{STATIONERY_NOTE}</p>
      </div>
    </PageShell>
  );
}
