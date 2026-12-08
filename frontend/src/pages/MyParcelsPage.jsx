import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Download,
  Filter,
  Loader2,
  PackageOpen,
  PlusCircle,
  Printer,
  Route,
  Search,
  ShieldAlert,
} from 'lucide-react';
import NavBar from '../components/NavBar';
import ParcelCard from '../components/ParcelCard';
import WaybillModal from '../components/WaybillModal';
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
 * escapeCsvCell
 *
 * Safely quotes and escapes a cell value for RFC 4180 CSV export.
 *
 * @param   {string|number} value - Raw cell value.
 * @returns {string}              - Escaped CSV field string.
 */
function escapeCsvCell(value) {
  const stringValue = String(value === undefined || value === null ? '' : value);
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

/**
 * MyParcelsPage
 *
 * Protected customer shipment dashboard at '/my-parcels'. Fetches the
 * logged-in customer's parcels from GET /api/v1/parcels/my inside useEffect,
 * maintains parcels/loading/error states, handles 401 by logging out and
 * redirecting to '/', supports client-side status filtering, search, sorting,
 * CSV export, timeline links, and printable waybills without extra API calls.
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
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [actionError, setActionError] = useState('');
  const [waybillParcel, setWaybillParcel] = useState(null);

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

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredParcels = parcels
    .filter((parcel) => (statusFilter === 'All' ? true : parcel.status === statusFilter))
    .filter((parcel) => {
      if (!normalizedSearch) {
        return true;
      }
      return (
        String(parcel.trackingId).toLowerCase().includes(normalizedSearch) ||
        String(parcel.destinationCity).toLowerCase().includes(normalizedSearch)
      );
    })
    .slice()
    .sort((first, second) => {
      if (sortBy === 'charge-desc') {
        return Number(second.charge) - Number(first.charge);
      }
      if (sortBy === 'weight-desc') {
        return Number(second.weightKg) - Number(first.weightKg);
      }
      return 0;
    });

  /**
   * handleExportCsv
   *
   * Generates a client-side CSV export of the currently filtered parcels list
   * without issuing additional backend API requests.
   *
   * @returns {void}
   */
  function handleExportCsv() {
    const headers = ['Tracking ID', 'Destination City', 'Weight (kg)', 'Service Type', 'Status', 'Charge (INR)'];
    const rows = filteredParcels.map((parcel) =>
      [
        parcel.trackingId,
        parcel.destinationCity,
        parcel.weightKg,
        parcel.serviceType,
        parcel.status,
        parcel.charge,
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'swiftparcel-shipments.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  }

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

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search parcels by tracking ID or destination city"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search ID or city..."
                className="w-44 rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 shadow-xs focus:border-indigo-500 focus:outline-none sm:w-52"
              />
            </div>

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

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
              <ArrowUpDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <select
                aria-label="Sort parcels"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="bg-transparent text-sm font-medium text-slate-700 focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="charge-desc">Charge: High-Low</option>
                <option value="weight-desc">Weight: High-Low</option>
              </select>
            </div>

            {filteredParcels.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}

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
              {statusFilter === 'All' && !normalizedSearch
                ? 'You have not booked any shipments yet. Create your first parcel booking to see it here.'
                : 'No parcels match your active filter or search query.'}
            </p>
          </div>
        )}

        {!loading && !error && filteredParcels.length > 0 && (
          <section
            aria-label="Parcel List"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {filteredParcels.map((parcel) => (
              <div key={parcel._id} className="flex flex-col gap-2">
                <ParcelCard
                  trackingId={parcel.trackingId}
                  destinationCity={parcel.destinationCity}
                  weightKg={parcel.weightKg}
                  serviceType={parcel.serviceType}
                  status={parcel.status}
                  charge={parcel.charge}
                  onCancel={handleCancelParcel}
                />
                <div className="flex items-center justify-between gap-2 px-1">
                  <Link
                    to={`/track/${encodeURIComponent(parcel.trackingId)}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                  >
                    <Route className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View Timeline</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setWaybillParcel(parcel)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Print Waybill</span>
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
      </main>

      <WaybillModal parcel={waybillParcel} onClose={() => setWaybillParcel(null)} />
    </div>
  );
}
