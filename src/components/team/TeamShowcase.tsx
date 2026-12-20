import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Icon } from '../ui/Icon';
import { FlapText } from './FlapText';
import { initials, teamGroups } from '../../data/company';

const AUTOPLAY_MS = 6000; // keep in sync with .crew-time in inner.css
const WIDE = '(min-width:900px)';
const pad = (n: number) => String(n).padStart(2, '0');
const mod = (i: number, n: number) => ((i % n) + n) % n;

/** On small screens a long name goes on two lines of tiles (split at the space nearest the middle), so it stays readable. */
function nameLines(name: string, wide: boolean) {
  if (wide || name.length <= 11 || !name.includes(' ')) return [name];
  const spaces = Array.from(name.matchAll(/ /g), (m) => m.index);
  const cut = spaces.reduce((a, b) => (Math.abs(b - name.length / 2) < Math.abs(a - name.length / 2) ? b : a));
  return [name.slice(0, cut), name.slice(cut + 1)];
}

/** Stand-in for a member without a photo yet: a back-lit head-and-shoulders outline with the initials behind it. */
function NoPhoto({ name }: { name: string }) {
  return (
    <span className="crew-ph" aria-hidden="true">
      <b>{initials(name)}</b>
      <svg viewBox="0 0 300 360" preserveAspectRatio="xMidYMax meet">
        <path d="M150 48c38 0 62 28 62 68 0 28-11 54-28 69v24c0 12 8 18 22 23 46 15 78 34 86 128H8c8-94 40-113 86-128 14-5 22-11 22-23v-24c-17-15-28-41-28-69 0-40 24-68 62-68Z" />
      </svg>
    </span>
  );
}

/**
 * Our Team portraits (.crew). Tabs choose a team; its members stand side by side as tall portraits.
 * - ≥900px: one portrait is open (wide, full colour, name on split-flap tiles, role, text), the others are narrow and
 *   dimmed. Hover, click or keyboard opens another. Advances by itself every 6s, through every team, until the
 *   visitor chooses; pauses on hover/focus, off screen and in a hidden tab; never with reduced motion.
 * - <900px: a swipeable row of large portrait cards, no auto-advance.
 * Photos come from `photo` in data/company.ts; members without one get <NoPhoto>.
 */
export function TeamShowcase() {
  const [team, setTeam] = useState(0);
  const [open, setOpen] = useState(0);
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  const [auto, setAuto] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [held, setHeld] = useState(false); // hover or focus
  const [visible, setVisible] = useState(false);
  const [started, setStarted] = useState(false); // has been on screen at least once
  const [hidden, setHidden] = useState(false); // browser tab in the background
  const rootRef = useRef<HTMLElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLUListElement>(null);
  const intent = useRef(0);

  const teams = teamGroups.length;
  const { members } = teamGroups[team];
  const playing = auto && wide && !held && visible && !hidden;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setVisible(e.isIntersecting);
        if (e.isIntersecting) setStarted(true);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    const mq = window.matchMedia(WIDE);
    const onMq = () => setWide(mq.matches);
    const onVis = () => setHidden(document.hidden);
    mq.addEventListener('change', onMq);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      mq.removeEventListener('change', onMq);
      document.removeEventListener('visibilitychange', onVis);
      window.clearTimeout(intent.current);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => {
      if (open + 1 < members.length) setOpen(open + 1);
      else {
        setTeam((team + 1) % teams);
        setOpen(0);
      }
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(t);
  }, [playing, open, team, teams, members.length]);

  // a new team starts at its first portrait; on small screens also keep the active tab in view
  useEffect(() => {
    rowRef.current?.scrollTo({ left: 0, behavior: 'instant' });
    const row = tabsRef.current;
    const tab = row?.children[team] as HTMLElement | undefined;
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
  }, [team]);

  const pickTeam = (i: number) => {
    window.clearTimeout(intent.current);
    setTeam(mod(i, teams));
    setOpen(0);
    setAuto(false);
  };
  const pick = (i: number) => {
    window.clearTimeout(intent.current);
    setOpen(i);
    setAuto(false);
  };

  const onTabKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    pickTeam(team + step);
    (tabsRef.current?.children[mod(team + step, teams)] as HTMLElement | undefined)?.focus({ preventScroll: true });
  };

  // small screens: the card nearest the left edge is the open one
  const onScroll = () => {
    const row = rowRef.current;
    if (!row || wide) return;
    const left = row.getBoundingClientRect().left + parseFloat(getComputedStyle(row).paddingLeft);
    const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
    const dist = Array.from(row.children).map((c) => Math.abs(c.getBoundingClientRect().left - left));
    setOpen(atEnd ? dist.length - 1 : dist.indexOf(Math.min(...dist)));
  };

  return (
    <section
      ref={rootRef}
      className={`crew${playing ? ' playing' : ''}`}
      aria-label="Our team"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => {
        setHeld(false);
        window.clearTimeout(intent.current);
      }}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(false);
      }}
    >
      <div ref={tabsRef} className="crew-tabs" role="tablist" aria-label="Choose a team" onKeyDown={onTabKey}>
        {teamGroups.map((g, i) => (
          <button
            key={g.title}
            type="button"
            role="tab"
            id={`team-tab-${i}`}
            aria-controls="team-panel"
            aria-selected={i === team}
            tabIndex={i === team ? 0 : -1}
            className={`crew-tab${i === team ? ' on' : ''}`}
            onClick={() => pickTeam(i)}
          >
            <Icon name={g.icon} />
            <span>{g.title}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id="team-panel" aria-labelledby={`team-tab-${team}`}>
        <ul key={team} ref={rowRef} className={`crew-row n${members.length}`} onScroll={onScroll}>
          {members.map((m, i) => {
            const on = i === open;
            const lines = nameLines(m.name, wide);
            const cols = Math.max(...lines.map((l) => l.length));
            return (
              <li
                key={m.name}
                className={`crew-card${on ? ' on' : ''}${started ? ' show' : ''}`}
                style={{ '--i': i, '--cols': cols } as CSSProperties}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'mouse' || !wide || on) return;
                  window.clearTimeout(intent.current);
                  intent.current = window.setTimeout(() => pick(i), 90); // ignore portraits merely passed over
                }}
              >
                {m.photo ? <img src={m.photo} alt="" loading="lazy" draggable={false} /> : <NoPhoto name={m.name} />}
                <span className="crew-side" aria-hidden="true">
                  {m.name}
                </span>
                <div className="crew-info">
                  <small className="role">{m.role}</small>
                  <h3>
                    <span className="lr-sr">{m.name}</span>
                    {lines.map((l, k) => (
                      <FlapText
                        key={`${k}-${l}`}
                        text={started && on ? l : ''}
                        cols={l.length}
                        delay={(wide ? 260 : 0) + k * 120}
                      />
                    ))}
                  </h3>
                  <p>{m.text}</p>
                </div>
                <span className="crew-no" aria-hidden="true">
                  <b>{pad(i + 1)}</b> / {pad(members.length)}
                </span>
                {wide && (
                  <button type="button" aria-label={`Show ${m.name}`} aria-pressed={on} onClick={() => pick(i)} />
                )}
                {on && playing && <span className="crew-time" />}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
