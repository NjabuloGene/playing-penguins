import React from 'react';
import PageShell from '../components/PageShell';
import { hrefFor } from '../routes';
import { POLICIES } from '../content/schoolInfo';

export default function PoliciesView() {
  return (
    <PageShell
      title="School policies"
      lead="A short summary of the policies that keep our school safe, fair and well run."
    >
      <div className="accordion">
        {POLICIES.map((p) => (
          <details key={p.id} id={`policy-${p.id}`}>
            <summary>
              <span>
                {p.title}
                <span className="summary-sub">{p.summary}</span>
              </span>
            </summary>
            <div className="accordion-body">
              <ul className="bullet-list">
                {p.points.map((pt) => <li key={pt}>{pt}</li>)}
              </ul>
            </div>
          </details>
        ))}
      </div>
      <p className="muted policies-foot">
        Questions about a policy? <a href={hrefFor('contact')}>Contact the school office</a>.
      </p>
    </PageShell>
  );
}
