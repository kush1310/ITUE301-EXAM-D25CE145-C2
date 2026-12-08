import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  CheckCircle2,
  Download,
  Filter,
  PackageOpen,
  PlusCircle,
  Printer,
  Route,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import NavBar from '../components/NavBar';
import ParcelCard from '../components/ParcelCard';
import { ParcelSkeletonGrid } from '../components/SkeletonLoader';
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
 * renders dimension-matched shimmer skeletons while loading, surfaces the exact
 * failure banner on error, handles 401 by logging out and redirecting to '/',
 * and displays parcels in an asymmetric staggered 12-column manifest grid.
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
  const [proofModalData, setProofModalData] = useState(null);
  const [proofLoading, setProofLoading] = useState(false);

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

  const activeCount = parcels.filter((item) =>
    ['booked', 'in-transit', 'out-for-delivery'].includes(item.status)
  ).length;
  const deliveredCount = parcels.filter((item) => item.status === 'delivered').length;

  /**
   * handleViewProtectedProof
   *
   * Fetches protected ePOD recipient details and full agent scan remarks from
   * GET /api/v1/parcels/:id/proof using the owner's Bearer JWT.
   *
   * @param   {string} parcelId - MongoDB ObjectId of the delivered parcel.
   * @returns {Promise<void>}
   */
  async function handleViewProtectedProof(parcelId) {
    setActionError('');
    setProofLoading(true);
    try {
      const response = await fetch(`${API_V1_URL}/parcels/${parcelId}/proof`, {
        headers: {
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
        setActionError(data.message || 'Unable to load delivery proof.');
        return;
      }

      setProofModalData(data);
    } catch {
      setActionError('Network error while loading delivery proof.');
    } finally {
      setProofLoading(false);
    }
  }

  /**
   * handleExportCsv
   *
   * Generates a client-side CSV export of the currently filtered parcels list
   * without issuing additional backend API requests.
   *
   * @returns {void}
   */
  function handleExportCsv() {
    const headers = [
      'Tracking ID',
      'Destination City',
      'Weight (kg)',
      'Service Type',
      'Status',
      'Charge (INR)',
    ];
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
    <div className="min-h-[100dvh]">
      <NavBar />

      <main className="mx-auto max-w-[1280px] px-6 py-8">
        <div className="animate-entry mb-8 grid grid-cols-1 items-end gap-6 border-b-2 border-ink pb-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-widest text-burnt-orange">
              Customer Dispatch Ledger
            </p>
            <h1 className="mt-1 text-4xl font-bold text-ink">My Parcels</h1>
            <p className="mt-1.5 text-sm text-concrete">
              Filter live shipments client-side, inspect scan timelines, or print shipping waybills.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="zine-card px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-concrete">
                Active In Pipeline
              </p>
              <p className="mt-1 text-2xl font-bold text-denim-blue">{activeCount}</p>
            </div>
            <div className="zine-card px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-concrete">
                Delivered Total
              </p>
              <p className="mt-1 text-2xl font-bold text-olive-drab">{deliveredCount}</p>
            </div>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search parcels by tracking ID or destination city"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search ID or city..."
                className="w-52 rounded-lg border border-ink bg-paper-light py-2 pl-9 pr-3 text-sm text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
              />
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-ink bg-paper-light px-3 py-2">
              <Filter className="h-4 w-4 text-ink/70" aria-hidden="true" />
              <label htmlFor="parcel-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="parcel-status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="cursor-pointer bg-transparent text-sm font-semibold text-ink focus:outline-none"
              >
                {FILTER_OPTIONS.map((optionValue) => (
                  <option key={optionValue} value={optionValue}>
                    {optionValue}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-ink bg-paper-light px-3 py-2">
              <ArrowUpDown className="h-4 w-4 text-ink/70" aria-hidden="true" />
              <select
                aria-label="Sort parcels"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="cursor-pointer bg-transparent text-sm font-semibold text-ink focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="charge-desc">Charge: High-Low</option>
                <option value="weight-desc">Weight: High-Low</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {filteredParcels.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-[1.5px] border-ink bg-paper-light px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-paper-dark active:-translate-y-px"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            )}

            <Link
              to="/book"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-burnt-orange active:-translate-y-px"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Book Parcel</span>
            </Link>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-muted-red bg-muted-red/10 p-3.5 text-sm font-medium text-muted-red"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        {loading && <ParcelSkeletonGrid count={4} />}

        {!loading && error && (
          <div
            role="alert"
            className="zine-card border-muted-red bg-muted-red/10 p-6 text-center text-muted-red"
          >
            <p className="text-sm font-bold">{error}</p>
          </div>
        )}

        {!loading && !error && filteredParcels.length === 0 && (
          <div className="zine-stamp flex flex-col items-center justify-center bg-paper-light py-16 text-center">
            <PackageOpen className="h-10 w-10 text-concrete" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-ink">No parcels found</h2>
            <p className="mt-1 max-w-sm text-sm text-concrete">
              {statusFilter === 'All' && !normalizedSearch
                ? 'You have not booked any shipments yet. Create your first parcel booking to see it here.'
                : 'No parcels match your active filter or search query.'}
            </p>
            <Link
              to="/book"
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-burnt-orange"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Book a Parcel</span>
            </Link>
          </div>
        )}

        {!loading && !error && filteredParcels.length > 0 && (
          <section
            aria-label="Parcel List"
            className="grid grid-cols-1 gap-6 md:grid-cols-12"
          >
            {filteredParcels.map((parcel, index) => {
              const spanClass =
                index % 4 === 0 || index % 4 === 3
                  ? 'md:col-span-7'
                  : 'md:col-span-5';
              return (
                <div
                  key={parcel._id}
                  style={{ animationDelay: `${Math.min(index, 6) * 80}ms` }}
                  className={`${spanClass} animate-entry flex flex-col gap-2`}
                >
                  <ParcelCard
                    trackingId={parcel.trackingId}
                    destinationCity={parcel.destinationCity}
                    weightKg={parcel.weightKg}
                    serviceType={parcel.serviceType}
                    status={parcel.status}
                    charge={parcel.charge}
                    onCancel={handleCancelParcel}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <Link
                      to={`/track/${encodeURIComponent(parcel.trackingId)}`}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-denim-blue underline hover:text-orange-deep"
                    >
                      <Route className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View Timeline</span>
                    </Link>
                    <div className="flex items-center gap-3">
                      {parcel.status === 'delivered' && (
                        <button
                          type="button"
                          disabled={proofLoading}
                          onClick={() => handleViewProtectedProof(parcel._id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-olive-drab underline hover:text-ink disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View ePOD</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setWaybillParcel(parcel)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-ink underline hover:text-orange-deep"
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Print Waybill</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </main>

      <WaybillModal parcel={waybillParcel} onClose={() => setWaybillParcel(null)} />

      {proofModalData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="epod-modal-title"
          className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/75 p-4 backdrop-blur-xs"
        >
          <div className="zine-card-elevated w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-ink/25 pb-3">
              <h2 id="epod-modal-title" className="text-lg font-bold text-ink">
                Protected Delivery Proof (ePOD)
              </h2>
              <button
                type="button"
                aria-label="Close delivery proof dialog"
                onClick={() => setProofModalData(null)}
                className="cursor-pointer rounded-lg p-1 text-ink/70 hover:bg-paper-dark hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-ink">
              <p>
                <span className="font-bold uppercase text-concrete">Tracking ID:</span>{' '}
                <span className="font-bold">{proofModalData.trackingId}</span>
              </p>

              {proofModalData.deliveryProof ? (
                <div className="zine-stamp bg-green-brand/20 p-3.5">
                  <p className="font-bold text-olive-drab">Recipient Verification Recorded</p>
                  <p className="mt-1">
                    Receiver:{' '}
                    <span className="font-bold">
                      {proofModalData.deliveryProof.receiverName || 'Not specified'}
                    </span>
                  </p>
                  {proofModalData.deliveryProof.deliveryNotes && (
                    <p className="mt-0.5">
                      Notes: {proofModalData.deliveryProof.deliveryNotes}
                    </p>
                  )}
                  <p className="mt-1 text-concrete">
                    Verified:{' '}
                    {new Date(proofModalData.deliveryProof.verifiedAt).toLocaleString()}
                  </p>
                </div>
              ) : (
                <p className="rounded border border-ink/25 bg-paper p-3 text-concrete">
                  No optional recipient ePOD notes were attached for this delivery.
                </p>
              )}

              {Array.isArray(proofModalData.timeline) && proofModalData.timeline.length > 0 && (
                <div className="torn-divider pt-3">
                  <p className="font-bold uppercase text-concrete">Internal Scan Remarks</p>
                  <ul className="mt-2 space-y-1.5">
                    {proofModalData.timeline.map((item, idx) => (
                      <li key={`${item.status}-${idx}`} className="rounded bg-paper p-2">
                        <span className="font-bold uppercase">{item.status}</span>:{' '}
                        <span>{item.remarks || item.location}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
