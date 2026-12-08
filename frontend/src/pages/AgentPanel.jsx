import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Loader2, RefreshCw, ShieldAlert, Truck } from 'lucide-react';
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
 * with role 'agent' (non-agent roles redirect to '/my-parcels'). Displays the
 * dispatch heading, live parcel status-update controls, and hub operational
 * status toggles that trigger server-side node-cache invalidation.
 *
 * @returns {JSX.Element}
 */
export default function AgentPanel() {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [hubs, setHubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (role !== 'agent' || !token) {
      return;
    }

    let isMounted = true;

    async function loadOperationsData() {
      setLoading(true);
      try {
        const [parcelsResponse, hubsResponse] = await Promise.all([
          fetch(`${API_V1_URL}/parcels`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_V1_URL}/hubs`),
        ]);

        if (parcelsResponse.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }

        const parcelsData = await parcelsResponse.json();
        const hubsData = await hubsResponse.json();

        if (isMounted) {
          setParcels(Array.isArray(parcelsData.parcels) ? parcelsData.parcels : []);
          setHubs(Array.isArray(hubsData.hubs) ? hubsData.hubs : []);
        }
      } catch {
        if (isMounted) {
          setStatusMessage('Unable to fetch dispatch queue. Check API availability.');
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
   * handleAdvanceParcelStatus
   *
   * Advances a parcel one step forward in the canonical delivery lifecycle via
   * PATCH /api/v1/parcels/:id/status and updates local state from the response.
   *
   * @param   {string} parcelId   - MongoDB ObjectId of the parcel.
   * @param   {string} nextStatus - Next valid status in the forward flow.
   * @returns {Promise<void>}
   */
  async function handleAdvanceParcelStatus(parcelId, nextStatus) {
    setStatusMessage('');
    try {
      const response = await fetch(`${API_V1_URL}/parcels/${parcelId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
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
        prev.map((item) => (item._id === data.parcel._id ? { ...item, status: data.parcel.status } : item))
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
            Advance active shipments sequentially along the delivery pipeline and toggle hub
            operational readiness.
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

        {loading ? (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
            <span>Loading dispatch queue and hubs...</span>
          </div>
        ) : (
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
                    return (
                      <div
                        key={parcel._id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                      >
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
