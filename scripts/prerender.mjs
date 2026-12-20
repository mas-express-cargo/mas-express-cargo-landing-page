/* Runs after `vite build` (npm run build). Writes real HTML for every page, so search engines, AI assistants and link
   previews get each page's own title, text and schema without running JavaScript:

     dist/index.html, dist/air-freight.html, dist/solution/….html   one per route in src/router.tsx
     dist/404.html             served by the host with status 404 for any unknown address
     dist/track-shell.html     empty page for /track/<no> (vercel.json, public/_redirects): the browser looks it up
     dist/sitemap.xml, dist/robots.txt                                                                              */

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const tmp = resolve(root, 'node_modules/.prerender');

await build({
  root,
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.tsx', outDir: tmp, emptyOutDir: true, copyPublicDir: false },
});
const { pages, render, canonicalUrl } = await import(pathToFileURL(resolve(tmp, 'entry-server.js')).href);

const template = await readFile(resolve(dist, 'index.html'), 'utf8');
const HEAD = /<title>[\s\S]*?<\/title>\s*<meta\s+name="description"[\s\S]*?\/>/;
const ROOT = '<div id="root"></div>';
if (!HEAD.test(template) || !template.includes(ROOT))
  throw new Error('index.html: expected <title> followed by the meta description, and an empty <div id="root">');

// replacement functions, so "$" in the copy is never read as a pattern
const page = (head, html, address) =>
  template
    .replace(HEAD, () => head)
    .replace(ROOT, () => (html ? `<div id="root"${address ? ` data-page="${address}"` : ''}>${html}</div>` : ROOT));

async function write(file, text) {
  const to = resolve(dist, file);
  await mkdir(dirname(to), { recursive: true });
  await writeFile(to, text);
}

const indexed = [];
for (const path of pages) {
  const { head, html, noindex } = await render(path);
  await write(path === '/' ? 'index.html' : `${path.slice(1)}.html`, page(head, html, path));
  if (!noindex) indexed.push(canonicalUrl(path));
}

const missing = await render('/404');
await write('404.html', page(missing.head, missing.html));

await write(
  'track-shell.html',
  page(
    '<title>Track Your Shipment | MAS Express Cargo L.L.C</title>\n    <meta name="robots" content="noindex" />',
    '',
  ),
);

await write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexed
    .map((url) => `  <url><loc>${url}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${canonicalUrl('/sitemap.xml')}\n`);
await rm(tmp, { recursive: true, force: true });

console.log(`✓ pre-rendered ${pages.length} pages, 404, sitemap.xml (${indexed.length} addresses) and robots.txt`);
