import { useEffect, useRef } from 'react';
import { Letters } from './Letters';
import { TestimonialCard } from './TestimonialCard';
import { testimonials, TESTIMONIALS_LEAD } from '../../data/company';

const HOLD = 3800; // ms each arrangement stays put
const MOVE = 1300; // ms to move one slot along the arrows
const GAP_X = 32; // space between the side cards and the heading
const GAP_Y = 30; // space between the rows
const MIN_CENTER = 360; // narrowest heading column allowed; below this the static grid is used
const ACTIVE = '(min-width:1100px) and (prefers-reduced-motion:no-preference)';

type Pt = [number, number];
/** slot order, clockwise: top, right, bottom, left */
const SLOTS = 4;

/**
 * Testimonials block shared by the home page and About.
 * Heading in the centre and four review cards around it (top, right, bottom, left), joined by dashed arrows that run
 * clockwise. Every few seconds each card moves to the next slot along its arrow (an L-shaped path round the corner,
 * so it never crosses the heading); the card at the top is highlighted. Hovering or focusing a card pauses it.
 * Narrow screens and reduced motion get a static layout (heading, then a grid of cards). Styles: main.css "testimonials".
 */
export function TestimonialsSplit() {
  const stageRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const arrowsRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const center = centerRef.current;
    const list = listRef.current;
    const svg = arrowsRef.current;
    if (!stage || !center || !list || !svg) return;
    const items = Array.from(list.children) as HTMLElement[];
    const paths = Array.from(svg.querySelectorAll('path.arrow'));
    const mq = window.matchMedia(ACTIVE);

    let on = false;
    let paused = false;
    let visible = true;
    let turn = 0; // how many slots the cards have moved
    let moveStart = -1; // time the current move started, -1 while holding
    let holdStart = performance.now();
    let raf = 0;
    let cw = 0;
    let slot: Pt[] = []; // card centres for top, right, bottom, left
    let corner: Pt[] = []; // turning point on the way from slot s to slot s+1
    const heights: number[] = [];

    const reset = () => {
      stage.classList.remove('cycling');
      stage.style.height = '';
      stage.style.scale = '';
      stage.style.marginBottom = '';
      items.forEach((el) => {
        el.style.transform = '';
        el.classList.remove('is-top');
      });
    };

    function measure() {
      if (!mq.matches) {
        on = false;
        return reset();
      }
      stage!.classList.add('cycling');
      cw = items[0].offsetWidth;
      const W = stage!.clientWidth;
      on = W - 2 * cw - 2 * GAP_X >= MIN_CENTER;
      if (!on) return reset();
      items.forEach((el, i) => (heights[i] = el.offsetHeight));
      const ch = Math.max(...heights);
      const mid = Math.max(ch, center!.offsetHeight);
      const H = 2 * ch + mid + 2 * GAP_Y;
      stage!.style.height = `${H}px`;
      // short windows: shrink the whole block a little (not below 85%) so it fits on screen
      const fit = Math.min(1, Math.max(0.85, (window.innerHeight - 24) / H));
      stage!.style.scale = fit < 1 ? String(fit) : '';
      stage!.style.marginBottom = fit < 1 ? `${-(1 - fit) * H}px` : '';

      const cx = W / 2;
      const top = ch / 2;
      const midY = ch + GAP_Y + mid / 2;
      const bottom = H - ch / 2;
      const left = cw / 2;
      const right = W - cw / 2;
      slot = [
        [cx, top],
        [right, midY],
        [cx, bottom],
        [left, midY],
      ];
      corner = [
        [right, top], // top -> right: along the top, then down
        [right, bottom], // right -> bottom: down, then along the bottom
        [left, bottom], // bottom -> left: along the bottom, then up
        [left, top], // left -> top: up, then along the top
      ];

      // dashed arrows beside the cards (same L-shapes, with rounded corners)
      const ox = cw * 0.28; // vertical runs sit over the inner part of the side cards
      const pad = 12;
      const r = 26;
      const xl = left + ox;
      const xr = right - ox;
      const sideTop = midY - ch / 2 - pad;
      const sideBottom = midY + ch / 2 + pad;
      const topL = cx - cw / 2 - pad;
      const topR = cx + cw / 2 + pad;
      const d = [
        `M${topR} ${top} H${xr - r} Q${xr} ${top} ${xr} ${top + r} V${sideTop}`,
        `M${xr} ${sideBottom} V${bottom - r} Q${xr} ${bottom} ${xr - r} ${bottom} H${topR}`,
        `M${topL} ${bottom} H${xl + r} Q${xl} ${bottom} ${xl} ${bottom - r} V${sideBottom}`,
        `M${xl} ${sideTop} V${top + r} Q${xl} ${top} ${xl + r} ${top} H${topL}`,
      ];
      svg!.setAttribute('viewBox', `0 0 ${W} ${H}`);
      paths.forEach((p, i) => p.setAttribute('d', d[i]));
      place(0);
    }

    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    /** position along the L-path from slot s to s+1, t in 0..1 (constant speed over both legs) */
    function along(s: number, t: number): Pt {
      const a = slot[s];
      const c = corner[s];
      const b = slot[(s + 1) % SLOTS];
      const l1 = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const l2 = Math.hypot(b[0] - c[0], b[1] - c[1]);
      const d = t * (l1 + l2);
      if (d <= l1) {
        const k = l1 ? d / l1 : 1;
        return [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
      }
      const k = l2 ? (d - l1) / l2 : 1;
      return [c[0] + (b[0] - c[0]) * k, c[1] + (b[1] - c[1]) * k];
    }

    /** t = progress of the current move (0 = everyone in their slot) */
    function place(t: number) {
      items.forEach((el, i) => {
        const s = (i + turn) % SLOTS;
        const [x, y] = t > 0 ? along(s, ease(t)) : slot[s];
        el.style.transform = `translate3d(${(x - cw / 2).toFixed(1)}px,${(y - heights[i] / 2).toFixed(1)}px,0)`;
        el.classList.toggle('is-top', t === 0 && s === 0);
      });
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!on || !visible) {
        holdStart = now;
        return;
      }
      if (moveStart < 0) {
        // holding: start the next move when the time is up (not while a card is being read)
        if (paused) holdStart = now;
        else if (now - holdStart >= HOLD) moveStart = now;
        return;
      }
      const t = Math.min(1, (now - moveStart) / MOVE);
      place(t);
      if (t >= 1) {
        turn = (turn + 1) % SLOTS; // every card is now one slot further clockwise
        moveStart = -1;
        holdStart = now;
        place(0);
      }
    };

    measure();
    raf = requestAnimationFrame(frame);

    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    items.forEach((el) => ro.observe(el));
    mq.addEventListener('change', measure);
    window.addEventListener('resize', measure);

    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(stage);

    const pause = () => (paused = true);
    const resume = () => (paused = list.matches(':hover') || list.contains(document.activeElement));
    const blur = () => requestAnimationFrame(resume);
    list.addEventListener('pointerover', pause);
    list.addEventListener('pointerleave', resume);
    list.addEventListener('focusin', pause);
    list.addEventListener('focusout', blur);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mq.removeEventListener('change', measure);
      window.removeEventListener('resize', measure);
      list.removeEventListener('pointerover', pause);
      list.removeEventListener('pointerleave', resume);
      list.removeEventListener('focusin', pause);
      list.removeEventListener('focusout', blur);
      reset();
    };
  }, []);

  return (
    <div className="tcycle" ref={stageRef}>
      <svg className="tcycle-arrows" ref={arrowsRef} aria-hidden="true">
        <defs>
          <marker id="tc-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 10 5 0 10z" />
          </marker>
        </defs>
        {Array.from({ length: SLOTS }, (_, i) => (
          <path key={i} className="arrow" markerEnd="url(#tc-head)" />
        ))}
      </svg>
      <div className="tcycle-center reveal" ref={centerRef}>
        <span className="eyebrow">Testimonials</span>
        <h2 className="big lr">
          <Letters text="What Our Loyal Clients " />
          <em>
            <Letters text="Say About Us" />
          </em>
        </h2>
        <p className="lead">{TESTIMONIALS_LEAD}</p>
      </div>
      <ul className="tcycle-cards" ref={listRef} aria-label="Client testimonials">
        {testimonials.map((t) => (
          <li key={t.name}>
            <TestimonialCard t={t} />
          </li>
        ))}
      </ul>
    </div>
  );
}
