import { memo, useEffect, useRef } from 'react';

const STEP = 84; // ms per flip
const STAGGER = 20; // ms between neighbouring tiles
const GLYPHS = 'ABCDEFGHIJKLMNOPRSTUVWY';

/**
 * One line of split-flap tiles, like an airport departures board. When `text` changes, every tile that differs flips
 * through a few letters and lands on the new one, left to right. Decorative: put the real text next to it.
 * The tiles are updated directly (not through React state) because dozens of them change many times a second.
 */
export const FlapText = memo(function FlapText({
  text,
  cols,
  delay = 0,
}: {
  text: string;
  cols: number;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const tiles = Array.from(ref.current?.children ?? []) as HTMLElement[];
    const target = text.toUpperCase().padEnd(cols).slice(0, cols);
    const shown = (t: HTMLElement) => t.dataset.c || ' ';

    // halves: [upper (new), lower (old), falling upper (old), landing lower (new)]
    const set = (t: HTMLElement, next: string, animate: boolean) => {
      const prev = shown(t);
      const [top, bottom, fall, land] = Array.from(t.children) as HTMLElement[];
      top.textContent = land.textContent = next;
      bottom.textContent = animate ? prev : next;
      fall.textContent = prev;
      t.dataset.c = next;
      t.classList.toggle('blank', next === ' ');
      if (!animate) return;
      const half = STEP / 2;
      fall.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: half });
      land.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], {
        duration: half,
        delay: half,
        fill: 'backwards',
      });
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      tiles.forEach((t, i) => set(t, target[i], false));
      return;
    }

    const jobs = tiles
      .map((t, i) => ({
        t,
        end: target[i],
        at: delay + i * STAGGER,
        left: target[i] === ' ' ? 1 : 3 + (i % 3),
      }))
      .filter((j) => shown(j.t) !== j.end);
    if (!jobs.length) return;

    let raf = 0;
    let t0 = 0;
    const frame = (now: number) => {
      if (!t0) t0 = now;
      let busy = false;
      for (const j of jobs) {
        if (!j.left) continue;
        busy = true;
        if (now - t0 < j.at) continue;
        j.left--;
        j.at = now - t0 + STEP;
        set(j.t, j.left ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : j.end, true);
      }
      if (busy) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [text, cols, delay]);

  return (
    <span className="flap" ref={ref} aria-hidden="true">
      {Array.from({ length: cols }, (_, i) => (
        <span key={i} className="ft blank">
          <b />
          <b />
          <i />
          <i />
        </span>
      ))}
    </span>
  );
});
