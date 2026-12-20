import { useEffect, useState, type CSSProperties } from 'react';

/* "From Dubai to the world" route map for the About page (.jr-map, styles in inner.css).
   Two hubs: Dubai (the map's centre) and India (at its own pin) — every destination has a route from each.

   An azimuthal projection centred on Dubai: each pin sits at its true compass bearing from Dubai, and its
   distance from the centre grows with the square root of the real distance (so the nearby Middle East and
   South Asia pins aren't squashed into the middle). Names sit on a frame around the map (a row above, a row
   below, a column each side) where the pin's direction meets the frame, spread apart where they would collide
   (e.g. Europe), and joined to the pin by a leader line.

   DESTINATIONS is the client's list of the countries/regions MAS ships to. Regions use one representative
   city as the pin (noted below). Add or move a destination here and its route, pin and label follow. */

const DUBAI = { lat: 25.2048, lon: 55.2708 };

export const DESTINATIONS: { name: string; lat: number; lon: number }[] = [
  { name: 'UK', lat: 51.5074, lon: -0.1278 }, // London
  { name: 'USA', lat: 40.7128, lon: -74.006 }, // New York
  { name: 'Canada', lat: 43.6532, lon: -79.3832 }, // Toronto
  { name: 'Africa', lat: -1.2921, lon: 36.8219 }, // Nairobi
  { name: 'France', lat: 48.8566, lon: 2.3522 }, // Paris
  { name: 'Germany', lat: 50.1109, lon: 8.6821 }, // Frankfurt
  { name: 'Netherlands', lat: 52.3676, lon: 4.9041 }, // Amsterdam
  { name: 'Sweden', lat: 59.3293, lon: 18.0686 }, // Stockholm
  { name: 'Norway', lat: 59.9139, lon: 10.7522 }, // Oslo
  { name: 'Rest of Europe', lat: 48.2082, lon: 16.3738 }, // Vienna
  { name: 'Australia', lat: -33.8688, lon: 151.2093 }, // Sydney
  { name: 'New Zealand', lat: -36.8485, lon: 174.7633 }, // Auckland
  { name: 'India', lat: 28.6139, lon: 77.209 }, // Delhi
  { name: 'Pakistan', lat: 24.8607, lon: 67.0011 }, // Karachi
  { name: 'Bangladesh', lat: 23.8103, lon: 90.4125 }, // Dhaka
  { name: 'Sri Lanka', lat: 6.9271, lon: 79.8612 }, // Colombo
  { name: 'Middle East', lat: 24.7136, lon: 46.6753 }, // Riyadh
  { name: 'Nepal', lat: 27.7172, lon: 85.324 }, // Kathmandu
  { name: 'China', lat: 31.2304, lon: 121.4737 }, // Shanghai
  { name: 'Far East', lat: 35.6762, lon: 139.6503 }, // Tokyo
];

const W = 680;
const H = 600;
const CX = W / 2;
const CY = H / 2;
const R = 180; // map radius
const MAX_KM = 15000; // distance at the edge of the map
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const polar = (r: number, bearingDeg: number) => [
  CX + r * Math.sin(rad(bearingDeg)),
  CY - r * Math.cos(rad(bearingDeg)),
];

/** Great-circle distance (km) and initial bearing (degrees from north, 0–360) from Dubai. */
function fromDubai(lat: number, lon: number) {
  const [p1, p2, dl] = [rad(DUBAI.lat), rad(lat), rad(lon - DUBAI.lon)];
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(a));
  const b = deg(
    Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)),
  );
  return { km, bearing: (b + 360) % 360 };
}

/* Labels sit on a frame around the map: a row above it, a row below it and a column on each side, so the space
   above and below the map is used too. Each label starts where its pin's direction meets the frame, then
   crowded neighbours are pushed apart along the frame (keeping their order), and a leader joins label and pin. */
const FRAME = { l: CX - R - 22, r: CX + R + 22, t: 62, b: H - 44 };
const FW = FRAME.r - FRAME.l;
const FH = FRAME.b - FRAME.t;
const PERIM = 2 * (FW + FH);
type Side = 'top' | 'right' | 'bottom' | 'left';

/** perimeter position (clockwise from the top-left corner) -> point and side */
function onFrame(s: number): { x: number; y: number; side: Side } {
  s = ((s % PERIM) + PERIM) % PERIM;
  if (s < FW) return { x: FRAME.l + s, y: FRAME.t, side: 'top' };
  s -= FW;
  if (s < FH) return { x: FRAME.r, y: FRAME.t + s, side: 'right' };
  s -= FH;
  if (s < FW) return { x: FRAME.r - s, y: FRAME.b, side: 'bottom' };
  s -= FW;
  return { x: FRAME.l, y: FRAME.b - s, side: 'left' };
}

/** where the ray from the centre at this bearing leaves the frame, as a perimeter position */
function frameAt(bearing: number) {
  const dx = Math.sin(rad(bearing));
  const dy = -Math.cos(rad(bearing));
  const ts = [
    dx > 0 ? (FRAME.r - CX) / dx : Infinity,
    dx < 0 ? (FRAME.l - CX) / dx : Infinity,
    dy < 0 ? (FRAME.t - CY) / dy : Infinity,
    dy > 0 ? (FRAME.b - CY) / dy : Infinity,
  ];
  const t = Math.min(...ts);
  const [x, y] = [CX + dx * t, CY + dy * t];
  if (t === ts[2]) return x - FRAME.l; // top
  if (t === ts[0]) return FW + (y - FRAME.t); // right
  if (t === ts[3]) return FW + FH + (FRAME.r - x); // bottom
  return 2 * FW + FH + (FRAME.b - y); // left
}

/* Spreading works in "label units": along the columns one unit is one pixel, along the rows (where labels sit side
   by side and need their width, not just a line height) a pixel counts for less. In these units every label needs
   the same room (ROW), so crowded labels can be grouped and centred on where they want to be, all the way round
   the frame (the same grouping as before, but circular). */
const ROW = 24; // room per label in a column
const SLOT_W = 104; // room per label in a row (px)
const K = ROW / SLOT_W; // row pixels -> label units
const UW = FW * K;
const UPER = 2 * (UW + FH);

const sToU = (s: number) => {
  if (s < FW) return s * K;
  if (s < FW + FH) return UW + (s - FW);
  if (s < 2 * FW + FH) return UW + FH + (s - FW - FH) * K;
  return 2 * UW + FH + (s - 2 * FW - FH);
};
const uToS = (u: number) => {
  u = ((u % UPER) + UPER) % UPER;
  if (u < UW) return u / K;
  if (u < UW + FH) return FW + (u - UW);
  if (u < 2 * UW + FH) return FW + FH + (u - UW - FH) / K;
  return 2 * FW + FH + (u - 2 * UW - FH);
};

function spread(ideal: number[]) {
  const n = ideal.length;
  const order = ideal.map((s, i) => ({ u: sToU(s), i })).sort((a, b) => a.u - b.u);
  // cut the loop at its widest empty stretch, so no group straddles the cut
  let cut = 0;
  let widest = -1;
  for (let k = 0; k < n; k++) {
    const gap = k === n - 1 ? order[0].u + UPER - order[k].u : order[k + 1].u - order[k].u;
    if (gap > widest) [widest, cut] = [gap, (k + 1) % n];
  }
  const line = Array.from({ length: n }, (_, k) => {
    const o = order[(cut + k) % n];
    return { ...o, u: (cut + k) % n < cut ? o.u + UPER : o.u };
  });
  // merge touching labels into evenly spaced groups centred on their ideal positions
  let groups = line.map((o) => ({ items: [o], mean: o.u }));
  const start = (g: (typeof groups)[number]) => g.mean - ((g.items.length - 1) * ROW) / 2;
  for (let merged = true; merged;) {
    merged = false;
    for (let k = 0; k < groups.length - 1; k++) {
      if (start(groups[k]) + groups[k].items.length * ROW > start(groups[k + 1])) {
        const items = [...groups[k].items, ...groups[k + 1].items];
        const mean = items.reduce((t, o) => t + o.u, 0) / items.length;
        groups = [...groups.slice(0, k), { items, mean }, ...groups.slice(k + 2)];
        merged = true;
        break;
      }
    }
  }
  const res: number[] = [];
  groups.forEach((g) => g.items.forEach((o, j) => (res[o.i] = uToS(start(g) + j * ROW))));
  return res;
}

const base = DESTINATIONS.map((d) => ({ ...d, ...fromDubai(d.lat, d.lon) }));
const slots = spread(base.map((b) => frameAt(b.bearing)));

/** Gently curved route from (x1,y1) to (x2,y2): control point pushed sideways from the midpoint by bend × length. */
function curve(x1: number, y1: number, x2: number, y2: number, bend: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const k = bend * len;
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len];
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${(mx + nx * k).toFixed(1)} ${(my + ny * k).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

const pinXY = base.map((p) => polar(R * Math.sqrt(p.km / MAX_KM), p.bearing));
/** Second hub: sits on the India pin. */
const INDIA = base.findIndex((p) => p.name === 'India');
const [IX, IY] = pinXY[INDIA];

const points = base.map((p, i) => {
  const [x, y] = pinXY[i];
  const route = curve(CX, CY, x, y, 0.14);
  // from India, bending the other way so the two route sets stay apart; none to India itself
  const inRoute = i === INDIA ? null : curve(IX, IY, x, y, -0.16);
  // leader: pin -> edge of the map in the pin's direction -> the label's spot on the frame
  const [ex, ey] = polar(R + 4, p.bearing);
  const f = onFrame(slots[i]);
  // where the leader stops (just short of the text) and where the text sits, by side
  const end: Record<Side, [number, number]> = {
    top: [f.x, f.y + 7],
    bottom: [f.x, f.y - 8],
    left: [f.x, f.y],
    right: [f.x, f.y],
  };
  const text: Record<Side, { x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = {
    top: { x: f.x, y: f.y, anchor: 'middle' },
    bottom: { x: f.x, y: f.y + 9, anchor: 'middle' },
    left: { x: f.x - 6, y: f.y + 4.5, anchor: 'end' },
    right: { x: f.x + 6, y: f.y + 4.5, anchor: 'start' },
  };
  const [lx2, ly2] = end[f.side];
  const t = text[f.side];
  const leader = `M${x.toFixed(1)} ${y.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)} L${lx2.toFixed(1)} ${ly2.toFixed(1)}`;
  return { ...p, x, y, route, inRoute, leader, lx: t.x, ty: t.y, anchor: t.anchor };
});

const RINGS = [1000, 4000, 9000, MAX_KM].map((km) => R * Math.sqrt(km / MAX_KM));
const CYCLE_MS = 1800;

export function JourneyMap() {
  // one destination is highlighted at a time: cycles on its own, hover takes over
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (hover !== null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setActive((a) => (a + 1) % points.length), CYCLE_MS);
    return () => window.clearInterval(t);
  }, [hover]);

  const on = hover ?? active;

  return (
    <>
      <svg
        className="jr-map-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Route map: MAS Express Cargo ships from Dubai and India to ${DESTINATIONS.map((d) => d.name).join(', ')}`}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <radialGradient id="jm-glow">
            <stop offset="0" stopColor="#E31E24" stopOpacity=".45" />
            <stop offset="1" stopColor="#E31E24" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="jm-sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#E31E24" stopOpacity="0" />
            <stop offset="1" stopColor="#E31E24" stopOpacity=".3" />
          </linearGradient>
        </defs>

        {/* grid: distance rings, spokes every 30° */}
        <g className="jm-grid">
          {RINGS.map((r) => (
            <circle key={r} cx={CX} cy={CY} r={r} />
          ))}
          {Array.from({ length: 12 }, (_, i) => {
            const [x2, y2] = polar(R, i * 30);
            return <line key={i} x1={CX} y1={CY} x2={x2} y2={y2} />;
          })}
        </g>

        {/* radar sweep */}
        <g className="jm-sweep">
          <path
            d={`M${CX} ${CY} L${CX + R} ${CY} A${R} ${R} 0 0 0 ${CX + R * Math.cos(rad(-50))} ${CY + R * Math.sin(rad(-50))} Z`}
            fill="url(#jm-sweep)"
          />
        </g>

        <circle cx={CX} cy={CY} r={95} fill="url(#jm-glow)" />

        {/* routes, moving parcels, pins, leaders and labels */}
        {points.map((p, i) => (
          <g
            key={p.name}
            className={`jm-route${i === on ? ' on' : ''}`}
            style={{ '--k': i } as CSSProperties}
            onMouseEnter={() => setHover(i)}
          >
            {p.inRoute && <path className="jm-arc in" d={p.inRoute} />}
            <path className="jm-arc" d={p.route} />
            <path className="jm-dash route" d={p.route} />
            <path className="jm-leader" d={p.leader} />
            <circle className="jm-mover" r="2.8">
              <animateMotion dur="3.6s" begin={`${(i * 0.29).toFixed(2)}s`} repeatCount="indefinite" path={p.route} />
              <animate
                attributeName="opacity"
                values="0;1;1;0"
                keyTimes="0;.1;.85;1"
                dur="3.6s"
                begin={`${(i * 0.29).toFixed(2)}s`}
                repeatCount="indefinite"
              />
            </circle>
            {p.inRoute && (
              <circle className="jm-mover in" r="2.2">
                <animateMotion
                  dur="4.2s"
                  begin={`${(i * 0.29 + 1.4).toFixed(2)}s`}
                  repeatCount="indefinite"
                  path={p.inRoute}
                />
                <animate
                  attributeName="opacity"
                  values="0;1;1;0"
                  keyTimes="0;.1;.85;1"
                  dur="4.2s"
                  begin={`${(i * 0.29 + 1.4).toFixed(2)}s`}
                  repeatCount="indefinite"
                />
              </circle>
            )}
            <circle className="jm-dot" cx={p.x} cy={p.y} r="3.6" />
            <text className="jm-label" x={p.lx} y={p.ty} textAnchor={p.anchor}>
              {p.name}
            </text>
          </g>
        ))}

        {/* India hub (label above the pin, clear of the Dubai label below the centre) */}
        <g className="jm-hub sm">
          <circle className="pulse" cx={IX} cy={IY} r="11" />
          <circle className="pulse p2" cx={IX} cy={IY} r="11" />
          <circle cx={IX} cy={IY} r="6" />
          <rect x={IX - 27} y={IY - 34} width="54" height="20" rx="10" />
          <text x={IX} y={IY - 20} textAnchor="middle">
            India
          </text>
        </g>

        {/* Dubai hub */}
        <g className="jm-hub">
          <circle className="pulse" cx={CX} cy={CY} r="15" />
          <circle className="pulse p2" cx={CX} cy={CY} r="15" />
          <circle cx={CX} cy={CY} r="8" />
          <rect x={CX - 32} y={CY + 14} width="64" height="22" rx="11" />
          <text x={CX} y={CY + 29} textAnchor="middle">
            Dubai
          </text>
        </g>
      </svg>

      {/* phones: the ring labels would be too small, so the names are listed under the map instead */}
      <ul className="jm-list" aria-hidden="true">
        {points.map((p, i) => (
          <li key={p.name} className={i === on ? 'on' : undefined}>
            {p.name}
          </li>
        ))}
      </ul>
    </>
  );
}
