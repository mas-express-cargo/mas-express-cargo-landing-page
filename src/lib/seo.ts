/* Search-engine data: page metadata and schema.org JSON-LD.
   Written into each page's HTML at build time by scripts/prerender.mjs.
   Only states facts that are already visible on the site (lib/site.ts, data/). */

import { services, type Service } from '../data/services';
import { solutions, solutionPath } from '../data/solutions';
import { SITE_NAME, SITE_URL, SOCIALS } from './site';

export interface PageMeta {
  title: string;
  description: string;
  /** Keep the page out of search results (404, a customer's own tracking page). */
  noindex?: boolean;
}

export const canonicalUrl = (path: string) => SITE_URL + (path === '/' ? '/' : path.replace(/\/+$/, ''));

/** Photo shown when a page is shared on WhatsApp, Facebook, LinkedIn… */
export const SHARE_IMAGE = { url: `${SITE_URL}/img/hero/hero-sea-ship.jpg`, width: 1600, height: 900 };

/** Build time only: the metadata of the page being rendered, picked up by entry-server.tsx. */
let captured: PageMeta | null = null;
export const captureMeta = (meta: PageMeta) => {
  captured = meta;
};
export const takeMeta = () => {
  const meta = captured;
  captured = null;
  return meta;
};

const BUSINESS_ID = `${SITE_URL}/#business`;

const business = {
  '@type': 'LocalBusiness',
  '@id': BUSINESS_ID,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/img/brand/logo-full.png`,
  image: SHARE_IMAGE.url,
  telephone: ['+971509444786', '+9718004786'],
  email: 'masexpresscargodubai@gmail.com',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Warehouse No 08, Industrial Area 17, near Diana Trade',
    addressLocality: 'Sharjah',
    addressCountry: 'AE',
  },
  // the LinkedIn link is a personal profile (docs/CONTENT.md), not the company's page
  sameAs: SOCIALS.filter((s) => s.label !== 'LinkedIn').map((s) => s.href),
};

const serviceNode = (name: string, description: string, path: string) => ({
  '@type': 'Service',
  name,
  serviceType: name,
  description,
  url: canonicalUrl(path),
  provider: { '@id': BUSINESS_ID },
});

/** The page's own FAQ block, word for word. */
const faqNode = (s: Service) => {
  const items = s.blocks.flatMap((b) => (b.kind === 'faq' ? b.items : []));
  return items.length
    ? [
        {
          '@type': 'FAQPage',
          mainEntity: items.map(([q, a]) => ({
            '@type': 'Question',
            name: q,
            acceptedAnswer: { '@type': 'Answer', text: a },
          })),
        },
      ]
    : [];
};

/** schema.org data for a page: the company everywhere, plus the service (and its FAQ) on service / solution pages. */
export function jsonLd(path: string, description: string) {
  const service = services.find((s) => `/${s.slug}` === path);
  const solution = solutions.find((s) => solutionPath(s) === path);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      business,
      ...(service ? [serviceNode(service.name, description, path), ...faqNode(service)] : []),
      ...(solution ? [serviceNode(solution.name, description, path)] : []),
    ],
  };
}
