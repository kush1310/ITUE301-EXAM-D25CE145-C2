import { createContext, useContext, useState } from 'react';

const AUTH_STORAGE_KEY = 'swiftparcel_auth_session';
const AuthContext = createContext(null);

/**
 * readStoredAuthSession
 *
 * Safely parses any persisted authentication session from sessionStorage so
 * page reloads on protected routes preserve the user's token and role.
 *
 * @returns {{ customer: Object|null, token: string|null, role: string|null }}
 * @edge-cases - Returns null fields if storage is empty or contains malformed JSON.
 */
function readStoredAuthSession() {
  try {
    const rawSession = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!rawSession) {
      return { customer: null, token: null, role: null };
    }
    const parsedSession = JSON.parse(rawSession);
    if (!parsedSession || typeof parsedSession.token !== 'string') {
      return { customer: null, token: null, role: null };
    }
    return {
      customer: parsedSession.customer || null,
      token: parsedSession.token,
      role: parsedSession.role || (parsedSession.customer && parsedSession.customer.role) || null,
    };
  } catch {
    return { customer: null, token: null, role: null };
  }
}

/**
 * AuthProvider
 *
 * Global authentication context provider exposing { customer, token, role }
 * along with login() and logout() actions across the React component tree.
 *
 * @param   {Object}          props          - React props.
 * @param   {React.ReactNode} props.children - Nested application routes.
 * @returns {JSX.Element}
 */
export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(readStoredAuthSession);

  /**
   * login
   *
   * Stores authenticated customer metadata, JWT token, and role in React state
   * and sessionStorage after a successful login or registration API response.
   *
   * @param   {Object} payload          - Authentication response data.
   * @param   {Object} payload.customer - Sanitized customer profile object.
   * @param   {string} payload.token    - Signed JWT bearer string.
   * @param   {string} [payload.role]   - Explicit role override or customer.role.
   * @returns {void}
   */
  function login({ customer, token, role }) {
    const resolvedRole = role || (customer && customer.role) || null;
    const nextAuthState = {
      customer: customer || null,
      token: token || null,
      role: resolvedRole,
    };
    setAuthState(nextAuthState);
    try {
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuthState));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }

  /**
   * logout
   *
   * Clears authentication state and removes persisted session credentials on
   * explicit sign-out or HTTP 401 token expiration responses.
   *
   * @returns {void}
   */
  function logout() {
    setAuthState({ customer: null, token: null, role: null });
    try {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors when clearing session.
    }
  }

  const contextValue = {
    customer: authState.customer,
    token: authState.token,
    role: authState.role,
    login,
    logout,
  };

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

/**
 * useAuth
 *
 * Custom hook providing typed access to AuthContext. Throws a descriptive error
 * if called outside of AuthProvider.
 *
 * @returns {{ customer: Object|null, token: string|null, role: string|null, login: Function, logout: Function }}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}
