import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useClientValue, useMediaQuery } from '../../hooks/useClientValue';

/**
 * Seasonal snowfall over the home page. Flakes that hit the top edge of a button in <main>, or the
 * bottom of the window, settle there and pile up (a height map per surface, with sand-pile
 * relaxation so the piles slope naturally).
 *
 * Falling flakes and the bottom drift are drawn on one fixed canvas, portalled to <body> so it is
 * not a child of <main> (whose sections are the stacking cards). Each button's pile is drawn on a
 * small canvas inside the button (.snow-cap), so it moves with the button exactly — through the
 * inertial scrolling, the stacking-card scale and the hover lift — and is hidden when another card
 * covers it. Browser only (nothing in the pre-rendered HTML); left out for reduced motion.
 */

type Flake = { x: number; y: number; r: number; vy: number; sway: number; phase: number };
type Pile = {
  cols: Float32Array;
  width: number;
  cap: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  dirty: boolean;
};

const COL = 2; // px per column of a button's pile
const GROUND_COL = 4; // px per column of the bottom drift
const BUTTON_MAX = 9; // tallest snow on a button
const CAP_H = BUTTON_MAX + 3; // height of a button's .snow-cap canvas (it overlaps the button by 1px)
const SNOW = 'rgba(255,255,255,0.95)';
const SHADOW = 'rgba(0,0,0,0.12)';

export function SnowfallLayer() {
  const inBrowser = useClientValue(() => true, false);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const active = inBrowser && !reducedMotion;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!active || !canvas || !ctx) return;
    const root = document.documentElement;
    root.classList.add('snowy'); // gives main .btn position:relative for its .snow-cap
    let dpr = 1;

    let W = 0;
    let H = 0;
    let ground = new Float32Array(0);
    let groundMax = 22;
    let flakes: Flake[] = [];

    const makeFlake = (anywhere: boolean): Flake => {
      const r = 0.7 + Math.random() * 2.1;
      return {
        x: Math.random() * W,
        y: anywhere ? Math.random() * H : -6 - Math.random() * 40,
        r,
        vy: 0.35 + r * 0.32 + Math.random() * 0.3,
        sway: 0.3 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      groundMax = W < 620 ? 14 : 22;
      ground = new Float32Array(Math.ceil(W / GROUND_COL) + 1);
      const count = W < 620 ? 70 : 150;
      flakes = Array.from({ length: count }, () => makeFlake(true));
    };
    resize();

    // Buttons that can catch snow, with their piles. Re-queried now and then (React may replace them).
    const piles = new Map<HTMLElement, Pile>();
    let buttons: { el: HTMLElement; rect: DOMRect; visible: boolean; radius: number }[] = [];
    const refreshButtons = () => {
      const found = Array.from(document.querySelectorAll<HTMLElement>('main .btn'));
      for (const [el, p] of piles) {
        if (!el.isConnected) {
          p.cap.remove();
          piles.delete(el);
        }
      }
      buttons = found.map((el) => ({
        el,
        rect: el.getBoundingClientRect(),
        visible: false,
        radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
      }));
    };
    // A button counts only if nothing (another stacking card, a menu) is drawn over its top edge.
    const measureButtons = () => {
      for (const b of buttons) {
        const rect = b.el.getBoundingClientRect();
        b.rect = rect;
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + 2;
        if (rect.width < 20 || rect.bottom < 0 || rect.top > H || cx < 0 || cx > W) {
          b.visible = false;
          continue;
        }
        const hit = document.elementFromPoint(cx, cy);
        b.visible = !!hit && (hit === b.el || b.el.contains(hit));
      }
    };
    // A button's pile, in the button's own (unscaled) pixels, with its canvas inside the button.
    const pileFor = (el: HTMLElement) => {
      const width = el.offsetWidth;
      let p = piles.get(el);
      if (!p || Math.abs(p.width - width) > 1 || !p.cap.isConnected) {
        p?.cap.remove();
        const cap = document.createElement('canvas');
        cap.className = 'snow-cap';
        cap.setAttribute('aria-hidden', 'true');
        cap.style.height = `${CAP_H}px`;
        cap.width = Math.round(width * dpr);
        cap.height = Math.round(CAP_H * dpr);
        el.appendChild(cap);
        const capCtx = cap.getContext('2d')!;
        capCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        p = { cols: new Float32Array(Math.max(2, Math.ceil(width / COL) + 1)), width, cap, ctx: capCtx, dirty: false };
        piles.set(el, p);
      }
      return p;
    };

    // Height allowed at column i of a surface: tapers to nothing at the (rounded) ends.
    const envelope = (i: number, n: number, max: number, inset: number) => {
      const t = Math.min(i, n - 1 - i);
      if (t <= inset) return 0;
      const k = Math.min(1, (t - inset) / 6);
      return max * Math.sin((k * Math.PI) / 2);
    };

    const deposit = (cols: Float32Array, c: number, amount: number, max: number, inset: number) => {
      const n = cols.length;
      const spread = [0.2, 0.55, 1, 0.55, 0.2];
      for (let k = -2; k <= 2; k++) {
        const i = c + k;
        if (i < 0 || i >= n) continue;
        cols[i] = Math.min(envelope(i, n, max, inset), cols[i] + amount * spread[k + 2]);
      }
      // Sand-pile relaxation: steep steps slide down to their neighbours.
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n - 1; i++) {
          const d = cols[i] - cols[i + 1];
          if (Math.abs(d) > 1.4) {
            const move = (Math.abs(d) - 1.4) / 2;
            if (d > 0) {
              cols[i] -= move;
              cols[i + 1] = Math.min(envelope(i + 1, n, max, inset), cols[i + 1] + move);
            } else {
              cols[i + 1] -= move;
              cols[i] = Math.min(envelope(i, n, max, inset), cols[i] + move);
            }
          }
        }
      }
    };

    // Draw only where snow has actually built up: each run of columns becomes its own mound that
    // meets the surface at both ends, so there is no flat line along the bare parts of a surface.
    const MIN = 0.6;
    const drawPile = (ctx: CanvasRenderingContext2D, cols: Float32Array, x0: number, baseY: number, step: number) => {
      const n = cols.length;
      ctx.beginPath();
      let i = 0;
      while (i < n) {
        if (cols[i] < MIN) {
          i++;
          continue;
        }
        const start = i;
        while (i < n && cols[i] >= MIN) i++;
        const end = i - 1;
        const sx = x0 + Math.max(0, start - 1) * step;
        ctx.moveTo(sx, baseY);
        let px = sx;
        let py = baseY;
        for (let k = start; k <= end; k++) {
          const x = x0 + k * step;
          const y = baseY - cols[k];
          ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
          px = x;
          py = y;
        }
        const ex = x0 + Math.min(n - 1, end + 1) * step;
        ctx.quadraticCurveTo(px, py, (px + ex) / 2, (py + baseY) / 2);
        ctx.lineTo(ex, baseY);
        ctx.closePath();
      }
      ctx.fill();
    };

    let frame = 0;
    let raf = 0;
    let last = performance.now();
    refreshButtons();
    measureButtons();

    const tick = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.67); // in 60fps frames, capped after a stall
      last = now;
      frame++;
      if (frame % 90 === 0) refreshButtons();
      measureButtons();

      const t = now / 1000;
      const wind = 0.35 + Math.sin(t * 0.13) * 0.45;

      for (const f of flakes) {
        const prevY = f.y;
        f.y += f.vy * dt;
        f.x += (wind + Math.sin(t * f.sway + f.phase) * 0.45) * dt;
        if (f.x < -10) f.x += W + 20;
        else if (f.x > W + 10) f.x -= W + 20;

        let landed = false;
        for (const b of buttons) {
          if (!b.visible) continue;
          const { left, top, width } = b.rect;
          if (f.x < left || f.x > left + width) continue;
          const pile = pileFor(b.el);
          const scale = width / (pile.width || width); // stacking cards are scaled down as they recede
          const c = Math.round((f.x - left) / (COL * scale));
          const surface = top - (pile.cols[c] ?? 0) * scale;
          if (prevY + f.r <= surface + 1 && f.y + f.r >= surface) {
            deposit(pile.cols, c, f.r * 1.6, BUTTON_MAX, Math.ceil((b.radius * 0.6) / COL));
            pile.dirty = true;
            landed = true;
            break;
          }
        }
        if (!landed) {
          const c = Math.round(f.x / GROUND_COL);
          if (c >= 0 && c < ground.length && f.y + f.r >= H - ground[c]) {
            deposit(ground, c, f.r * 0.8, groundMax, 0);
            landed = true;
          }
        }
        if (landed) Object.assign(f, makeFlake(false));
      }

      // Button piles: redrawn only when snow has landed on them. A soft shadow above the snow
      // lets it read on white buttons too; the pile's base is the canvas bottom, 1px into the button.
      for (const p of piles.values()) {
        if (!p.dirty) continue;
        p.dirty = false;
        const c2 = p.ctx;
        c2.clearRect(0, 0, p.width, CAP_H);
        c2.fillStyle = SNOW;
        c2.shadowColor = SHADOW;
        c2.shadowBlur = 2 * dpr;
        c2.shadowOffsetY = -0.5 * dpr;
        drawPile(c2, p.cols, 0, CAP_H, COL);
      }

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = SNOW;
      ctx.shadowColor = SHADOW;
      ctx.shadowBlur = 2 * dpr;
      ctx.shadowOffsetY = -1 * dpr;
      drawPile(ctx, ground, 0, H, GROUND_COL);
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Falling flakes.
      ctx.beginPath();
      for (const f of flakes) {
        ctx.moveTo(f.x + f.r, f.y);
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      }
      ctx.fill();

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      for (const p of piles.values()) p.cap.remove();
      piles.clear();
      root.classList.remove('snowy');
    };
  }, [active]);

  if (!active) return null;

  return createPortal(<canvas ref={canvasRef} className="snow-canvas" aria-hidden="true" />, document.body);
}
