import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from '../ui/Icon';
import { openCookieSettings } from './ConsentBanner';
import { services } from '../../data/services';
import { CONTACT, SOCIALS } from '../../lib/site';
import { solutionPath, solutions } from '../../data/solutions';

export function Socials() {
  return (
    <div className="socials">
      {SOCIALS.map((s) => (
        <a
          key={s.href}
          className={`so-${s.icon}`}
          href={s.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${s.label} (opens in a new tab)`}
        >
          <Icon name={s.icon} />
        </a>
      ))}
    </div>
  );
}

/** A footer link with the red chevron in front. */
const FLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <li>
    <Link to={to}>
      <Icon name="chev" />
      {children}
    </Link>
  </li>
);

/**
 * Site footer: brand column (logo, tagline, short description, socials), then Quick Links, Solutions, Services and
 * Contact Us columns split by thin dividers, and the copyright line.
 */
export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div className="fgrid">
          <div className="fbrand">
            <Link className="flogo" to="/" aria-label="MAS Express Cargo L.L.C — home">
              <img src="/img/brand/logo-mark.png" alt="MAS Express Cargo L.L.C" width={760} height={130} />
            </Link>
            <p className="ftag">From your doorstep to their smile</p>
            <p className="fdesc">
              A dependable logistics partner delivering fast, secure, and cost-effective cargo solutions across regional
              and global markets.
            </p>
            <Socials />
          </div>
          <div className="fcol">
            <h4>Quick Links</h4>
            <ul>
              <FLink to="/about">About Us</FLink>
              <FLink to="/our-team">Our Team</FLink>
              <FLink to="/our-branches">Our Branches</FLink>
            </ul>
          </div>
          <div className="fcol">
            <h4>Solutions</h4>
            <ul>
              {solutions.map((s) => (
                <FLink key={s.slug} to={solutionPath(s)}>
                  {s.name}
                </FLink>
              ))}
            </ul>
          </div>
          <div className="fcol">
            <h4>Services</h4>
            <ul>
              {services.map((s) => (
                <FLink key={s.slug} to={`/${s.slug}`}>
                  {s.name}
                </FLink>
              ))}
            </ul>
          </div>
          <div className="fcol">
            <h4>Contact Us</h4>
            <ul className="fcontact">
              <li>
                <Icon name="phone" />
                <a href={CONTACT.phone.href}>{CONTACT.phone.label}</a>
              </li>
              <li>
                <Icon name="mail" />
                {/* allow the long address to wrap at the @, not mid-word */}
                <a href={`mailto:${CONTACT.emails[0]}`}>
                  {CONTACT.emails[0].split('@')[0]}
                  <wbr />@{CONTACT.emails[0].split('@')[1]}
                </a>
              </li>
              <li>
                <Icon name="pin" />
                <span>{CONTACT.address}</span>
              </li>
            </ul>
          </div>
        </div>
        <p className="copy">
          © MAS Express Cargo 2026 . All rights reserved
          <button type="button" onClick={openCookieSettings}>
            Cookie settings
          </button>
        </p>
      </div>
    </footer>
  );
}
