import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Filter, Loader2, PackageOpen, PlusCircle, ShieldAlert } from 'lucide-react';
import NavBar from '../components/NavBar';
import ParcelCard from '../components/ParcelCard';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

const FILTER_OPTIONS = [
  'All',
  'booked',
  'in-transit',
  'out-for-delivery',
  'delivered',
  'cancelled',
];

/**
 * MyParcelsPage
 *
 * Protected customer shipment dashboard at '/my-parcels'. Fetches the
 * logged-in customer's parcels from GET /api/v1/parcels/my inside useEffect,
 * maintains parcels/loading/error states, handles 401 by logging out and
 * redirecting to '/', supports client-side filtering without extra API calls,
 * and updates cancelled parcels in place from PATCH /api/v1/parcels/:id/cancel.
 *
 * @returns {JSX.Element}
 */
export default function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function fetchMyParcels() {
      setLoading(true);
      setError('');

      try {
        const response = await fetch(`${API_V1_URL}/parcels/my`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }

        if (!response.ok) {
          throw new Error('Request failed');
        }

        const data = await response.json();
        if (isMounted) {
          setParcels(Array.isArray(data.parcels) ? data.parcels : []);
        }
      } catch {
        if (isMounted) {
          setError('Unable to load your parcels. Please try again.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchMyParcels();
    return () => {
      isMounted = false;
    };
  }, [token, logout, navigate]);

  /**
   * handleCancelParcel
   *
   * Resolves the parcel's MongoDB _id from its trackingId, calls PATCH
   * /api/v1/parcels/:id/cancel, and updates only that parcel in local state
   * using the server response without triggering a full list re-fetch.
   *
   * @param   {string} trackingId - Tracking identifier passed from ParcelCard.
   * @returns {Promise<void>}
   */
  async function handleCancelParcel(trackingId) {
    setActionError('');
    const targetParcel = parcels.find((item) => item.trackingId === trackingId);
    if (!targetParcel) {
      return;
    }

    try {
      const response = await fetch(`${API_V1_URL}/parcels/${targetParcel._id}/cancel`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setActionError(data.message || 'Could not cancel the parcel.');
        return;
      }

      setParcels((previousParcels) =>
        previousParcels.map((item) =>
          item._id === data.parcel._id ? data.parcel : item
        )
      );
    } catch {
      setActionError('Network error while cancelling parcel. Please try again.');
    }
  }

  const filteredParcels =
    statusFilter === 'All'
      ? parcels
      : parcels.filter((parcel) => parcel.status === statusFilter);

  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              My Parcels
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track live delivery status across all your booked shipments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
              <Filter className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <label htmlFor="parcel-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="parcel-status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="bg-transparent text-sm font-medium text-slate-700 focus:outline-none"
              >
                {FILTER_OPTIONS.map((optionValue) => (
                  <option key={optionValue} value={optionValue}>
                    {optionValue}
                  </option>
                ))}
              </select>
            </div>

            <Link
              to="/book"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Book Parcel
            </Link>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        {loading && (
          <div
            role="status"
            className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-slate-600"
          >
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium">Loading your parcels...</p>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-800"
          >
            <p className="text-sm font-semibold">{error}</p>
          </div>
        )}

        {!loading && !error && filteredParcels.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <PackageOpen className="h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900">No parcels found</h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {statusFilter === 'All'
                ? 'You have not booked any shipments yet. Create your first parcel booking to see it here.'
                : `No parcels match the '${statusFilter}' filter.`}
            </p>
          </div>
        )}

        {!loading && !error && filteredParcels.length > 0 && (
          <section
            aria-label="Parcel List"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {filteredParcels.map((parcel) => (
              <ParcelCard
                key={parcel._id}
                trackingId={parcel.trackingId}
                destinationCity={parcel.destinationCity}
                weightKg={parcel.weightKg}
                serviceType={parcel.serviceType}
                status={parcel.status}
                charge={parcel.charge}
                onCancel={handleCancelParcel}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
