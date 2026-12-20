import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { analyticsAvailable, readConsent, setConsent, trackEvent, trackPage, type Consent } from '../../lib/analytics';

const OPEN = 'mas-cookie-settings';

/** Footer "Cookie settings": shows the banner again so the choice can be changed. */
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN));

/**
 * Asks once whether visits may be counted (lib/analytics.ts), then counts page views and taps on phone, email and
 * WhatsApp links. Placed after the page in RootLayout, so the page has set its title before its view is counted.
 */
export function ConsentBanner() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (analyticsAvailable() && !readConsent()) setOpen(true);
    const show = () => setOpen(true);
    const onClick = (e: MouseEvent) => {
      const href = (e.target as Element | null)?.closest?.('a')?.getAttribute('href') ?? '';
      const method = /^tel:/.test(href)
        ? 'phone'
        : /^mailto:/.test(href)
          ? 'email'
          : /^https:\/\/wa\.me\//.test(href)
            ? 'whatsapp'
            : '';
      if (method) trackEvent('contact_click', { method });
    };
    window.addEventListener(OPEN, show);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener(OPEN, show);
      document.removeEventListener('click', onClick);
    };
  }, []);

  useEffect(() => {
    if (readConsent() === 'granted') trackPage();
  }, [pathname]);

  if (!open) return null;

  const choose = (c: Consent) => {
    setConsent(c);
    setOpen(false);
  };

  return (
    <section className="consent" aria-label="Cookie settings">
      <p>We’d like to use Google Analytics cookies to see how our website is used. They stay off unless you accept.</p>
      <div className="consent-btns">
        <button type="button" className="btn light" onClick={() => choose('denied')}>
          Decline
        </button>
        <button type="button" className="btn" onClick={() => choose('granted')}>
          Accept
        </button>
      </div>
    </section>
  );
}
