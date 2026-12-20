import { Icon } from './Icon';
import { PickupForm, type ShipmentMode } from './PickupForm';

/**
 * The Request Pickup card used everywhere (home section, service and solution page sidebars):
 * white card with an icon header, then the pickup form. Styles: main.css "Request a pickup" (.pcard).
 */
export function PickupCard({
  id,
  className = '',
  defaultMode = '',
}: {
  /** anchor id, e.g. "pickup" so header links scroll to it */
  id?: string;
  className?: string;
  defaultMode?: ShipmentMode | '';
}) {
  return (
    <div className={`pickup pcard ${className}`.trim()} id={id}>
      <div className="pcard-head">
        <span className="pcard-ic">
          <Icon name="box" />
        </span>
        <div>
          <h3>Request Pickup</h3>
          <p>Arrange a pickup for your shipment.</p>
        </div>
      </div>
      <PickupForm defaultMode={defaultMode} submitLabel="Submit pickup details" />
    </div>
  );
}
