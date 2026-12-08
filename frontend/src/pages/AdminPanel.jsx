import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  IndianRupee,
  Package,
  PlusCircle,
  ShieldAlert,
  Users,
} from 'lucide-react';
import NavBar from '../components/NavBar';
import { PanelSkeletonBlock } from '../components/SkeletonLoader';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

/**
 * AdminPanel
 *
 * Lazy-loaded Control Tower page at '/admin' restricted strictly to role
 * 'admin'. Displays aggregate shipment KPIs in asymmetric bento spans (never
 * equal 3-column feature grids), status distribution, hub creation with cache
 * invalidation, and RBAC user role administration.
 *
 * @returns {JSX.Element}
 */
export default function AdminPanel() {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [hubName, setHubName] = useState('');
  const [hubCity, setHubCity] = useState('');
  const [hubPincode, setHubPincode] = useState('');
  const [creatingHub, setCreatingHub] = useState(false);

  useEffect(() => {
    if (role !== 'admin' || !token) {
      return;
    }

    let isMounted = true;

    async function loadAdminData() {
      setLoading(true);
      setError('');
      try {
        const [statsRes, usersRes] = await Promise.all([
          fetch(`${API_V1_URL}/admin/stats`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_V1_URL}/admin/users`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (statsRes.status === 401 || usersRes.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }

        const statsData = await statsRes.json().catch(() => ({}));
        const usersData = await usersRes.json().catch(() => ({}));

        if (!statsRes.ok || !usersRes.ok) {
          if (isMounted) {
            setError(statsData.message || usersData.message || 'Failed to load admin metrics.');
          }
          return;
        }

        if (isMounted) {
          setStats(statsData.stats);
          setUsers(Array.isArray(usersData.users) ? usersData.users : []);
        }
      } catch {
        if (isMounted) {
          setError('Unable to reach admin services.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadAdminData();
    return () => {
      isMounted = false;
    };
  }, [role, token, logout, navigate]);

  if (role !== 'admin') {
    return <Navigate to="/my-parcels" replace />;
  }

  /**
   * handleCreateHub
   *
   * Submits a new dispatch hub to POST /api/v1/admin/hubs and increments the
   * operational hub KPI counter on success.
   *
   * @param   {React.FormEvent<HTMLFormElement>} event - Form submission event.
   * @returns {Promise<void>}
   */
  async function handleCreateHub(event) {
    event.preventDefault();
    setFeedback('');
    setCreatingHub(true);
    try {
      const response = await fetch(`${API_V1_URL}/admin/hubs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: hubName.trim(),
          city: hubCity.trim(),
          pincode: hubPincode.trim(),
          isOperational: true,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setFeedback(data.message || 'Unable to create hub.');
        return;
      }

      setHubName('');
      setHubCity('');
      setHubPincode('');
      setStats((prev) =>
        prev
          ? {
              ...prev,
              hubs: {
                ...prev.hubs,
                total: prev.hubs.total + 1,
                operational: prev.hubs.operational + 1,
              },
            }
          : prev
      );
      setFeedback(`Created hub '${data.hub.name}' (${data.hub.pincode}) and invalidated hub cache.`);
    } catch {
      setFeedback('Network error while creating hub.');
    } finally {
      setCreatingHub(false);
    }
  }

  /**
   * handleRoleChange
   *
   * Updates a user's RBAC role via PATCH /api/v1/admin/users/:id/role.
   *
   * @param   {string} userId   - Target user ObjectId.
   * @param   {string} nextRole - Target role ('customer' | 'agent' | 'admin').
   * @returns {Promise<void>}
   */
  async function handleRoleChange(userId, nextRole) {
    setFeedback('');
    try {
      const response = await fetch(`${API_V1_URL}/admin/users/${userId}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });

      const data = await response.json();
      if (!response.ok) {
        setFeedback(data.message || 'Role update failed.');
        return;
      }

      setUsers((prev) => prev.map((user) => (user._id === data.user._id ? data.user : user)));
      setFeedback(`Updated ${data.user.email} role to '${data.user.role}'.`);
    } catch {
      setFeedback('Network error while updating user role.');
    }
  }

  return (
    <div className="min-h-[100dvh]">
      <NavBar />

      <main className="mx-auto max-w-[1280px] space-y-8 px-6 py-8">
        <div className="animate-entry border-b-2 border-ink pb-5">
          <p className="text-xs font-bold uppercase tracking-widest text-burnt-orange">
            Network Command Ledger
          </p>
          <h1 className="mt-1 text-4xl font-bold text-ink">Admin Control Tower</h1>
          <p className="mt-1.5 text-sm text-concrete">
            Monitor courier volume, onboard regional dispatch hubs, and assign RBAC user roles.
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className="zine-stamp bg-dirty-yellow/25 px-4 py-3 text-sm font-bold text-ink"
          >
            {feedback}
          </div>
        )}

        {loading && <PanelSkeletonBlock rows={5} />}

        {!loading && error && (
          <div
            role="alert"
            className="zine-card flex items-center gap-2 border-muted-red bg-muted-red/10 p-6 text-sm font-bold text-muted-red"
          >
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && stats && (
          <>
            <section className="animate-entry grid grid-cols-1 gap-5 md:grid-cols-12">
              <div className="zine-card-elevated bg-ink p-5 text-paper-light md:col-span-5">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-burnt-orange">
                  <span>Active Revenue</span>
                  <IndianRupee className="h-4 w-4" aria-hidden="true" />
                </div>
                <p className="mt-2 text-3xl font-bold text-paper-light">₹{stats.totalRevenue}</p>
              </div>

              <div className="zine-card p-5 md:col-span-3">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-concrete">
                  <span>Shipments</span>
                  <Package className="h-4 w-4 text-burnt-orange" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold text-ink">{stats.totalParcels}</p>
              </div>

              <div className="zine-card p-5 md:col-span-2">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-concrete">
                  <span>Hubs</span>
                  <Building2 className="h-4 w-4 text-olive-drab" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold text-ink">
                  {stats.hubs.operational}/{stats.hubs.total}
                </p>
              </div>

              <div className="zine-card p-5 md:col-span-2">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-concrete">
                  <span>Accounts</span>
                  <Users className="h-4 w-4 text-denim-blue" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold text-ink">
                  {stats.users.customer + stats.users.agent + stats.users.admin}
                </p>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <section className="zine-card space-y-5 p-6 lg:col-span-5">
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
                  <PlusCircle className="h-5 w-5 text-burnt-orange" aria-hidden="true" />
                  <span>Onboard New Hub</span>
                </h2>
                <form onSubmit={handleCreateHub} className="space-y-3">
                  <div>
                    <label
                      htmlFor="hub-name"
                      className="block text-xs font-bold uppercase tracking-wider text-ink"
                    >
                      Hub Name
                    </label>
                    <input
                      id="hub-name"
                      type="text"
                      required
                      value={hubName}
                      onChange={(event) => setHubName(event.target.value)}
                      placeholder="Rajkot Sorting Hub"
                      className="mt-1 w-full rounded-lg border border-ink bg-paper px-3.5 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="hub-city"
                      className="block text-xs font-bold uppercase tracking-wider text-ink"
                    >
                      City
                    </label>
                    <input
                      id="hub-city"
                      type="text"
                      required
                      value={hubCity}
                      onChange={(event) => setHubCity(event.target.value)}
                      placeholder="Rajkot"
                      className="mt-1 w-full rounded-lg border border-ink bg-paper px-3.5 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="hub-pincode"
                      className="block text-xs font-bold uppercase tracking-wider text-ink"
                    >
                      6-Digit Pincode
                    </label>
                    <input
                      id="hub-pincode"
                      type="text"
                      required
                      pattern="[0-9]{6}"
                      value={hubPincode}
                      onChange={(event) => setHubPincode(event.target.value)}
                      placeholder="360001"
                      className="mt-1 w-full rounded-lg border border-ink bg-paper px-3.5 py-2 text-sm font-bold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={creatingHub}
                    className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-burnt-orange disabled:opacity-60"
                  >
                    {creatingHub ? 'Creating...' : 'Add Hub'}
                  </button>
                </form>

                <div className="torn-divider pt-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-concrete">
                    <BarChart3 className="h-3.5 w-3.5 text-burnt-orange" aria-hidden="true" />
                    <span>Status Distribution</span>
                  </h3>
                  <div className="mt-2.5 space-y-1.5 text-xs">
                    {Object.entries(stats.statusBreakdown).map(([label, count]) => (
                      <div key={label} className="flex justify-between">
                        <span className="font-semibold capitalize text-ink">{label}</span>
                        <span className="font-bold text-burnt-orange">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="zine-card p-6 lg:col-span-7">
                <h2 className="mb-4 border-b border-ink/25 pb-3 text-lg font-bold text-ink">
                  User Role Management
                </h2>
                <div className="space-y-3">
                  {users.map((user) => (
                    <div
                      key={user._id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink bg-paper p-3.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-ink">{user.name}</p>
                        <p className="text-xs text-concrete">{user.email}</p>
                      </div>
                      <select
                        aria-label={`Role for ${user.email}`}
                        value={user.role}
                        onChange={(event) => handleRoleChange(user._id, event.target.value)}
                        className="cursor-pointer rounded-lg border border-ink bg-paper-light px-2.5 py-1.5 text-xs font-bold capitalize text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue"
                      >
                        <option value="customer">customer</option>
                        <option value="agent">agent</option>
                        <option value="admin">admin</option>
                      </select>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
