import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, RefreshCw, ShieldAlert, Truck } from 'lucide-react';
import NavBar from '../components/NavBar';
import { PanelSkeletonBlock } from '../components/SkeletonLoader';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

const NEXT_STATUS_MAP = {
  booked: 'in-transit',
  'in-transit': 'out-for-delivery',
  'out-for-delivery': 'delivered',
};

/**
 * AgentPanel
 *
 * Lazy-loaded operations console at '/agent' restricted exclusively to users
 * with role 'agent' (non-agent roles redirect to '/my-parcels'). Validates both
 * parcelsResponse.ok and hubsResponse.ok so server errors (e.g. 500) render an
 * explicit error banner rather than misleading empty states, renders shimmer
 * skeletons while loading, and supports optional dispatch remarks plus ePOD.
 *
 * @returns {JSX.Element}
 */
export default function AgentPanel() {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [hubs, setHubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [epodInputs, setEpodInputs] = useState({});

  useEffect(() => {
    if (role !== 'agent' || !token) {
      return;
    }

    let isMounted = true;

    async function loadOperationsData() {
      setLoading(true);
      setLoadError('');
      try {
        const [parcelsResponse, hubsResponse] = await Promise.all([
          fetch(`${API_V1_URL}/parcels`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_V1_URL}/hubs`),
        ]);

        if (parcelsResponse.status === 401 || hubsResponse.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }

        const parcelsData = await parcelsResponse.json().catch(() => ({}));
        const hubsData = await hubsResponse.json().catch(() => ({}));

        if (!parcelsResponse.ok || !hubsResponse.ok) {
          const failureReason =
            parcelsData.message ||
            hubsData.message ||
            'Unable to load dispatch queue or hubs. Please try again.';
          if (isMounted) {
            setLoadError(failureReason);
          }
          return;
        }

        if (isMounted) {
          setParcels(Array.isArray(parcelsData.parcels) ? parcelsData.parcels : []);
          setHubs(Array.isArray(hubsData.hubs) ? hubsData.hubs : []);
        }
      } catch {
        if (isMounted) {
          setLoadError('Unable to fetch dispatch queue. Check API availability.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadOperationsData();
    return () => {
      isMounted = false;
    };
  }, [role, token, logout, navigate]);

  if (role !== 'agent') {
    return <Navigate to="/my-parcels" replace />;
  }

  /**
   * handleEpodFieldChange
   *
   * Updates optional dispatch remarks or ePOD receiver fields keyed by parcelId.
   *
   * @param   {string} parcelId - MongoDB ObjectId of the parcel.
   * @param   {string} field    - Field name ('receiverName' | 'deliveryNotes' | 'remarks').
   * @param   {string} value    - Input value.
   * @returns {void}
   */
  function handleEpodFieldChange(parcelId, field, value) {
    setEpodInputs((prev) => ({
      ...prev,
      [parcelId]: {
        ...(prev[parcelId] || {}),
        [field]: value,
      },
    }));
  }

  /**
   * handleAdvanceParcelStatus
   *
   * Advances a parcel one step forward in the canonical delivery lifecycle via
   * PATCH /api/v1/parcels/:id/status, optionally including remarks or ePOD
   * proof fields, and updates local state from the response.
   *
   * @param   {string} parcelId   - MongoDB ObjectId of the parcel.
   * @param   {string} nextStatus - Next valid status in the forward flow.
   * @returns {Promise<void>}
   */
  async function handleAdvanceParcelStatus(parcelId, nextStatus) {
    setStatusMessage('');
    const parcelMeta = epodInputs[parcelId] || {};
    const requestBody = { status: nextStatus };

    if (parcelMeta.remarks && parcelMeta.remarks.trim()) {
      requestBody.remarks = parcelMeta.remarks.trim();
    }
    if (nextStatus === 'delivered') {
      if (parcelMeta.receiverName && parcelMeta.receiverName.trim()) {
        requestBody.receiverName = parcelMeta.receiverName.trim();
      }
      if (parcelMeta.deliveryNotes && parcelMeta.deliveryNotes.trim()) {
        requestBody.deliveryNotes = parcelMeta.deliveryNotes.trim();
      }
    }

    try {
      const response = await fetch(`${API_V1_URL}/parcels/${parcelId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });

      if (response.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setStatusMessage(data.message || 'Status transition failed.');
        return;
      }

      setParcels((prev) =>
        prev.map((item) =>
          item._id === data.parcel._id
            ? {
                ...item,
                status: data.parcel.status,
                deliveryProof: data.deliveryProof || item.deliveryProof || null,
              }
            : item
        )
      );
      setStatusMessage(`Updated ${data.parcel.trackingId} to '${data.parcel.status}'.`);
    } catch {
      setStatusMessage('Network error while updating parcel status.');
    }
  }

  /**
   * handleToggleHub
   *
   * Calls PATCH /api/v1/hubs/:id to flip a hub's operational flag and invalidate
   * the backend node-cache entry.
   *
   * @param   {string} hubId - MongoDB ObjectId of the hub.
   * @returns {Promise<void>}
   */
  async function handleToggleHub(hubId) {
    setStatusMessage('');
    try {
      const response = await fetch(`${API_V1_URL}/hubs/${hubId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });

      if (response.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        setStatusMessage(data.message || 'Hub toggle failed.');
        return;
      }

      setHubs((prev) =>
        prev.map((hub) => (hub._id === data.hub._id ? data.hub : hub))
      );
      setStatusMessage(`Hub '${data.hub.name}' operational status set to ${data.hub.isOperational}.`);
    } catch {
      setStatusMessage('Network error while toggling hub status.');
    }
  }

  return (
    <div className="min-h-[100dvh]">
      <NavBar />

      <main className="mx-auto max-w-[1280px] space-y-8 px-6 py-8">
        <div className="animate-entry border-b-2 border-ink pb-5">
          <p className="text-xs font-bold uppercase tracking-widest text-burnt-orange">
            Field Runner &amp; Hub Console
          </p>
          <h1 className="mt-1 text-4xl font-bold text-ink">
            Agent Panel — Parcel Status Updates &amp; Hub Control
          </h1>
          <p className="mt-1.5 max-w-[72ch] text-sm text-concrete">
            Advance active shipments sequentially along the delivery pipeline, attach optional
            dispatch or ePOD notes, and toggle hub operational readiness.
          </p>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="zine-stamp flex items-center gap-2 bg-dirty-yellow/25 px-4 py-3 text-sm font-bold text-ink"
          >
            <ShieldAlert className="h-4 w-4 text-burnt-orange" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {loading && <PanelSkeletonBlock rows={5} />}

        {!loading && loadError && (
          <div
            role="alert"
            className="zine-card flex items-center gap-2.5 border-muted-red bg-muted-red/10 p-6 text-sm font-bold text-muted-red"
          >
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        )}

        {!loading && !loadError && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <section className="zine-card p-6 lg:col-span-8">
              <div className="mb-4 flex items-center gap-2 border-b border-ink/25 pb-3">
                <Truck className="h-5 w-5 text-burnt-orange" aria-hidden="true" />
                <h2 className="text-lg font-bold text-ink">Status Updates Queue</h2>
              </div>

              {parcels.length === 0 ? (
                <p className="zine-stamp bg-paper p-5 text-sm text-concrete">
                  No active parcels queued for dispatch updates yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {parcels.map((parcel, idx) => {
                    const nextStatus = NEXT_STATUS_MAP[parcel.status];
                    const inputs = epodInputs[parcel._id] || {};
                    return (
                      <div
                        key={parcel._id}
                        style={{ animationDelay: `${Math.min(idx, 5) * 80}ms` }}
                        className="animate-entry space-y-3 rounded-lg border border-ink bg-paper p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-ink">{parcel.trackingId}</p>
                            <p className="text-xs text-concrete">
                              To <span className="font-bold text-ink">{parcel.destinationCity}</span>{' '}
                              | {parcel.weightKg} kg | Current:{' '}
                              <span className="font-bold uppercase text-denim-blue">
                                {parcel.status}
                              </span>
                            </p>
                          </div>

                          {nextStatus ? (
                            <button
                              type="button"
                              onClick={() => handleAdvanceParcelStatus(parcel._id, nextStatus)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-paper transition-all duration-200 hover:bg-burnt-orange active:-translate-y-px"
                            >
                              <span>Move to {nextStatus}</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : (
                            <span className="rounded border border-ink/40 bg-paper-dark px-3 py-1 text-xs font-bold uppercase text-concrete">
                              Terminal state
                            </span>
                          )}
                        </div>

                        {nextStatus && nextStatus !== 'delivered' && (
                          <input
                            type="text"
                            value={inputs.remarks || ''}
                            onChange={(event) =>
                              handleEpodFieldChange(parcel._id, 'remarks', event.target.value)
                            }
                            placeholder="Optional scan remark (e.g., Departed sorting bay 2)"
                            className="w-full rounded-lg border border-ink/50 bg-paper-light px-3 py-2 text-xs text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue"
                          />
                        )}

                        {nextStatus === 'delivered' && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={inputs.receiverName || ''}
                              onChange={(event) =>
                                handleEpodFieldChange(parcel._id, 'receiverName', event.target.value)
                              }
                              placeholder="Optional ePOD: Receiver name"
                              className="w-full rounded-lg border border-ink/50 bg-paper-light px-3 py-2 text-xs text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue"
                            />
                            <input
                              type="text"
                              value={inputs.deliveryNotes || ''}
                              onChange={(event) =>
                                handleEpodFieldChange(parcel._id, 'deliveryNotes', event.target.value)
                              }
                              placeholder="Optional ePOD: Handover note"
                              className="w-full rounded-lg border border-ink/50 bg-paper-light px-3 py-2 text-xs text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue"
                            />
                          </div>
                        )}

                        {parcel.status === 'delivered' && parcel.deliveryProof && (
                          <p className="flex items-center gap-1.5 text-xs font-bold text-olive-drab">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              ePOD verified
                              {parcel.deliveryProof.receiverName
                                ? ` by ${parcel.deliveryProof.receiverName}`
                                : ''}
                              {parcel.deliveryProof.deliveryNotes
                                ? ` (${parcel.deliveryProof.deliveryNotes})`
                                : ''}
                            </span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="zine-card p-6 lg:col-span-4">
              <div className="mb-4 flex items-center gap-2 border-b border-ink/25 pb-3">
                <Building2 className="h-5 w-5 text-burnt-orange" aria-hidden="true" />
                <h2 className="text-lg font-bold text-ink">Regional Hubs</h2>
              </div>
              <div className="space-y-3">
                {hubs.map((hub) => (
                  <div
                    key={hub._id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-ink bg-paper p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-ink">{hub.name}</p>
                      <p className="text-xs text-concrete">
                        {hub.city} - {hub.pincode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleHub(hub._id)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        hub.isOperational
                          ? 'border-olive-drab bg-olive-drab/20 text-ink hover:bg-olive-drab/35'
                          : 'border-muted-red bg-muted-red/15 text-muted-red hover:bg-muted-red/25'
                      }`}
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>{hub.isOperational ? 'Operational' : 'Offline'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
