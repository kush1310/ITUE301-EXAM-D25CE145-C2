import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  MapPin,
  PackagePlus,
  Printer,
  Scale,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import NavBar from '../components/NavBar';
import { PanelSkeletonBlock } from '../components/SkeletonLoader';
import WaybillModal from '../components/WaybillModal';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

/**
 * BookParcelPage
 *
 * Protected parcel booking console at '/book'. Uses controlled React state for
 * originHubId, destinationCity, weightKg, and serviceType, derives the live
 * estimated charge directly during render (never stored in separate state),
 * displays a live stamped tariff & SLA preview ticket in an asymmetric 7/5
 * grid, and submits bookings to POST /api/v1/parcels.
 *
 * @returns {JSX.Element}
 */
export default function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('1');
  const [serviceType, setServiceType] = useState('standard');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [bookedParcel, setBookedParcel] = useState(null);
  const [waybillParcel, setWaybillParcel] = useState(null);

  const numericWeight = Number(weightKg);
  const isWeightValid = weightKg !== '' && !Number.isNaN(numericWeight) && numericWeight > 0;
  const estimatedCharge = isWeightValid
    ? Math.round((50 + 20 * numericWeight) * (serviceType === 'express' ? 1.5 : 1))
    : 0;

  const selectedHub = hubs.find((hub) => hub._id === originHubId);

  useEffect(() => {
    let isMounted = true;

    async function fetchAvailableHubs() {
      setHubsLoading(true);
      try {
        const response = await fetch(`${API_V1_URL}/hubs`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Failed to load dispatch hubs.');
        }

        if (isMounted && Array.isArray(data.hubs)) {
          setHubs(data.hubs);
          const firstOperational = data.hubs.find((hub) => hub.isOperational);
          if (firstOperational) {
            setOriginHubId(firstOperational._id);
          } else if (data.hubs.length > 0) {
            setOriginHubId(data.hubs[0]._id);
          }
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(error.message || 'Unable to fetch origin hubs.');
        }
      } finally {
        if (isMounted) {
          setHubsLoading(false);
        }
      }
    }

    fetchAvailableHubs();
    return () => {
      isMounted = false;
    };
  }, []);

  /**
   * handleBookSubmit
   *
   * Sends the controlled parcel payload to POST /api/v1/parcels with the
   * customer's Bearer token. Handles 401 expiry by logging out and returning
   * to '/', and displays the server-returned trackingId on 201 creation.
   *
   * @param   {React.FormEvent<HTMLFormElement>} event - Form submission event.
   * @returns {Promise<void>}
   */
  async function handleBookSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setBookedParcel(null);
    setSubmitting(true);

    try {
      const response = await fetch(`${API_V1_URL}/parcels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          originHubId,
          destinationCity: destinationCity.trim(),
          weightKg: Number(weightKg),
          serviceType,
        }),
      });

      if (response.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.message || 'Unable to book parcel. Please verify your entries.');
        return;
      }

      setBookedParcel(data.parcel);
      setDestinationCity('');
      setWeightKg('1');
      setServiceType('standard');
    } catch {
      setErrorMessage('Network error while booking parcel. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh]">
      <NavBar />

      <main className="mx-auto max-w-[1280px] px-6 py-8">
        <div className="animate-entry mb-8 border-b-2 border-ink pb-5">
          <p className="text-xs font-bold uppercase tracking-widest text-burnt-orange">
            Dispatch Manifest Entry
          </p>
          <h1 className="mt-1 text-4xl font-bold text-ink">Book a New Parcel</h1>
          <p className="mt-1.5 max-w-[70ch] text-sm text-concrete">
            Select an operational origin hub, enter destination and package weight, and verify the
            stamped tariff before creating a waybill.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="zine-card animate-entry p-6 lg:col-span-7">
            {errorMessage && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-lg border border-muted-red bg-muted-red/10 p-3.5 text-sm font-medium text-muted-red"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {bookedParcel && (
              <div
                role="status"
                className="mb-6 rounded-lg border-2 border-olive-drab bg-olive-drab/15 p-4 text-ink"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-olive-drab"
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <p className="text-sm font-bold">Parcel booked successfully</p>
                    <p className="text-xs">
                      Tracking ID:{' '}
                      <span className="font-bold underline">{bookedParcel.trackingId}</span> |
                      Confirmed Charge: <span className="font-bold">₹{bookedParcel.charge}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <Link
                        to="/my-parcels"
                        className="cursor-pointer text-xs font-bold text-denim-blue underline hover:text-ink"
                      >
                        View in My Parcels
                      </Link>
                      <button
                        type="button"
                        onClick={() => setWaybillParcel(bookedParcel)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:bg-burnt-orange"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Print Waybill</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {hubsLoading ? (
              <PanelSkeletonBlock rows={3} />
            ) : (
              <form onSubmit={handleBookSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="origin-hub"
                    className="block text-xs font-bold uppercase tracking-wider text-ink"
                  >
                    Origin Hub
                  </label>
                  <select
                    id="origin-hub"
                    required
                    value={originHubId}
                    onChange={(event) => setOriginHubId(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                  >
                    <option value="" disabled>
                      Choose an origin hub
                    </option>
                    {hubs.map((hub) => (
                      <option key={hub._id} value={hub._id}>
                        {hub.name} ({hub.city} - {hub.pincode})
                        {hub.isOperational ? '' : ' [Offline]'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="destination-city"
                    className="block text-xs font-bold uppercase tracking-wider text-ink"
                  >
                    Destination City
                  </label>
                  <div className="relative mt-1.5">
                    <MapPin
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
                      aria-hidden="true"
                    />
                    <input
                      id="destination-city"
                      type="text"
                      required
                      value={destinationCity}
                      onChange={(event) => setDestinationCity(event.target.value)}
                      placeholder="e.g., Bengaluru"
                      className="w-full rounded-lg border border-ink bg-paper py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="parcel-weight"
                      className="block text-xs font-bold uppercase tracking-wider text-ink"
                    >
                      Weight (kg)
                    </label>
                    <div className="relative mt-1.5">
                      <Scale
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
                        aria-hidden="true"
                      />
                      <input
                        id="parcel-weight"
                        type="number"
                        required
                        min="0.1"
                        max="30"
                        step="0.1"
                        value={weightKg}
                        onChange={(event) => setWeightKg(event.target.value)}
                        className="w-full rounded-lg border border-ink bg-paper py-2.5 pl-10 pr-3.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="service-type"
                      className="block text-xs font-bold uppercase tracking-wider text-ink"
                    >
                      Service Type
                    </label>
                    <div className="relative mt-1.5">
                      <Truck
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
                        aria-hidden="true"
                      />
                      <select
                        id="service-type"
                        value={serviceType}
                        onChange={(event) => setServiceType(event.target.value)}
                        className="w-full rounded-lg border border-ink bg-paper py-2.5 pl-10 pr-3.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                      >
                        <option value="standard">Standard (1.0×)</option>
                        <option value="express">Express (1.5× Priority)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="zine-stamp flex flex-wrap items-center justify-between gap-4 bg-dirty-yellow/25 px-4 py-3.5">
                  <div>
                    <span className="text-base font-bold text-ink">
                      Estimated charge: ₹{estimatedCharge}
                    </span>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink">
                      <Clock className="h-3.5 w-3.5 text-burnt-orange" aria-hidden="true" />
                      <span>
                        Estimated delivery SLA:{' '}
                        {serviceType === 'express' ? '1-2 business days' : '3-5 business days'}
                      </span>
                    </p>
                  </div>
                  <span className="text-xs font-bold text-burnt-orange">
                    (₹50 + ₹20 × kg){serviceType === 'express' ? ' × 1.5' : ''}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || hubsLoading || !originHubId}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-ink px-5 py-3 text-sm font-semibold text-paper transition-all duration-200 hover:bg-burnt-orange hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2 active:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <PackagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Issuing Waybill...' : 'Confirm & Book Parcel'}</span>
                </button>
              </form>
            )}
          </section>

          <aside className="space-y-6 lg:col-span-5">
            <div className="duct-tape zine-card-elevated animate-entry p-6">
              <div className="flex items-center justify-between border-b border-ink/25 pb-3">
                <h2 className="text-base font-bold uppercase tracking-wider text-ink">
                  Live Manifest Preview
                </h2>
                <span className="rounded border border-ink bg-paper px-2 py-0.5 text-xs font-bold uppercase text-ink">
                  {serviceType}
                </span>
              </div>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-concrete">Origin Facility</dt>
                  <dd className="text-right font-bold text-ink">
                    {selectedHub ? `${selectedHub.name} (${selectedHub.city})` : 'Pending'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-concrete">Destination</dt>
                  <dd className="text-right font-bold text-ink">
                    {destinationCity.trim() || 'Not specified'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-concrete">Declared Weight</dt>
                  <dd className="text-right font-bold text-ink">
                    {isWeightValid ? `${numericWeight} kg` : '0 kg'}
                  </dd>
                </div>
                <div className="torn-divider flex justify-between gap-2 pt-3 text-base font-bold">
                  <dt className="text-ink">Total Estimate</dt>
                  <dd className="text-burnt-orange">₹{estimatedCharge}</dd>
                </div>
              </dl>
            </div>

            <div className="zine-card p-6">
              <h2 className="text-base font-bold text-ink">Dispatch Guidelines</h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink/85">
                <li>Permitted parcel weight ranges strictly from 0.1 kg to 30 kg per booking.</li>
                <li>
                  Final fare is recomputed on the Express server at booking time to guarantee billing
                  integrity.
                </li>
                <li>
                  Shipments may be cancelled only while status remains{' '}
                  <span className="font-bold">booked</span>.
                </li>
                <li>
                  Origin hubs marked [Offline] are undergoing maintenance and reject new bookings.
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </main>

      <WaybillModal parcel={waybillParcel} onClose={() => setWaybillParcel(null)} />
    </div>
  );
}
