import { MapPin, Package, Scale, Truck, XCircle, Zap } from 'lucide-react';

const STATUS_BADGE_MAP = {
  booked: 'bg-blue-100 text-blue-800 border-blue-200',
  'in-transit': 'bg-amber-100 text-amber-800 border-amber-200',
  'out-for-delivery': 'bg-purple-100 text-purple-800 border-purple-200',
  delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  cancelled: 'bg-slate-100 text-slate-700 border-slate-300',
};

/**
 * ParcelCard
 *
 * Presentational card component that displays a single parcel's core details:
 * trackingId, destinationCity, weightKg, serviceType, status, and charge.
 * Renders status via a colour-mapped pill badge, displays an EXPRESS tag only
 * for express serviceType, and displays a Cancel button only when status is
 * 'booked', invoking onCancel(trackingId) without performing API calls itself.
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
    STATUS_BADGE_MAP[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const isExpressService = serviceType === 'express';
  const isCancellable = status === 'booked';

  return (
    <article className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Package className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              <span>Tracking ID</span>
            </div>
            <p className="font-mono text-sm font-semibold text-slate-900">{trackingId}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isExpressService && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-bold tracking-wide text-rose-700">
                <Zap className="h-3 w-3" aria-hidden="true" />
                EXPRESS
              </span>
            )}
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${statusClasses}`}
            >
              {status}
            </span>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50/80 p-3.5 text-sm">
          <div>
            <dt className="flex items-center gap-1 text-xs font-medium text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Destination
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{destinationCity}</dd>
          </div>

          <div>
            <dt className="flex items-center gap-1 text-xs font-medium text-slate-500">
              <Scale className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Weight
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{weightKg} kg</dd>
          </div>

          <div>
            <dt className="flex items-center gap-1 text-xs font-medium text-slate-500">
              <Truck className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Service
            </dt>
            <dd className="mt-0.5 font-medium capitalize text-slate-800">{serviceType}</dd>
          </div>

          <div>
            <dt className="text-xs font-medium text-slate-500">Charge</dt>
            <dd className="mt-0.5 font-mono text-base font-bold text-indigo-700">
              ₹{charge}
            </dd>
          </div>
        </dl>
      </div>

      {isCancellable && typeof onCancel === 'function' && (
        <div className="mt-4 border-t border-slate-100 pt-3.5">
          <button
            type="button"
            onClick={() => onCancel(trackingId)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 transition-colors duration-200 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-1"
          >
            <XCircle className="h-4 w-4" aria-hidden="true" />
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
