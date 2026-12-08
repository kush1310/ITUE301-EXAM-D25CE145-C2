import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  MapPin,
  PackageSearch,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import NavBar from '../components/NavBar';
import { PanelSkeletonBlock } from '../components/SkeletonLoader';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

const STATUS_BADGE_MAP = {
  booked: 'bg-blue-100 text-blue-900 border-blue-700',
  'in-transit': 'bg-orange-100 text-orange-900 border-orange-700',
  'out-for-delivery': 'bg-purple-100 text-purple-900 border-purple-700',
  delivered: 'bg-green-100 text-green-900 border-green-700',
  cancelled: 'bg-gray-200 text-gray-800 border-gray-600',
};

const STEPPER_STEPS = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

/**
 * TrackParcelPage
 *
 * Public AWB shipment tracking console at '/track' and '/track/:trackingId'.
 * Queries GET /api/v1/parcels/track/:trackingId without exposing customer PII,
 * displays a 4-stage Delhivery-style horizontal milestone bar, and renders
 * the chronological scan ledger plus optional ePOD confirmation.
 *
 * @returns {JSX.Element}
 */
export default function TrackParcelPage() {
  const { trackingId: routeTrackingId } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [queryId, setQueryId] = useState(routeTrackingId || '');
  const [shipment, setShipment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!routeTrackingId) {
      return;
    }

    let isMounted = true;
    setQueryId(routeTrackingId);

    async function fetchShipmentTimeline() {
      setLoading(true);
      setError('');
      setShipment(null);
      try {
        const response = await fetch(
          `${API_V1_URL}/parcels/track/${encodeURIComponent(routeTrackingId.trim())}`
        );
        const data = await response.json();
        if (!response.ok) {
          if (isMounted) {
            setError(data.message || 'Tracking ID not found.');
          }
          return;
        }
        if (isMounted) {
          setShipment(data.shipment);
        }
      } catch {
        if (isMounted) {
          setError('Unable to fetch tracking timeline. Please try again.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchShipmentTimeline();
    return () => {
      isMounted = false;
    };
  }, [routeTrackingId]);

  /**
   * handleSearchSubmit
   *
   * Navigates to /track/:trackingId when the user submits a tracking code.
   *
   * @param   {React.FormEvent<HTMLFormElement>} event - Form submission event.
   * @returns {void}
   */
  function handleSearchSubmit(event) {
    event.preventDefault();
    const cleaned = queryId.trim();
    if (!cleaned) {
      return;
    }
    navigate(`/track/${encodeURIComponent(cleaned)}`);
  }

  const activeStepIndex = shipment ? STEPPER_STEPS.indexOf(shipment.status) : -1;

  return (
    <div className="min-h-[100dvh]">
      {token ? (
        <NavBar />
      ) : (
        <header className="sticky top-0 z-[100] border-b-2 border-ink bg-paper/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-3.5">
            <Link to="/" className="cursor-pointer text-xl font-bold tracking-tight text-ink">
              Swift<span className="text-burnt-orange">Parcel</span>
            </Link>
            <Link
              to="/"
              className="cursor-pointer rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-burnt-orange"
            >
              Sign In
            </Link>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-[1280px] space-y-8 px-6 py-8">
        <section className="zine-card-elevated animate-entry grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-widest text-burnt-orange">
              Public Waybill Lookup
            </p>
            <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold text-ink">
              <PackageSearch className="h-7 w-7 text-burnt-orange" aria-hidden="true" />
              <span>Track Your Parcel</span>
            </h1>
            <p className="mt-1.5 text-sm text-concrete">
              Enter any SwiftParcel tracking number (e.g. SP...) to inspect live hub scans.
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col justify-center gap-3 sm:flex-row sm:items-center lg:col-span-7"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
                aria-hidden="true"
              />
              <input
                type="text"
                required
                aria-label="Tracking ID"
                value={queryId}
                onChange={(event) => setQueryId(event.target.value)}
                placeholder="Enter tracking ID (e.g. SP17967...)"
                className="w-full rounded-lg border border-ink bg-paper py-3 pl-10 pr-3.5 text-sm font-bold text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-ink px-6 py-3 text-sm font-semibold text-paper transition-all duration-200 hover:bg-burnt-orange active:-translate-y-px disabled:opacity-60"
            >
              <span>Track Shipment</span>
            </button>
          </form>
        </section>

        {loading && <PanelSkeletonBlock rows={4} />}

        {!loading && error && (
          <div
            role="alert"
            className="zine-card flex items-center gap-2.5 border-muted-red bg-muted-red/10 p-5 text-sm font-bold text-muted-red"
          >
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && shipment && (
          <div className="animate-entry grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="zine-card space-y-6 p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink/25 pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-concrete">
                    Waybill Number
                  </p>
                  <p className="mt-0.5 text-xl font-bold text-ink">{shipment.trackingId}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-ink/85">
                    <MapPin className="h-4 w-4 text-burnt-orange" aria-hidden="true" />
                    <span>
                      {shipment.originHub
                        ? `${shipment.originHub.city} (${shipment.originHub.name})`
                        : 'Origin Hub'}{' '}
                      → {shipment.destinationCity}
                    </span>
                  </p>
                </div>

                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                    STATUS_BADGE_MAP[shipment.status] || 'bg-gray-200 text-gray-800 border-gray-600'
                  }`}
                >
                  {shipment.status}
                </span>
              </div>

              {shipment.status !== 'cancelled' && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {STEPPER_STEPS.map((stepName, index) => {
                    const isCompleted = activeStepIndex >= index;
                    return (
                      <div
                        key={stepName}
                        className={`rounded-lg border p-3 text-xs transition-colors ${
                          isCompleted
                            ? 'border-ink bg-ink text-paper'
                            : 'border-ink/25 bg-paper text-concrete'
                        }`}
                      >
                        <p className="font-bold uppercase tracking-wider">0{index + 1}</p>
                        <p className="mt-1 font-bold capitalize">{stepName}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-ink">
                  <Truck className="h-5 w-5 text-burnt-orange" aria-hidden="true" />
                  <span>Scan Ledger Timeline</span>
                </h2>
                <ol className="relative space-y-5 border-l-2 border-ink/35 pl-6">
                  {shipment.timeline.map((event, idx) => (
                    <li key={`${event.status}-${idx}`} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-paper bg-burnt-orange"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-bold uppercase tracking-wide text-ink">
                          {event.status}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-concrete">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {new Date(event.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-semibold text-ink/90">{event.location}</p>
                      {event.remarks && (
                        <p className="mt-0.5 text-xs text-concrete">{event.remarks}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <aside className="space-y-5 lg:col-span-4">
              <div className="duct-tape zine-card p-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-ink">
                  Consignment Specs
                </h2>
                <dl className="mt-3 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-concrete">Weight</dt>
                    <dd className="font-bold text-ink">{shipment.weightKg} kg</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-concrete">Service Tier</dt>
                    <dd className="font-bold uppercase text-ink">{shipment.serviceType}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-concrete">Destination</dt>
                    <dd className="font-bold text-ink">{shipment.destinationCity}</dd>
                  </div>
                </dl>
              </div>

              {shipment.deliveryProof && (
                <div className="zine-stamp bg-olive-drab/15 p-5 text-ink">
                  <div className="flex items-center gap-2 text-sm font-bold text-olive-drab">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <span>ePOD Verified</span>
                  </div>
                  <p className="mt-2 text-xs text-ink">
                    {shipment.deliveryProof.receiverName
                      ? `Received by: ${shipment.deliveryProof.receiverName}`
                      : 'Delivery confirmed by agent.'}
                  </p>
                  {shipment.deliveryProof.deliveryNotes && (
                    <p className="mt-1 text-xs text-concrete">
                      Note: {shipment.deliveryProof.deliveryNotes}
                    </p>
                  )}
                </div>
              )}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
