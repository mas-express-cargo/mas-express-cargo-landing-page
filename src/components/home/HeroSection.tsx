import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { Icon } from '../ui/Icon';
import { HashLink } from '../ui/HashLink';
import type { Heading } from '../ui/Heading';
import { CONTACT, WHATSAPP } from '../../lib/site';

interface Slide {
  img: string;
  label: string;
  slug: string;
  /** [white line, accent line] */
  title: Heading;
  /** accent line style: red text, or white text on a red box */
  accent: 'text' | 'box';
  lead: string;
  /** button icons: arrow after the label, or a matching icon (package / truck) before it */
  ctaIcons: 'arrow' | 'lead';
}

// Copy and styling per slide follow the client's design references for each slide.
// Order: road, sea, air. The per-slide photo framing in main.css targets these indices (.slide[data-i="…"]).
const SLIDES: Slide[] = [
  {
    img: '/img/hero/hero-road-van.jpg',
    label: 'GCC Road Transport',
    slug: 'gcc-road-transport',
    title: ['Seamless cross-border ', 'road freight'],
    accent: 'box',
    lead: 'Reliable door-to-door delivery across the GCC and beyond.',
    ctaIcons: 'lead',
  },
  {
    img: '/img/hero/hero-sea-ship.jpg',
    label: 'Sea Freight',
    slug: 'sea-freight',
    title: ['Reliable ', 'sea freight'],
    accent: 'text',
    lead: 'Door-to-door cargo solutions across the GCC and beyond.',
    ctaIcons: 'arrow',
  },
  {
    img: '/img/hero/hero-air-plane.jpg',
    label: 'Air Freight',
    slug: 'air-freight',
    title: ['Expedited ', 'air cargo'],
    accent: 'text',
    lead: 'Door-to-door cargo solutions across the GCC and beyond.',
    ctaIcons: 'arrow',
  },
];
const DUR = 6500;

/**
 * Full-screen hero: cross-fading photo slides with left-aligned copy (kicker, per-slide title, one-line promise,
 * Track / Pickup buttons), and a bottom row with the toll-free number, WhatsApp and the slide indicators.
 */
export function HeroSection() {
  const [cur, setCur] = useState(0);
  // bumps on every slide change so the indicator's progress bar animation restarts
  const [cycle, setCycle] = useState(0);
  const timer = useRef(0);

  const go = (i: number) => {
    setCur((i + SLIDES.length) % SLIDES.length);
    setCycle((c) => c + 1);
  };

  useEffect(() => {
    document.documentElement.style.setProperty('--dur', `${DUR}ms`);
  }, []);

  // auto-advance; paused while the tab is hidden
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!document.hidden) timer.current = window.setTimeout(() => go(cur + 1), DUR);
    const onVis = () => {
      window.clearTimeout(timer.current);
      if (!document.hidden) go(cur);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [cur, cycle]);

  const slide = SLIDES[cur];
  const lead = slide.ctaIcons === 'lead';

  return (
    <div className="hero stack" id="home">
      <div className="hero-slides" aria-hidden="true">
        {SLIDES.map((s, i) => (
          <div
            key={s.img}
            className={`slide${i === cur ? ' on' : ''}`}
            data-i={i}
            style={{ '--img': `url('${s.img}')` } as CSSProperties}
          >
            <div className="ph" style={{ backgroundImage: `url('${s.img}')` }} />
          </div>
        ))}
      </div>
      <div className="hero-top" aria-hidden="true" />
      <div className="hero-copy">
        {/* fixed page heading; the slide below changes with the photo */}
        <h1>
          <span className="kicker">Transportation across the GCC and worldwide</span>
        </h1>
        {/* per-slide content: title + one-line promise. Keyed by slide so it re-runs the entrance animation;
            not a live region, so screen readers aren't interrupted. */}
        <div className="hero-slide" key={cur}>
          <div className={`big hero-title ${slide.accent}`} role="heading" aria-level={2}>
            {slide.title[0]}
            <em>{slide.title[1]}</em>
          </div>
          <p className="hero-lead">{slide.lead}</p>
        </div>
        <div className={`hero-ctas ${slide.ctaIcons}`}>
          <Link to="/track" className="btn light" viewTransition>
            {lead && <Icon name="box" />}
            Track a shipment
            {!lead && <Icon name="arrow-r" />}
          </Link>
          <HashLink hash="pickup" className="btn brand">
            {lead && <Icon name="truck" />}
            Request a pickup
            {!lead && <Icon name="arrow-r" />}
          </HashLink>
        </div>
      </div>

      <div className="hero-foot">
        <div className="hero-contact">
          <a className="hc-call" href={CONTACT.tollFree.href}>
            <Icon name="phone" />
            <small>Toll free</small>
            <b>{CONTACT.tollFree.label}</b>
          </a>
          <span className="hc-sep" aria-hidden="true" />
          <a
            className="hc-wa"
            href={WHATSAPP[0].href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with us on WhatsApp"
          >
            <Icon name="wa" />
          </a>
        </div>
        <div className="slidenav" role="tablist" aria-label="Our services">
          {SLIDES.map((s, i) => (
            <button
              key={s.img}
              type="button"
              role="tab"
              className={i === cur ? 'on' : i < cur ? 'done' : undefined}
              data-i={i}
              aria-selected={i === cur}
              aria-label={s.label}
              onClick={() => go(i)}
            >
              <i key={i === cur ? cycle : undefined} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
