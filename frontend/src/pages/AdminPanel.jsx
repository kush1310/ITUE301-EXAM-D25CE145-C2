import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  IndianRupee,
  Loader2,
  Package,
  PlusCircle,
  ShieldAlert,
  Users,
} from 'lucide-react';
import NavBar from '../components/NavBar';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

/**
 * AdminPanel
 *
 * Lazy-loaded Control Tower page at '/admin' restricted strictly to role
 * 'admin'. Displays aggregate shipment KPIs, status distribution, a hub
 * creation form that invalidates backend node-cache, and RBAC user role
 * administration.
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
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Admin Control Tower
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Monitor courier network metrics, onboard regional hubs, and manage user RBAC roles.
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-900"
          >
            {feedback}
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
            <span>Loading network analytics...</span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-800"
          >
            <ShieldAlert className="h-5 w-5 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && stats && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Total Shipments</span>
                  <Package className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
                  {stats.totalParcels}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Active Revenue</span>
                  <IndianRupee className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-700">
                  ₹{stats.totalRevenue}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Operational Hubs</span>
                  <Building2 className="h-4 w-4 text-sky-600" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
                  {stats.hubs.operational} / {stats.hubs.total}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500">
                  <span>Registered Accounts</span>
                  <Users className="h-4 w-4 text-purple-600" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
                  {stats.users.customer + stats.users.agent + stats.users.admin}
                </p>
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-3">
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <PlusCircle className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                  <span>Onboard New Hub</span>
                </h2>
                <form onSubmit={handleCreateHub} className="space-y-3">
                  <input
                    type="text"
                    required
                    value={hubName}
                    onChange={(event) => setHubName(event.target.value)}
                    placeholder="Hub Name (e.g., Rajkot Sorting Hub)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={hubCity}
                    onChange={(event) => setHubCity(event.target.value)}
                    placeholder="City (e.g., Rajkot)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    pattern="[0-9]{6}"
                    value={hubPincode}
                    onChange={(event) => setHubPincode(event.target.value)}
                    placeholder="6-Digit Pincode (e.g., 360001)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={creatingHub}
                    className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {creatingHub ? 'Creating...' : 'Add Hub'}
                  </button>
                </form>

                <div className="border-t border-slate-100 pt-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Status Distribution
                  </h3>
                  <div className="mt-2 space-y-1.5 text-xs">
                    {Object.entries(stats.statusBreakdown).map(([label, count]) => (
                      <div key={label} className="flex justify-between">
                        <span className="capitalize text-slate-600">{label}</span>
                        <span className="font-mono font-bold text-slate-900">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
                <h2 className="mb-4 text-lg font-bold text-slate-900">User Role Management</h2>
                <div className="space-y-2.5">
                  {users.map((user) => (
                    <div
                      key={user._id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{user.name}</p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </div>
                      <select
                        aria-label={`Role for ${user.email}`}
                        value={user.role}
                        onChange={(event) => handleRoleChange(user._id, event.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold capitalize text-slate-800 focus:border-indigo-500 focus:outline-none"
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
