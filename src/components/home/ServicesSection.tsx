import { Link } from 'react-router';
import { Icon } from '../ui/Icon';
import { Letters } from '../ui/Letters';
import { services } from '../../data/services';

/** Photo cards in the bento grid (Air Freight is the tall, highlighted one). */
const CARDS: { slug: string; title: string; img: string }[] = [
  { slug: 'air-freight', title: 'Air Freight', img: '/img/services/card-air.jpg' },
  { slug: 'sea-freight', title: 'Sea Freight', img: '/img/services/card-sea.jpg' },
  { slug: 'gcc-road-transport', title: 'GCC Road Transport', img: '/img/services/card-road.jpg' },
  { slug: 'warehousing', title: 'Warehousing', img: '/img/services/card-warehouse.jpg' },
];

const core = services.filter((s) => s.group !== 'delivery');
const delivery = services.filter((s) => s.group === 'delivery');

/**
 * Home: Our Core Services. Left: heading, lead and the core services as link rows.
 * Right: a bento grid of photo cards, then the delivery options as pills.
 */
export function ServicesSection() {
  return (
    <section id="services" className="stack">
      <div className="wrap svx">
        <div className="svx-left reveal">
          <span className="eyebrow">Our Core Services</span>
          <h2 className="svx-title lr">
            <Letters text="Logistics " />
            <em>
              <Letters text="without limits" />
            </em>
          </h2>
          <p className="lead">
            From express air freight to cost-effective sea shipping and GCC road transport. We provide end-to-end
            logistics tailored to your needs.
          </p>
          <ul className="svx-list">
            {core.map((s) => (
              <li key={s.slug}>
                <Link className="svx-row" to={`/${s.slug}`}>
                  <Icon name={s.icon} />
                  <span>{s.name}</span>
                  <Icon name="arrow-r" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="svx-right">
          <div className="svx-bento">
            {CARDS.map((c, i) => (
              <Link key={c.slug} className={`svx-card c${i} reveal back`} to={`/${c.slug}`}>
                <img src={c.img} alt="" loading="lazy" />
                <span className="svx-tx">
                  <span className="bar" aria-hidden="true" />
                  <h3>{c.title}</h3>
                </span>
                <span className="go" aria-hidden="true">
                  <Icon name="arrow-r" />
                </span>
              </Link>
            ))}
          </div>
          <ul className="svx-opts reveal" aria-label="Delivery options">
            {delivery.map((s) => (
              <li key={s.slug}>
                <Link className="svx-opt" to={`/${s.slug}`}>
                  <Icon name={s.icon} />
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
