/* Google Analytics 4. Nothing is loaded from Google, and no cookie is set, until the visitor accepts in the
   consent banner (components/layout/ConsentBanner). Runs on the live domain only, so dev and previews aren't counted.

   Never send personal data: shipment numbers are cut out of page addresses (publicUrl), and events carry no form values.
   Google counts the first page when it starts; every later page view is sent from here (see blockAutoPageViews). */

import { GA_ID, SITE_URL } from './site';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type Consent = 'granted' | 'denied';

const KEY = 'mas-analytics-consent';
const DISABLE = `ga-disable-${GA_ID}`; // Google's documented off switch, read on every hit

/** True where visits are counted: the live site in a browser. */
export const analyticsAvailable = () => !!GA_ID && window.location.origin === SITE_URL;

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

/** Address without the shipment number: /track/MAS123 → /track/shipment. Other pages keep their campaign tags (?utm_…). */
function publicUrl(href: string): string {
  try {
    const u = new URL(href);
    if (u.origin !== SITE_URL) return href;
    return /^\/track\/./.test(u.pathname) ? `${u.origin}/track/shipment` : u.origin + u.pathname + u.search;
  } catch {
    return '';
  }
}

/**
 * Google's script also watches the browser history and sends its own page view on every navigation. Those would count
 * pages twice and carry the raw address, shipment number included. It watches by replacing pushState / replaceState and
 * by listening to popstate, so keep both from it. Must run after the router has started and before gtag.js loads.
 */
function blockAutoPageViews() {
  for (const name of ['pushState', 'replaceState'] as const) {
    const original = window.history[name];
    Object.defineProperty(window.history, name, { configurable: true, get: () => original, set: () => {} });
  }
  // the router's listener was added earlier and has already run; Google's is added later and is never reached
  window.addEventListener('popstate', (e) => e.stopImmediatePropagation());
}

let started = false;
let lastPage = '';

function start() {
  (window as unknown as Record<string, unknown>)[DISABLE] = false;
  if (started) return;
  started = true;
  blockAutoPageViews();
  window.dataLayer ??= [];
  window.gtag = function gtag() {
    // gtag.js only understands the arguments object, not an array
    window.dataLayer!.push(arguments);
  };
  window.gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('set', { page_location: publicUrl(window.location.href), page_referrer: publicUrl(document.referrer) });
  window.gtag('js', new Date());
  // this also counts the current page, using the address set above (send_page_view: false doesn't stop it)
  window.gtag('config', GA_ID, { allow_google_signals: false });
  lastPage = window.location.pathname;

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

/** Saves the visitor's choice. Declining after accepting stops the counting and deletes Google's cookies. */
export function setConsent(choice: Consent) {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* private mode: asked again next time */
  }
  if (choice === 'granted') return trackPage();
  (window as unknown as Record<string, unknown>)[DISABLE] = true;
  lastPage = '';
  for (const c of document.cookie.split('; ')) {
    const name = c.split('=')[0];
    if (/^_ga(_|$)/.test(name))
      for (const domain of ['', `; domain=.${window.location.hostname}`])
        document.cookie = `${name}=; path=/; max-age=0${domain}`;
  }
}

/** Counts the current page, once per address. Call after the page has set its title. */
export function trackPage() {
  if (!analyticsAvailable()) return;
  start();
  if (window.location.pathname === lastPage) return;
  const referrer = lastPage ? publicUrl(SITE_URL + lastPage) : publicUrl(document.referrer);
  lastPage = window.location.pathname;
  const page = { page_location: publicUrl(window.location.href), page_referrer: referrer };
  window.gtag!('set', page); // also used by Google's automatic events (scroll, outbound click)
  window.gtag!('event', 'page_view', { ...page, page_title: document.title });
}

/** Counts an action. Pass only fixed words, never what the visitor typed. */
export function trackEvent(name: string, params: Record<string, string> = {}) {
  if (started && readConsent() === 'granted') window.gtag!('event', name, params);
}
