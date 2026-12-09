import React, { useState } from 'react';
import PageShell from '../components/PageShell';
import Field from '../components/Field';
import Icon from '../components/Icon';
import { SCHOOL } from '../content/schoolInfo';

function InfoRow({ icon, label, children }) {
  return (
    <div className="info-row">
      <span className="info-icon"><Icon name={icon} size={20} /></span>
      <div>
        <p className="info-label">{label}</p>
        <div>{children}</div>
      </div>
    </div>
  );
}

export default function ContactView() {
  const [form, setForm] = useState({ name: '', phone: '', message: '' });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SCHOOL.addressLine)}`;
  const whatsappUrl = `https://wa.me/${SCHOOL.whatsappNumber}?text=${encodeURIComponent(
    `Hello Playing Penguins, ${form.message}${form.name ? ` (${form.name})` : ''}`.trim()
  )}`;

  // No server needed: this opens the visitor's own email app with the message filled in.
  function handleSubmit(e) {
    e.preventDefault();
    const body = `${form.message}\n\nName: ${form.name}\nCellphone: ${form.phone}`;
    window.location.href = `mailto:${SCHOOL.email}?subject=${encodeURIComponent('Website enquiry')}&body=${encodeURIComponent(body)}`;
  }

  return (
    <PageShell title="Contact us" lead="We would love to hear from you. Call, message or visit us.">
      <div className="contact-grid">
        <section className="card">
          <h2>School details</h2>
          <div className="info-list">
            <InfoRow icon="pin" label="Address">
              <p>{SCHOOL.addressLine}</p>
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer">Get directions</a>
            </InfoRow>
            <InfoRow icon="phone" label="Telephone">
              <a href={SCHOOL.phoneHref}>{SCHOOL.phone}</a>
            </InfoRow>
            <InfoRow icon="chat" label="WhatsApp">
              <a href={`https://wa.me/${SCHOOL.whatsappNumber}`} target="_blank" rel="noopener noreferrer">{SCHOOL.whatsapp}</a>
            </InfoRow>
            <InfoRow icon="mail" label="Email">
              <a href={`mailto:${SCHOOL.email}`}>{SCHOOL.email}</a>
            </InfoRow>
            <InfoRow icon="clock" label="Office hours">
              <p>{SCHOOL.officeHours}</p>
            </InfoRow>
          </div>
        </section>

        <section className="card">
          <h2>Send us a message</h2>
          <form onSubmit={handleSubmit}>
            <Field label="Your name" required>
              {(p) => <input {...p} className="input" autoComplete="name" value={form.name} onChange={set('name')} />}
            </Field>
            <Field label="Cellphone number">
              {(p) => <input {...p} type="tel" className="input" inputMode="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />}
            </Field>
            <Field label="Your message" required hint="Sending opens your email app with this message ready to send.">
              {(p) => <textarea {...p} rows={5} className="textarea" value={form.message} onChange={set('message')} />}
            </Field>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary">Send by email</button>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                Message on WhatsApp
              </a>
            </div>
          </form>
        </section>
      </div>
    </PageShell>
  );
}
