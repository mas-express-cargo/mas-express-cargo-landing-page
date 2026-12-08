import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Handover, TrackingErrorKind, TrackingResult } from '../../lib/api';
import { CONTACT } from '../../lib/site';
import { Icon } from '../ui/Icon';

// The order a shipment moves in (Departed → In Transit → Arrived → Customs Clearance at the destination).
// The billing app's statuses map onto these in STAGE in src/lib/api.ts.
const STEPS = [
  'Booked & Dispatch',
  'Departed',
  'In Transit',
  'Arrived',
  'Customs Clearance',
  'Out for Delivery',
  'Delivered',
];
const show = (v: unknown) => (v != null && v !== '' ? String(v) : '—');
const num = (i: number) => String(i + 1).padStart(2, '0');

/** A lookup that came back empty or failed (see TrackingError in src/lib/api.ts) */
export interface TrackingFailure {
  no: string;
  kind: TrackingErrorKind;
  message: string;
}

const FAILURE_TITLE: Record<TrackingErrorKind, string> = {
  not_found: 'Tracking number not found',
  invalid: 'That doesn’t look like a tracking number',
  unavailable: 'Tracking is unavailable right now',
};

/** Tracking result panel on /track; hidden (CSS) until a search has been made. */
export function TrackingSection({
  result,
  failure = null,
}: {
  result: TrackingResult | null;
  failure?: TrackingFailure | null;
}) {
  if (!result && failure) return <FailurePanel f={failure} />;
  const r = result;
  const summary: [string, unknown][] = [
    ['Tracking No.', r?.no],
    ['Last Status Date', r?.lastStatusDate],
    ['Shipper', r?.shipper],
    ['Consignee', r?.consignee],
    ['Booking Date', r?.bookingDate],
    ['Last Status', r?.lastStatus],
  ];
  const details: [string, unknown][] = [
    ['Origin:', r?.origin],
    ['Destination:', r?.destination],
    ['Service Type:', r?.serviceType],
    ['No. of Pieces:', r?.pieces],
    ['Weight:', r?.weight],
  ];
  const stage = r?.stage ?? -1;
  // red progress line: 0 before the first step, 1 at "Delivered"
  const fill = Math.max(0, stage) / (STEPS.length - 1);

  return (
    <section id="tracking" className={r ? 'show' : undefined} aria-live="polite">
      <div className="wrap">
        <div className="tbox">
          <div className="tb-head">
            <div>
              <span className="eyebrow">Shipment Tracking</span>
              <h2 className="big">
                Track Your <em>Shipment</em>
              </h2>
            </div>
            <div className="tb-badges">
              <span className="tb-no">
                <small>Tracking No.</small>
                <b>{show(r?.no)}</b>
              </span>
              <span className={`tb-status${stage >= 0 ? ' live' : ''}`}>
                <i aria-hidden="true" />
                {stage >= 0 ? STEPS[stage] : show(r?.lastStatus)}
              </span>
            </div>
          </div>

          {/* once handed over, the delivery company's tracking takes over, so the MAS progress steps are hidden */}
          {r?.handover ? (
            <HandoverCard h={r.handover} />
          ) : (
            <ol
              className="steps"
              id="steps"
              aria-label="Shipment Tracking History"
              style={{ '--fill': fill, '--n': STEPS.length } as CSSProperties}
            >
              {STEPS.map((s, i) => (
                <li
                  key={s}
                  className={i < stage ? 'done' : i === stage ? 'done cur' : undefined}
                  aria-current={i === stage ? 'step' : undefined}
                >
                  <span className="dot">{i <= stage ? <Icon name="check" /> : num(i)}</span>
                  <span className="lbl">{s}</span>
                </li>
              ))}
            </ol>
          )}

          <div className="tgrid">
            <div>
              <h3>
                <span className="ic">
                  <Icon name="radar" />
                </span>
                Shipment Summary
              </h3>
              <dl>
                {summary.map(([k, v]) => (
                  <Pair key={k} k={k} v={v} />
                ))}
              </dl>
            </div>
            <div>
              <h3>
                <span className="ic">
                  <Icon name="truck" />
                </span>
                Shipment Details
              </h3>
              <dl>
                {details.map(([k, v]) => (
                  <Pair key={k} k={k} v={v} />
                ))}
              </dl>
            </div>
          </div>

          <div className="hist-card">
            <h3>
              <span className="ic">
                <Icon name="clock" />
              </span>
              Shipment Tracking History
            </h3>
            <div className="hist-scroll">
              <table className="hist">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Activity</th>
                    <th>Location</th>
                  </tr>
                </thead>
                <tbody id="hist">
                  {r?.history.length ? (
                    r.history.map((h, i) => (
                      <tr key={i}>
                        <td>{h.date}</td>
                        <td>{h.activity}</td>
                        <td>{h.location}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="empty">
                        <Icon name="clock" />
                        No tracking events loaded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {import.meta.env.DEV && !import.meta.env.API_BASE && (
            <p className="note">
              Developer note (dev server only): set <code>API_BASE</code> in <code>.env.local</code> to the MAS billing
              app's address to load real tracking.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Replaces the result panel when the lookup found nothing, the number is malformed, or the service is down */
const FailurePanel = ({ f }: { f: TrackingFailure }) => (
  <section id="tracking" className="show" aria-live="polite">
    <div className="wrap">
      <div className="tbox">
        <div className="tb-head">
          <div>
            <span className="eyebrow">Shipment Tracking</span>
            <h2 className="big">
              Track Your <em>Shipment</em>
            </h2>
          </div>
          <div className="tb-badges">
            <span className="tb-no">
              <small>Tracking No.</small>
              <b>{show(f.no)}</b>
            </span>
          </div>
        </div>
        <div className={`trk-fail ${f.kind}`} role="alert">
          <span className="ic">
            <Icon name={f.kind === 'unavailable' ? 'clock' : 'alert'} />
          </span>
          <div>
            <h3>{FAILURE_TITLE[f.kind]}</h3>
            <p>{f.message}</p>
            {f.kind !== 'unavailable' && (
              <p className="hint">
                Check the number printed on your MAS invoice and try again, or call us toll free on{' '}
                <a href={CONTACT.tollFree.href}>{CONTACT.tollFree.label}</a>.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  </section>
);

/**
 * Shown once MAS has handed the shipment to the delivery company at the destination (both routes: MAS flies it and the
 * company only delivers, or the company carries it all from the warehouse). From here the company's own tracking is the
 * up-to-date one, so the button opens it in a new tab (and copies the number so it can be pasted there); the MAS
 * history below stays for the journey so far.
 */
function HandoverCard({ h }: { h: Handover }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = () => {
    void copyText(h.trackingNo).then((ok) => {
      if (!ok) return;
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="handover" role="status">
      <span className="ic">
        <Icon name="truck" />
      </span>
      <div className="ho-text">
        <h3>Handed over to {h.company} for delivery</h3>
        <p>
          {h.company} tracking no. <b>{h.trackingNo}</b>
          <button
            type="button"
            className={`ho-copy${copied ? ' ok' : ''}`}
            onClick={copy}
            aria-label={copied ? 'Tracking number copied' : `Copy ${h.company} tracking number`}
            title={copied ? 'Copied' : 'Copy'}
          >
            <Icon name={copied ? 'check' : 'copy'} />
          </button>
          <span className="ho-copied" aria-live="polite">
            {copied ? 'Copied' : ''}
          </span>
          {h.url ? null : <> · Track it on {h.company}'s website with this number.</>}
        </p>
      </div>
      {h.url && (
        // copy first, then let the link open the company's page as normal
        <a className="btn brand" href={h.url} target="_blank" rel="noopener noreferrer" onClick={copy}>
          Track on {h.company} <Icon name="arrow" />
        </a>
      )}
    </div>
  );
}

/** Clipboard API, with a textarea fallback for non-secure (http) origins and older browsers. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the fallback */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

const Pair = ({ k, v }: { k: string; v: unknown }) => (
  <>
    <dt>{k.replace(/:$/, '')}</dt>
    <dd>{show(v)}</dd>
  </>
);
