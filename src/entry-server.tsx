/* Build time only (scripts/prerender.mjs): renders a route to HTML. Never part of the browser bundle. */

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import { routes } from './router';
import { canonicalUrl, jsonLd, SHARE_IMAGE, takeMeta } from './lib/seo';
import { SITE_NAME } from './lib/site';

/** Every page with a fixed address, read from the route table (no `:params`, `*` or old `.html` redirects). */
export const pages = (routes[0].children ?? [])
  .map((r) => (r.index ? '/' : `/${r.path}`))
  .filter((p) => !/[:*]|\.html$/.test(p));

export { canonicalUrl };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function render(path: string) {
  const handler = createStaticHandler(routes);
  const context = await handler.query(new Request(canonicalUrl(path)));
  if (context instanceof Response) throw new Error(`${path} redirects, it can't be pre-rendered`);

  takeMeta();
  const html = renderToString(
    <StrictMode>
      <StaticRouterProvider
        router={createStaticRouter(handler.dataRoutes, context)}
        context={context}
        hydrate={false}
      />
    </StrictMode>,
  );
  const meta = takeMeta();
  if (!meta) throw new Error(`${path} has no useDocumentMeta()`);

  const { title, description, noindex } = meta;
  const url = canonicalUrl(path);
  const tag = (attr: 'name' | 'property', key: string, value: string | number) =>
    `<meta ${attr}="${key}" content="${esc(String(value))}" />`;

  const head = [
    `<title>${esc(title)}</title>`,
    tag('name', 'description', description),
    ...(noindex
      ? [tag('name', 'robots', 'noindex')]
      : [
          `<link rel="canonical" href="${url}" />`,
          tag('property', 'og:type', 'website'),
          tag('property', 'og:site_name', SITE_NAME),
          tag('property', 'og:title', title),
          tag('property', 'og:description', description),
          tag('property', 'og:url', url),
          tag('property', 'og:image', SHARE_IMAGE.url),
          tag('property', 'og:image:width', SHARE_IMAGE.width),
          tag('property', 'og:image:height', SHARE_IMAGE.height),
          tag('name', 'twitter:card', 'summary_large_image'),
          // "<" escaped so no text can close the script tag
          `<script type="application/ld+json">${JSON.stringify(jsonLd(path, description)).replace(/</g, '\\u003c')}</script>`,
        ]),
  ].join('\n    ');

  return { html, head, noindex: !!noindex };
}
