import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  LifeBuoy,
  LogOut,
  Package,
  PackageSearch,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * NavBar
 *
 * Sticky regional dispatch navigation bar aligned with the zine/industrial
 * manifest palette (#E9E1D4 paper surface, #2E2E2E ink borders, z-[100] layer).
 * Renders the SwiftParcel wordmark strictly as styled text without an initials
 * badge and uses React Router Link for zero-reload route transitions.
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
   * Clears authentication state and redirects the user to '/'.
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
   * Computes active vs default navigation link classes with a bottom accent bar.
   *
   * @param   {string} targetPath - Route path matched against location.pathname.
   * @returns {string}            - Tailwind utility class list.
   */
  function getNavLinkClasses(targetPath) {
    const isActive =
      targetPath === '/track'
        ? location.pathname.startsWith('/track')
        : location.pathname === targetPath;
    return isActive
      ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-ink bg-burnt-orange px-3 py-2 text-sm font-bold text-ink transition-all duration-200'
      : 'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-transparent px-3 py-2 text-sm font-medium text-ink transition-all duration-200 hover:border-ink/40 hover:bg-paper-dark';
  }

  return (
    <header className="sticky top-0 z-[100] border-b-2 border-ink bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-3.5">
        <div className="flex flex-wrap items-center gap-6">
          <Link
            to={
              role === 'admin'
                ? '/admin'
                : role === 'agent'
                  ? '/agent'
                  : '/my-parcels'
            }
            className="group inline-flex cursor-pointer flex-col"
          >
            <span className="text-xl font-bold tracking-tight text-ink">
              Swift<span className="text-orange-deep">Parcel</span>
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 120 6"
              className="mt-0.5 h-1.5 w-28 overflow-visible"
            >
              <line
                x1="0"
                y1="3"
                x2="120"
                y2="3"
                stroke="#d97757"
                strokeWidth="2"
                strokeDasharray="6 4"
                className="transition-all duration-300 group-hover:stroke-denim-blue"
              />
            </svg>
          </Link>

          <nav aria-label="Primary Navigation" className="flex flex-wrap items-center gap-1.5">
            {role === 'customer' && (
              <>
                <Link to="/book" className={getNavLinkClasses('/book')}>
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Book Parcel</span>
                </Link>
                <Link to="/my-parcels" className={getNavLinkClasses('/my-parcels')}>
                  <Package className="h-4 w-4" aria-hidden="true" />
                  <span>My Parcels</span>
                </Link>
              </>
            )}

            {role === 'agent' && (
              <Link to="/agent" className={getNavLinkClasses('/agent')}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Agent Panel</span>
              </Link>
            )}

            {role === 'admin' && (
              <Link to="/admin" className={getNavLinkClasses('/admin')}>
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                <span>Admin Tower</span>
              </Link>
            )}

            <Link to="/track" className={getNavLinkClasses('/track')}>
              <PackageSearch className="h-4 w-4" aria-hidden="true" />
              <span>Track Parcel</span>
            </Link>

            <Link to="/support" className={getNavLinkClasses('/support')}>
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              <span>Help &amp; Support</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {customer && (
            <div className="hidden border-r border-ink/25 pr-3 text-right sm:block">
              <p className="text-xs font-bold text-ink">{customer.name}</p>
              <p className="text-[11px] font-bold uppercase tracking-widest text-burnt-orange">
                {role}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-[1.5px] border-ink bg-paper-light px-3.5 py-2 text-sm font-semibold text-ink transition-all duration-200 hover:bg-muted-red hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2 active:-translate-y-px"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
