import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  PackageSearch,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import NavBar from '../components/NavBar';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

const STATUS_BADGE_MAP = {
  booked: 'bg-blue-100 text-blue-800 border-blue-200',
  'in-transit': 'bg-orange-100 text-orange-800 border-orange-200',
  'out-for-delivery': 'bg-purple-100 text-purple-800 border-purple-200',
  delivered: 'bg-green-100 text-green-800 border-green-200',
  cancelled: 'bg-gray-100 text-gray-700 border-gray-300',
};

/**
 * TrackParcelPage
 *
 * Public AWB shipment tracking portal at '/track' and '/track/:trackingId'.
 * Queries GET /api/v1/parcels/track/:trackingId without exposing customer PII
 * and renders a chronological milestone timeline plus optional ePOD details.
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

  return (
    <div className="min-h-screen bg-slate-50">
      {token ? (
        <NavBar />
      ) : (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
            <Link
              to="/"
              className="text-xl font-extrabold tracking-tight text-slate-900"
            >
              Swift<span className="text-indigo-600">Parcel</span>
            </Link>
            <Link
              to="/"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Sign In
            </Link>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <PackageSearch className="h-6 w-6 text-indigo-600" aria-hidden="true" />
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Track Your Parcel
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Enter your SwiftParcel tracking ID (e.g., SP...) to view real-time hub scans and
            delivery milestones.
          </p>

          <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                required
                value={queryId}
                onChange={(event) => setQueryId(event.target.value)}
                placeholder="Enter tracking ID (e.g. SP17967...)"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              <span>Track Shipment</span>
            </button>
          </form>
        </section>

        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
            <span>Looking up shipment milestones...</span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-semibold text-rose-800"
          >
            <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && shipment && (
          <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Tracking Number
                </p>
                <p className="mt-0.5 font-mono text-lg font-bold text-slate-900">
                  {shipment.trackingId}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <span>
                    {shipment.originHub ? `${shipment.originHub.city} (${shipment.originHub.name})` : 'Origin Hub'}{' '}
                    → {shipment.destinationCity} ({shipment.weightKg} kg, {shipment.serviceType})
                  </span>
                </p>
              </div>

              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                  STATUS_BADGE_MAP[shipment.status] || 'bg-gray-100 text-gray-700 border-gray-300'
                }`}
              >
                {shipment.status}
              </span>
            </div>

            {shipment.deliveryProof && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <p className="font-bold">Electronic Proof of Delivery (ePOD)</p>
                  <p className="text-xs text-emerald-800">
                    {shipment.deliveryProof.receiverName
                      ? `Received by ${shipment.deliveryProof.receiverName}. `
                      : ''}
                    {shipment.deliveryProof.deliveryNotes || 'Handover verified by delivery agent.'}
                  </p>
                </div>
              </div>
            )}

            <div>
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
                <Truck className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <span>Shipment Milestone Timeline</span>
              </h2>
              <ol className="relative space-y-5 border-l-2 border-indigo-100 pl-6">
                {shipment.timeline.map((event, idx) => (
                  <li key={`${event.status}-${idx}`} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-indigo-600 shadow-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold capitalize text-slate-900">
                        {event.status}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {new Date(event.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-slate-700">{event.location}</p>
                    {event.remarks && (
                      <p className="mt-0.5 text-xs text-slate-500">{event.remarks}</p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
