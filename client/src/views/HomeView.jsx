import React from 'react';
import Carousel from '../components/Carousel';
import Icon from '../components/Icon';
import { GALLERY } from '../content/gallery';
import { hrefFor } from '../routes';

// Each card is a real link (or opens the assistant), so every feature does something.
const FEATURES = [
  {
    icon: 'clock',
    title: 'Care from 06:00 to 17:00',
    text: 'Early drop-off and afternoon care for working parents around Hazyview and Mbombela.',
    cta: 'View school times',
    to: 'times'
  },
  {
    icon: 'book',
    title: 'Grade RR to Grade 7',
    text: 'Foundation and intermediate phase learning in a disciplined, supportive school.',
    cta: 'See fees by grade',
    to: 'fees'
  },
  {
    icon: 'user',
    title: 'Parent portal',
    text: 'Check homework, upload completed work, track fees and message teachers.',
    cta: 'Sign in to the portal',
    to: 'portal'
  },
  {
    icon: 'chat',
    title: 'Instant answers',
    text: 'Ask our assistant about hours, fees, uniforms and registration, any time.',
    cta: 'Ask the assistant',
    action: 'chat'
  }
];

const STEPS = [
  { title: 'Apply online', text: 'Fill in the registration form for your child. It takes about five minutes.' },
  { title: 'We review it', text: 'The Principal reviews your application and approves it or follows up with you.' },
  { title: 'We get in touch', text: 'We contact you on the cellphone number you gave us about the next steps.' }
];

function FeatureBody({ f }) {
  return (
    <>
      <span className="feature-icon"><Icon name={f.icon} size={22} /></span>
      <span className="card-heading">{f.title}</span>
      <span className="muted">{f.text}</span>
      <span className="card-cta">{f.cta} <Icon name="arrow" size={16} /></span>
    </>
  );
}

export default function HomeView({ onOpenChat }) {
  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">2027 admissions open · Phola, Hazyview</p>
            <h1 className="hero-title">
              Nurturing bright young minds from <span className="hl">Grade RR to Grade 7</span>
            </h1>
            <p className="hero-text">
              Safe primary and early-learning education in Mshadza Trust, with full-day care from{' '}
              <strong>06:00 to 17:00</strong>.
            </p>
            <div className="btn-row">
              <a href={hrefFor('apply')} className="btn btn-accent btn-lg">Apply online for 2027</a>
              <button type="button" className="btn btn-secondary btn-lg" onClick={onOpenChat}>
                Ask our assistant
              </button>
            </div>
          </div>

          <Carousel slides={GALLERY} label="Photos of our school" />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="section-title">Everything your family needs</h2>
          <div className="grid-4">
            {FEATURES.map((f) =>
              f.to ? (
                <a key={f.title} href={hrefFor(f.to)} className="card card-link">
                  <FeatureBody f={f} />
                </a>
              ) : (
                <button key={f.title} type="button" className="card card-link" onClick={onOpenChat}>
                  <FeatureBody f={f} />
                </button>
              )
            )}
          </div>
        </div>
      </section>

      <section className="section section-tint">
        <div className="container">
          <h2 className="section-title">How enrolment works</h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="step">
                <span className="step-num" aria-hidden="true">{i + 1}</span>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="btn-row center">
            <a href={hrefFor('apply')} className="btn btn-primary">Start your application</a>
            <a href={hrefFor('policies')} className="btn btn-secondary">Read the admissions policy</a>
          </div>
        </div>
      </section>
    </>
  );
}
