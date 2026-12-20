import { PickupCard } from '../ui/PickupCard';
import { MessageForm } from '../ui/MessageForm';
import { Icon } from '../ui/Icon';
import { Letters } from '../ui/Letters';

/** Line-art delivery truck on a dashed route between map pins (decoration beside the section title). */
function RouteArt() {
  return (
    <svg className="pc-art" viewBox="0 0 420 120" aria-hidden="true">
      <path className="route" d="M14 96 C 70 96, 80 40, 150 46 S 240 92, 300 70" />
      <g className="pin" transform="translate(150 22)">
        <path d="M0 22s-10-9-10-16a10 10 0 0 1 20 0c0 7-10 16-10 16z" />
        <circle cx="0" cy="6" r="3.2" />
      </g>
      <g className="pin" transform="translate(14 74)">
        <path d="M0 22s-8-7-8-13a8 8 0 0 1 16 0c0 6-8 13-8 13z" />
        <circle cx="0" cy="9" r="2.6" />
      </g>
      <g className="truck" transform="translate(302 36)">
        {/* box + cab, wheels, window, speed lines */}
        <path d="M2 8h62v42H2zM64 22h22l16 16v12H64z" />
        <path d="M70 27h13l10 10H70z" />
        <circle cx="22" cy="54" r="8" />
        <circle cx="84" cy="54" r="8" />
        <path className="speed" d="M-22 20h16M-30 32h22M-20 44h12" />
      </g>
    </svg>
  );
}

/**
 * Home: section title + route illustration, then two white cards: Request Pickup and Contact Us
 * (ids #pickup and #contact are nav targets).
 */
export function PickupContactSection() {
  return (
    <section id="pickup" className="stack">
      <div className="wrap">
        <div className="pc-head reveal">
          <div>
            <h2 className="pc-title lr">
              <Letters text="Request a pickup" />
            </h2>
            <p>Tell us where and when to collect your shipment.</p>
          </div>
          <RouteArt />
        </div>

        <div className="pc">
          <PickupCard className="reveal" />

          <div className="contact pcard reveal" id="contact">
            <div className="pcard-head">
              <span className="pcard-ic">
                <Icon name="headset" />
              </span>
              <div>
                <h3>Contact Us</h3>
                <p>Get in touch with our team.</p>
              </div>
            </div>
            <MessageForm />
          </div>
        </div>
      </div>
    </section>
  );
}
