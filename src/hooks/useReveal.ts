import { useEffect } from 'react';

/**
 * Separate inline-block letters lose the font's kerning, which makes words slightly wider and can wrap a heading
 * differently. Measure each word both ways and hand the difference back as a tiny margin (--kern, in em).
 */
function keepKerning(h: HTMLElement) {
  const words = Array.from(h.querySelectorAll<HTMLElement>('.lr-w'));
  const widths = () => words.map((w) => w.getBoundingClientRect().width);
  words.forEach((w) => w.style.removeProperty('--kern'));
  const split = widths();
  h.classList.add('lr-flat');
  const natural = widths();
  h.classList.remove('lr-flat');
  // font size as drawn: the parent block may be scaled while it waits to be revealed
  const em = parseFloat(getComputedStyle(h).fontSize) * (h.getBoundingClientRect().width / h.offsetWidth || 1);
  words.forEach((w, i) =>
    w.style.setProperty('--kern', `${((natural[i] - split[i]) / w.childElementCount / em).toFixed(4)}em`),
  );
}

/**
 * Reveal-on-scroll for every `.reveal` element inside <main id="main">.
 *
 * - 'inner' (service / company pages): adds `.in` when 12% visible. Styles in inner.css (`.inner .reveal`).
 * - 'home': adds `.in` when 15% visible, then removes `.reveal`/`.in` once the transition ends so hover
 *   transforms work normally afterwards. Service cards (`.svc`) also get `.drawn` (line-art drawing).
 *
 * - 'home' also runs the letter-by-letter headings: every `.lr` heading (text split by ui/Letters) has `.lr-in`
 *   while it is above a line 14% up from the bottom of the screen. Scrolling down past the line writes the heading;
 *   scrolling back up past it plays the letters backwards (last one first). Letters start 25ms apart, closer together
 *   in long headings so none takes much over a second.
 *
 * - 'home': `.reveal` blocks that also have `back` (About video, service cards) slide out again when scrolling up past
 *   a line 20% up from the bottom of the screen (10% on phones), and back in on the way down. All other blocks play once.
 *
 * Each element gets `--i` = its index among `.reveal` siblings, used for the stagger delay.
 * Call once per page component; it re-runs when the page remounts.
 */
export function useReveal(mode: 'home' | 'inner') {
  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return;
    const els = Array.from(main.querySelectorAll<HTMLElement>('.reveal'));
    els.forEach((el) => {
      const sibs = Array.from(el.parentElement?.children ?? []).filter((c) => c.classList.contains('reveal'));
      el.style.setProperty('--i', String(sibs.indexOf(el)));
    });

    const html = document.documentElement;
    if (mode === 'home') {
      // line-art draw prep for the service cards
      main.querySelectorAll<SVGElement>('.svc .art').forEach((a) => {
        a.querySelectorAll<SVGElement>('path,rect,circle,line,polygon,ellipse').forEach((n, k) => {
          n.setAttribute('pathLength', '1');
          n.style.setProperty('--k', String(k));
        });
      });
      html.classList.add('anim');
      main.querySelectorAll<HTMLElement>('.lr').forEach((h) => {
        const letters = h.querySelectorAll<HTMLElement>('.lr-c');
        h.style.setProperty('--step', `${Math.min(25, 700 / letters.length).toFixed(1)}ms`);
        letters.forEach((c, k) => {
          c.style.setProperty('--c', String(k));
          c.style.setProperty('--r', String(letters.length - 1 - k)); // order when playing backwards
        });
        keepKerning(h);
      });
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window) || (mode === 'inner' && reduce)) {
      els.forEach((el) => el.classList.add('in'));
      main.querySelectorAll('.lr').forEach((h) => h.classList.add('lr-in'));
      return;
    }

    const timers: number[] = [];
    const pending = new Map<HTMLElement, () => void>(); // cancels a reveal that is still running
    const reveal = (el: HTMLElement) => {
      el.classList.add('in');
      if (mode === 'inner') return;
      if (el.classList.contains('svc')) el.classList.add('drawn');
      const fin = () => {
        cancel();
        el.classList.remove('reveal', 'in');
        if (!el.classList.contains('back')) el.style.removeProperty('--i');
      };
      const t = window.setTimeout(fin, 2400);
      timers.push(t);
      const onEnd = (e: TransitionEvent) => {
        if (e.target === el && e.propertyName === 'transform') fin();
      };
      const cancel = () => {
        window.clearTimeout(t);
        el.removeEventListener('transitionend', onEnd);
        pending.delete(el);
      };
      el.addEventListener('transitionend', onEnd);
      pending.set(el, cancel);
    };
    /** slide a `back` block out again: without `.in` it returns to its waiting position */
    const unreveal = (el: HTMLElement) => {
      pending.get(el)?.();
      el.classList.add('reveal');
      el.classList.remove('in');
    };

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            io.unobserve(e.target);
            reveal(e.target as HTMLElement);
          }
        }),
      mode === 'home' ? { threshold: 0.15, rootMargin: '0px 0px -6% 0px' } : { threshold: 0.12 },
    );
    // lower line on phones: the cards are short there and would otherwise leave while fully on screen
    const backLine = window.matchMedia('(max-width:899px)').matches ? 10 : 20;
    const backIo = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          const el = e.target as HTMLElement;
          if (e.isIntersecting) reveal(el);
          else unreveal(el);
        }),
      { rootMargin: `100000px 0px -${backLine}% 0px` },
    );
    els.forEach((el) => (mode === 'home' && el.classList.contains('back') ? backIo : io).observe(el));

    // letter headings: kept under observation so they can play backwards. The huge top margin makes everything above
    // the line count as written, so a heading never disappears (or replays) at the top of the screen.
    const headIo = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          e.target.classList.toggle('lr-in', e.isIntersecting);
        }),
      { rootMargin: '100000px 0px -14% 0px' },
    );
    let alive = true;
    if (mode === 'home') {
      const heads = main.querySelectorAll<HTMLElement>('.lr');
      heads.forEach((h) => headIo.observe(h));
      // measure again with the web font in place
      document.fonts?.ready.then(() => alive && heads.forEach(keepKerning));
    }

    return () => {
      io.disconnect();
      headIo.disconnect();
      backIo.disconnect();
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
      if (mode === 'home') html.classList.remove('anim');
    };
  }, [mode]);
}
