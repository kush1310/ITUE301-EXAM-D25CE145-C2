import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, Loader2, MapPin, PackagePlus, Printer, Scale, ShieldAlert, Truck } from 'lucide-react';
import NavBar from '../components/NavBar';
import WaybillModal from '../components/WaybillModal';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

/**
 * BookParcelPage
 *
 * Protected parcel booking form at '/book'. Uses controlled React state for
 * originHubId, destinationCity, weightKg, and serviceType, derives the live
 * estimated charge directly during render (never stored in separate state),
 * and submits bookings to POST /api/v1/parcels to display the server-assigned
 * trackingId.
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
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Book a New Parcel
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Select an operational origin hub, specify destination and weight, and review your
            instant tariff estimate before dispatch.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
            {errorMessage && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {bookedParcel && (
              <div
                role="status"
                className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="text-sm font-bold">Parcel booked successfully</p>
                    <p className="text-xs text-emerald-800">
                      Tracking ID:{' '}
                      <span className="font-mono font-bold text-emerald-950">
                        {bookedParcel.trackingId}
                      </span>{' '}
                      | Confirmed Charge: <span className="font-mono font-bold">₹{bookedParcel.charge}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <Link
                        to="/my-parcels"
                        className="inline-flex items-center text-xs font-semibold text-emerald-700 underline hover:text-emerald-900"
                      >
                        View in My Parcels
                      </Link>
                      <button
                        type="button"
                        onClick={() => setWaybillParcel(bookedParcel)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        Print Waybill
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleBookSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="origin-hub"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Origin Hub
                </label>
                {hubsLoading ? (
                  <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
                    <span>Loading regional hubs...</span>
                  </div>
                ) : (
                  <select
                    id="origin-hub"
                    required
                    value={originHubId}
                    onChange={(event) => setOriginHubId(event.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                )}
              </div>

              <div>
                <label
                  htmlFor="destination-city"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Destination City
                </label>
                <div className="relative mt-1.5">
                  <MapPin
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="destination-city"
                    type="text"
                    required
                    value={destinationCity}
                    onChange={(event) => setDestinationCity(event.target.value)}
                    placeholder="e.g., Bengaluru"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="parcel-weight"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Weight (kg)
                  </label>
                  <div className="relative mt-1.5">
                    <Scale
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="service-type"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Service Type
                  </label>
                  <div className="relative mt-1.5">
                    <Truck
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <select
                      id="service-type"
                      value={serviceType}
                      onChange={(event) => setServiceType(event.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="standard">Standard (1.0x)</option>
                      <option value="express">Express (1.5x Priority)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3.5">
                <div>
                  <span className="text-sm font-semibold text-indigo-950">
                    Estimated charge: ₹{estimatedCharge}
                  </span>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-indigo-800">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Estimated delivery SLA:{' '}
                      {serviceType === 'express' ? '1-2 business days' : '3-5 business days'}
                    </span>
                  </p>
                </div>
                <span className="text-xs font-medium text-indigo-700">
                  Formula: (₹50 + ₹20 × kg){serviceType === 'express' ? ' × 1.5' : ''}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || hubsLoading || !originHubId}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PackagePlus className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Booking Parcel...' : 'Confirm & Book Parcel'}</span>
              </button>
            </form>
          </section>

          <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Booking Guidelines</h2>
            <ul className="space-y-2.5 text-xs leading-relaxed text-slate-600">
              <li>Permitted parcel weight ranges from 0.1 kg to 30 kg per booking.</li>
              <li>
                Final fare is verified and calculated on the server at dispatch time to guarantee
                billing integrity.
              </li>
              <li>
                Parcels can be cancelled by the owner only while their status remains{' '}
                <span className="font-semibold text-slate-800">booked</span>.
              </li>
              <li>
                Origin hubs marked offline are undergoing maintenance and cannot accept new
                bookings.
              </li>
            </ul>
          </aside>
        </div>
      </main>

      <WaybillModal parcel={waybillParcel} onClose={() => setWaybillParcel(null)} />
    </div>
  );
}
