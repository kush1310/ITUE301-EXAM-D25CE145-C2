import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, Loader2, RefreshCw, ShieldAlert, Truck } from 'lucide-react';
import NavBar from '../components/NavBar';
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
 * explicit error banner rather than misleading empty states, and supports
 * optional dispatch remarks plus ePOD receiver verification on final delivery.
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
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Agent Panel — Parcel Status Updates &amp; Hub Control
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Advance active shipments sequentially along the delivery pipeline, attach optional
            dispatch or ePOD notes, and toggle hub operational readiness.
          </p>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-900"
          >
            <ShieldAlert className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
            <span>Loading dispatch queue and hubs...</span>
          </div>
        )}

        {!loading && loadError && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-800"
          >
            <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        )}

        {!loading && !loadError && (
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
              <div className="mb-4 flex items-center gap-2">
                <Truck className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                <h2 className="text-lg font-bold text-slate-900">Status Updates Queue</h2>
              </div>

              {parcels.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                  No active parcels queued for dispatch updates yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {parcels.map((parcel) => {
                    const nextStatus = NEXT_STATUS_MAP[parcel.status];
                    const inputs = epodInputs[parcel._id] || {};
                    return (
                      <div
                        key={parcel._id}
                        className="space-y-3 rounded-xl border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-mono text-sm font-bold text-slate-900">
                              {parcel.trackingId}
                            </p>
                            <p className="text-xs text-slate-600">
                              To {parcel.destinationCity} | {parcel.weightKg} kg | Current:{' '}
                              <span className="font-semibold capitalize text-slate-900">
                                {parcel.status}
                              </span>
                            </p>
                          </div>

                          {nextStatus ? (
                            <button
                              type="button"
                              onClick={() => handleAdvanceParcelStatus(parcel._id, nextStatus)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
                            >
                              <span>Move to {nextStatus}</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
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
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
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
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
                            />
                            <input
                              type="text"
                              value={inputs.deliveryNotes || ''}
                              onChange={(event) =>
                                handleEpodFieldChange(parcel._id, 'deliveryNotes', event.target.value)
                              }
                              placeholder="Optional ePOD: Handover note"
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
                            />
                          </div>
                        )}

                        {parcel.status === 'delivered' && parcel.deliveryProof && (
                          <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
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

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                <h2 className="text-lg font-bold text-slate-900">Regional Hubs</h2>
              </div>
              <div className="space-y-3">
                {hubs.map((hub) => (
                  <div
                    key={hub._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{hub.name}</p>
                      <p className="text-xs text-slate-500">
                        {hub.city} - {hub.pincode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleHub(hub._id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        hub.isOperational
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      {hub.isOperational ? 'Operational' : 'Offline'}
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
