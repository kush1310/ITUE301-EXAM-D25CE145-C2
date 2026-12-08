import { MapPin, Package, Scale, Truck, XCircle, Zap } from 'lucide-react';

const STATUS_BADGE_MAP = {
  booked: 'bg-blue-100 text-blue-900 border-blue-700',
  'in-transit': 'bg-orange-100 text-orange-900 border-orange-700',
  'out-for-delivery': 'bg-purple-100 text-purple-900 border-purple-700',
  delivered: 'bg-green-100 text-green-900 border-green-700',
  cancelled: 'bg-gray-200 text-gray-800 border-gray-600',
};

/**
 * ParcelCard
 *
 * Presentational manifest card displaying a parcel's trackingId,
 * destinationCity, weightKg, serviceType, status, and charge. Uses a tactile
 * shipping-label aesthetic (#E9E1D4 paper, #2E2E2E ink border, dashed stamp
 * framing) while preserving the strict colour-mapped status pill, EXPRESS tag
 * on express shipments, and Cancel button solely when status is 'booked'.
 *
 * @param   {Object}   props                 - Component props.
 * @param   {string}   props.trackingId      - Unique parcel tracking ID.
 * @param   {string}   props.destinationCity - Target delivery city name.
 * @param   {number}   props.weightKg        - Parcel weight in kilograms.
 * @param   {string}   props.serviceType     - Service tier ('standard' | 'express').
 * @param   {string}   props.status          - Current shipment lifecycle status.
 * @param   {number}   props.charge          - Computed fare in Indian Rupees.
 * @param   {Function} [props.onCancel]      - Callback invoked with trackingId when Cancel is clicked.
 * @returns {JSX.Element}
 */
export default function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
}) {
  const statusClasses =
    STATUS_BADGE_MAP[status] || 'bg-gray-200 text-gray-800 border-gray-600';
  const isExpressService = serviceType === 'express';
  const isCancellable = status === 'booked';

  return (
    <article className="zine-card flex h-full flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_rgba(46,46,46,0.2)]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-concrete">
              <Package className="h-3.5 w-3.5 text-burnt-orange" aria-hidden="true" />
              <span>Waybill No.</span>
            </div>
            <p className="text-sm font-bold tracking-tight text-ink">{trackingId}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isExpressService && (
              <span className="inline-flex items-center gap-1 rounded border border-muted-red bg-muted-red/10 px-2 py-0.5 text-xs font-bold tracking-wider text-muted-red">
                <Zap className="h-3 w-3" aria-hidden="true" />
                EXPRESS
              </span>
            )}
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${statusClasses}`}
            >
              {status}
            </span>
          </div>
        </div>

        <dl className="torn-divider grid grid-cols-2 gap-3 pt-3.5 text-sm">
          <div>
            <dt className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-concrete">
              <MapPin className="h-3.5 w-3.5 text-ink/70" aria-hidden="true" />
              <span>Destination</span>
            </dt>
            <dd className="mt-0.5 font-bold text-ink">{destinationCity}</dd>
          </div>

          <div>
            <dt className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-concrete">
              <Scale className="h-3.5 w-3.5 text-ink/70" aria-hidden="true" />
              <span>Weight</span>
            </dt>
            <dd className="mt-0.5 font-bold text-ink">{weightKg} kg</dd>
          </div>

          <div>
            <dt className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-concrete">
              <Truck className="h-3.5 w-3.5 text-ink/70" aria-hidden="true" />
              <span>Service</span>
            </dt>
            <dd className="mt-0.5 font-bold capitalize text-ink">{serviceType}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-concrete">
              Tariff
            </dt>
            <dd className="mt-0.5 text-base font-bold text-burnt-orange">₹{charge}</dd>
          </div>
        </dl>
      </div>

      {isCancellable && typeof onCancel === 'function' && (
        <div className="torn-divider mt-4 pt-3.5">
          <button
            type="button"
            onClick={() => onCancel(trackingId)}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-muted-red bg-paper px-3.5 py-2 text-sm font-semibold text-muted-red transition-all duration-200 hover:bg-muted-red hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2 active:-translate-y-px"
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            <span>Cancel</span>
          </button>
        </div>
      )}
    </article>
  );
}
