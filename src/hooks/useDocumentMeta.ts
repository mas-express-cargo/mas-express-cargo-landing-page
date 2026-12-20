import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { canonicalUrl, captureMeta } from '../lib/seo';

/** Finds the tag in <head>, or adds it. */
function headTag<K extends 'meta' | 'link'>(tag: K, key: string, value: string): HTMLElementTagNameMap[K] {
  let el = document.head.querySelector<HTMLElementTagNameMap[K]>(`${tag}[${key}="${value}"]`);
  if (!el) {
    el = document.createElement(tag);
    el.setAttribute(key, value);
    document.head.appendChild(el);
  }
  return el;
}

/**
 * Sets the title, meta description and canonical address of the current page.
 * At build time the same values go into the page's HTML (scripts/prerender.mjs); here they follow client navigation.
 * `noindex`: keep the page out of search results.
 */
export function useDocumentMeta(title: string, description: string, noindex = false) {
  const { pathname } = useLocation();
  if (import.meta.env.SSR) captureMeta({ title, description, noindex });

  useEffect(() => {
    document.title = title;
    headTag('meta', 'name', 'description').content = description;
    if (noindex) {
      headTag('meta', 'name', 'robots').content = 'noindex';
      document.head.querySelector('link[rel="canonical"]')?.remove();
    } else {
      document.head.querySelector('meta[name="robots"]')?.remove();
      headTag('link', 'rel', 'canonical').href = canonicalUrl(pathname);
    }
  }, [title, description, noindex, pathname]);
}
