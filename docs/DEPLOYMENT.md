# Deployment

## Build

`npm ci && npm run build` (type-check + Vite build) → static files in `dist/`. Node 20.19+ or 22.12+.

The build writes **one HTML file per page** (`dist/air-freight.html`, …), so the host must serve `/air-freight` from `air-freight.html` (clean URLs), unknown addresses from `404.html` with status 404, and `/track/<no>` from `track-shell.html`. Do **not** add a catch-all to `index.html`: every wrong address would then answer 200 with the home page.

| Host                      | Clean URLs, `/track/<no>` and redirects                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Netlify, Cloudflare Pages | clean URLs and `404.html` are automatic; `public/_redirects` has the legacy `.html` 301s and `/track/*`                                                                  |
| Vercel                    | `vercel.json`: `cleanUrls`, the same redirects, the `/track/:no` rewrite, long cache for `/assets/*`                                                                     |
| Nginx (VPS)               | `try_files $uri $uri.html =404;`, `error_page 404 /404.html;`, `location /track/ { try_files /track-shell.html =404; }` and `return 301` rules for the old `.html` paths |
| Apache                    | the same with `RewriteRule` and `ErrorDocument 404 /404.html`                                                                                                            |

## Current host: AWS + Caddy

`masexpresscargo.in` runs on an AWS server with Caddy as the web server (HTTPS certificates are automatic). The site's rules are in `deploy/Caddyfile`.

1. Run `npm ci && npm run build` with the production `API_BASE` set (it is baked in at build time).
2. Copy the **contents** of `dist/` to `/var/www/mas-website` on the server.
3. First time only: back up the server's Caddyfile, replace the block for this domain with `deploy/Caddyfile` (leave the `cargo.management` block as it is). Needs Caddy 2.8 or newer (`caddy version`).
4. Check the config, then apply it: `caddy validate --config /etc/caddy/Caddyfile`, then `sudo systemctl reload caddy` (if Caddy runs in Docker, run `caddy validate` and `caddy reload` inside the container).
5. Check: `/about` shows the About page's own title in the page source · `/sitemap.xml` is XML · a wrong address answers 404 · `/track/<no>` opens · `www` redirects to `masexpresscargo.in`.

Upload the new build **before** changing the config: the rules need the per-page HTML files.

## Other hosts

Cloudflare Pages · Netlify · Vercel (all free tiers suit this site; global CDN + HTTPS automatic). A UAE VPS with Nginx also works.

## Steps (Vercel)

`vercel.json` holds everything Vercel needs; no dashboard overrides required.

| Setting          | Value in `vercel.json`                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework        | `vite` · install `npm ci` · build `npm run build` · output `dist`                                                                              |
| Node             | from `package.json` `engines` (20.19+ / 22.x)                                                                                                  |
| Pages            | `cleanUrls`: each page from its own HTML file · `/track/<no>` → `/track-shell` · anything else → `404.html` with status 404                    |
| Redirects        | old `.html` URLs → clean URLs (308 permanent); `trailingSlash: false` (`/about/` → `/about`)                                                   |
| Cache            | `/assets/*` 1 year immutable (hashed) · `/img/*`, `/video/*` 1 day + 7 days stale-while-revalidate · HTML: Vercel default (always revalidated) |
| Security headers | `nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`, HSTS                                                        |

1. Push the repo to GitHub (Vercel deploys `main` to production and every PR / branch to a preview URL).
2. vercel.com → Add New → Project → import the repo. Root directory: the folder containing `package.json` (`mas-vite` if the repo root is one level up). Leave build settings on defaults — `vercel.json` sets them.
3. Settings → Environment Variables: `API_BASE` for Production and Preview (leave empty until the backend exists — the forms fall back to email drafts). Vars exposed to the browser (`API_BASE`, `VITE_*` — see `envPrefix` in `vite.config.ts`) are baked in at build time, so redeploy after changing one.
4. Settings → Domains: add `masexpresscargo.in` and `www.masexpresscargo.in`, set `masexpresscargo.in` as primary (www redirects to it), then point DNS as Vercel shows (A `76.76.21.21` for apex, CNAME `cname.vercel-dns.com` for www). HTTPS is automatic.
5. Check the preview URL against TESTING_QA.md before switching DNS; keep the old site live until then.

Not set yet: a Content-Security-Policy (add once the API domain is known — it must allow `connect-src` to `API_BASE`, Google Fonts in `style-src`/`font-src`).

## Steps (Cloudflare Pages / Netlify style)

1. Push the repo to GitHub.
2. Create a project from the repo. Build command `npm run build`, output directory `dist`.
3. Add env var `API_BASE` (production API URL).
4. Attach domain `masexpresscargo.in`; update DNS once approved; redirect www → apex.
5. Keep the old site live until QA passes.

## Clean URLs

Decided: the site uses clean URLs (`/air-freight`, `/about`, …), matching the old WordPress paths (`/air-freight/` also works — React Router accepts the trailing slash). The `.html` addresses of the interim multi-page build redirect (301 at the host, `<Navigate>` in the app as a fallback). Before launch, add 301s for any other old WordPress URL that changes (e.g. `/solution/...` once the Solutions pages exist).

## SEO

Every page ships its own title, description, canonical address, share preview, text and JSON-LD (see ARCHITECTURE.md, Pre-rendering). The domain is `SITE_URL` in `src/lib/site.ts` (`https://masexpresscargo.in`): **changing domain means changing it there** and redirecting the old one. Redirect `www` to the main address at the host. After deploying, submit `/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Analytics

Google Analytics 4, ID in `GA_ID` (`src/lib/site.ts`); code in `src/lib/analytics.ts`, banner in `src/components/layout/ConsentBanner.tsx`. It loads only after the visitor accepts, and only on `SITE_URL`. Footer → Cookie settings changes the choice.

- Events: `page_view`, `contact_click` (`method`: phone, email, whatsapp), `pickup_request`. The last one means WhatsApp was opened, not that the message was sent.
- Shipment numbers are never sent: `/track/<no>` is reported as `/track/shipment`.
- Google counts the first page of a visit, our code every later one; Google's automatic views on navigation are blocked there (`blockAutoPageViews`), because they count twice and carry the shipment number. As a second safeguard, also turn them off in GA → Admin → Data streams → the web stream → Enhanced measurement → Page views → Advanced → "Page changes based on browser history events", and turn off "Form interactions".
- A future Content-Security-Policy must allow `https://www.googletagmanager.com` and `https://*.google-analytics.com`.

## CI (GitHub Actions, optional)

On pull request: `npm ci`, `npm run build` (fails on type errors), `npm run format:check`, upload `dist` as artifact; Lighthouse CI against the preview URL.

## Environments

| Env        | Branch | API            |
| ---------- | ------ | -------------- |
| Local      | any    | `.env.local`   |
| Preview    | PRs    | staging API    |
| Production | `main` | production API |

## Headers (set at host)

`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a Content-Security-Policy allowing self + fonts + WhatsApp links. Long cache for `/assets/*` (hashed); short cache for HTML.
