import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute
 *
 * Client-side route guard that enforces authentication and optional role-based
 * access control. Redirects unauthenticated visitors (missing JWT token) to '/'
 * and redirects authenticated users lacking the requiredRole to '/my-parcels'.
 *
 * @param   {Object}          props                - Component props.
 * @param   {React.ReactNode} props.children       - Protected page element to render when authorized.
 * @param   {string}          [props.requiredRole] - Optional required role (e.g., 'agent').
 * @returns {JSX.Element}
 */
export default function ProtectedRoute({ children, requiredRole }) {
  const { token, role } = useAuth();

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (requiredRole && role !== requiredRole) {
    return <Navigate to="/my-parcels" replace />;
  }

  return children;
}
