import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, LifeBuoy, LogOut, Package, PackageSearch, PlusCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * NavBar
 *
 * Persistent top navigation header rendered on authenticated application pages.
 * Uses React Router Link components for client-side transitions without full
 * page reloads, renders the SwiftParcel brand strictly as styled text without
 * an initials badge, and provides role-aware links plus a logout action.
 *
 * @returns {JSX.Element}
 */
export default function NavBar() {
  const { customer, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  /**
   * handleLogout
   *
   * Clears authentication state and redirects the user back to the login route.
   *
   * @returns {void}
   */
  function handleLogout() {
    logout();
    navigate('/');
  }

  /**
   * getNavLinkClasses
   *
   * Computes active vs default Tailwind utility classes for navigation links.
   *
   * @param   {string} targetPath - Route path matched against location.pathname.
   * @returns {string}            - Tailwind CSS class list.
   */
  function getNavLinkClasses(targetPath) {
    const isActive = location.pathname === targetPath;
    return isActive
      ? 'inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 transition-colors'
      : 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900';
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to={
              role === 'admin'
                ? '/admin'
                : role === 'agent'
                  ? '/agent'
                  : '/my-parcels'
            }
            className="text-xl font-extrabold tracking-tight text-slate-900 transition-colors hover:text-indigo-700"
          >
            Swift<span className="text-indigo-600">Parcel</span>
          </Link>

          <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1">
            {role === 'customer' && (
              <>
                <Link to="/book" className={getNavLinkClasses('/book')}>
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Book Parcel
                </Link>
                <Link to="/my-parcels" className={getNavLinkClasses('/my-parcels')}>
                  <Package className="h-4 w-4" aria-hidden="true" />
                  My Parcels
                </Link>
              </>
            )}

            {role === 'agent' && (
              <Link to="/agent" className={getNavLinkClasses('/agent')}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Agent Panel
              </Link>
            )}

            {role === 'admin' && (
              <Link to="/admin" className={getNavLinkClasses('/admin')}>
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                Admin Tower
              </Link>
            )}

            <Link to="/track" className={getNavLinkClasses('/track')}>
              <PackageSearch className="h-4 w-4" aria-hidden="true" />
              Track Parcel
            </Link>

            <Link to="/support" className={getNavLinkClasses('/support')}>
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              Help &amp; Support
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {customer && (
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-800">{customer.name}</p>
              <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-600">
                {role}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-all duration-200 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
