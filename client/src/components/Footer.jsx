import React from 'react';
import { hrefFor } from '../routes';
import { SCHOOL, CARE } from '../content/schoolInfo';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <p className="footer-brand">
            <img src="/favicon.svg" alt="" width="28" height="28" /> Playing Penguins Primary School
          </p>
          <p className="footer-text">{SCHOOL.addressLine}</p>
          <p className="footer-text">Grade RR – Grade 7 · Care {CARE.opens} – {CARE.closes}</p>
        </div>

        <div>
          <p className="footer-heading">School info</p>
          <ul className="footer-links">
            <li><a href={hrefFor('times')}>School times</a></li>
            <li><a href={hrefFor('fees')}>School fees</a></li>
            <li><a href={hrefFor('stationery')}>Stationery list</a></li>
            <li><a href={hrefFor('policies')}>Policies</a></li>
          </ul>
        </div>

        <div>
          <p className="footer-heading">Parents</p>
          <ul className="footer-links">
            <li><a href={hrefFor('apply')}>Apply online for 2027</a></li>
            <li><a href={hrefFor('portal')}>Parent portal</a></li>
            <li><a href={hrefFor('contact')}>Contact us</a></li>
            <li><a href={SCHOOL.phoneHref}>{SCHOOL.phone}</a></li>
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">
        <p>© {new Date().getFullYear()} Playing Penguins Primary School. Your information is handled in line with POPIA.</p>
      </div>
    </footer>
  );
}
