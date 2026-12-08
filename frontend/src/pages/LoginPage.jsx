import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, PackageCheck, Phone, ShieldAlert, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

/**
 * LoginPage
 *
 * Authentication entry page at route '/'. Provides Sign In and Sign Up modes
 * toggled via clickable text (never buttons for text links) plus a Forgot
 * Password support modal. Intentionally omits NavBar and Logout controls in
 * accordance with authentication layout standards.
 *
 * @returns {JSX.Element}
 */
export default function LoginPage() {
  const [authMode, setAuthMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryNotice, setRecoveryNotice] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();
  const isRegisterMode = authMode === 'register';

  /**
   * handleAuthSubmit
   *
   * Submits login or registration credentials to /api/v1/auth/login or
   * /api/v1/auth/register, stores the returned token and role in AuthContext,
   * and redirects agents to /agent or customers to /my-parcels.
   *
   * @param   {React.FormEvent<HTMLFormElement>} event - Form submission event.
   * @returns {Promise<void>}
   */
  async function handleAuthSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    const endpoint = isRegisterMode ? `${API_V1_URL}/auth/register` : `${API_V1_URL}/auth/login`;
    const requestPayload = isRegisterMode
      ? {
          name: fullName.trim(),
          email: emailAddress.trim(),
          phone: phoneNumber.trim(),
          password,
        }
      : {
          email: emailAddress.trim(),
          password,
        };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload),
      });

      const responseData = await response.json();
      if (!response.ok) {
        setErrorMessage(responseData.message || 'Authentication failed. Please check your input.');
        return;
      }

      login({
        customer: responseData.customer,
        token: responseData.token,
        role: responseData.customer.role,
      });

      if (responseData.customer.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (responseData.customer.role === 'agent') {
        navigate('/agent', { replace: true });
      } else {
        navigate('/my-parcels', { replace: true });
      }
    } catch {
      setErrorMessage('Unable to reach SwiftParcel server. Verify that the API is running.');
    } finally {
      setIsSubmitting(false);
    }
  }

  /**
   * handleRecoverySubmit
   *
   * Handles the Forgot Password modal submission by surfacing clear guidance
   * without leaking account existence.
   *
   * @param   {React.FormEvent<HTMLFormElement>} event - Modal form submission event.
   * @returns {void}
   */
  function handleRecoverySubmit(event) {
    event.preventDefault();
    if (!recoveryEmail.trim()) {
      return;
    }
    setRecoveryNotice(
      `If an account matches ${recoveryEmail.trim()}, contact SwiftParcel Operations Desk at support@swiftparcel.in for credential reset.`
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.28),_transparent_45%),radial-gradient(circle_at_bottom_right,_rgba(14,165,233,0.22),_transparent_45%)]"
      />

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl lg:grid-cols-5">
        <section className="flex flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-800 to-slate-900 p-8 text-white lg:col-span-2 lg:p-10">
          <div>
            <p className="text-2xl font-extrabold tracking-tight text-white">
              Swift<span className="text-sky-300">Parcel</span>
            </p>
            <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-indigo-200">
              Regional Courier Network
            </p>

            <h1 className="mt-8 text-3xl font-bold leading-tight text-white">
              Real-time parcel booking and live hub dispatch.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-indigo-100/90">
              Book standard or express shipments from operational hubs, estimate charges
              transparently, and track every transit milestone without spreadsheet delays.
            </p>
          </div>

          <div className="mt-10 space-y-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <PackageCheck className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <span>Tariff Formula</span>
            </div>
            <p className="text-xs leading-relaxed text-indigo-100">
              Base ₹50 + ₹20/kg. Express deliveries apply a 1.5x priority multiplier, rounded to
              the nearest rupee.
            </p>
          </div>
        </section>

        <section className="p-8 sm:p-10 lg:col-span-3">
          <div className="mx-auto max-w-md">
            <h2 className="text-2xl font-bold text-slate-900">
              {isRegisterMode ? 'Create Customer Account' : 'Sign in to SwiftParcel'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {isRegisterMode
                ? 'Register to book parcels and track active shipments.'
                : 'Enter your registered email and password to continue.'}
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              {isRegisterMode && (
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Full Name
                  </label>
                  <div className="relative mt-1.5">
                    <User
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-full-name"
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Aarav Patel"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={emailAddress}
                    onChange={(event) => setEmailAddress(event.target.value)}
                    placeholder="customer@swiftparcel.in"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {isRegisterMode && (
                <div>
                  <label
                    htmlFor="auth-phone"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Phone Number
                  </label>
                  <div className="relative mt-1.5">
                    <Phone
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-phone"
                      type="tel"
                      value={phoneNumber}
                      onChange={(event) => setPhoneNumber(event.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Password
                  </label>
                  {!isRegisterMode && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setRecoveryNotice('');
                        setShowRecoveryModal(true);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          setRecoveryNotice('');
                          setShowRecoveryModal(true);
                        }
                      }}
                      className="cursor-pointer text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800 hover:underline"
                    >
                      Forgot Password
                    </span>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {isSubmitting
                    ? 'Processing...'
                    : isRegisterMode
                      ? 'Create Account'
                      : 'Sign In'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              {isRegisterMode ? 'Already have an account? ' : 'New to SwiftParcel? '}
              <span
                role="button"
                tabIndex={0}
                onClick={() => {
                  setErrorMessage('');
                  setAuthMode(isRegisterMode ? 'login' : 'register');
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    setErrorMessage('');
                    setAuthMode(isRegisterMode ? 'login' : 'register');
                  }
                }}
                className="cursor-pointer font-semibold text-indigo-600 transition-colors hover:text-indigo-800 hover:underline"
              >
                {isRegisterMode ? 'Sign In' : 'Sign Up'}
              </span>
            </p>

            <p className="mt-3 text-center text-xs text-slate-500">
              Have a tracking number?{' '}
              <Link
                to="/track"
                className="font-semibold text-indigo-600 transition-colors hover:text-indigo-800 hover:underline"
              >
                Track a Parcel
              </Link>
            </p>
          </div>
        </section>
      </div>

      {showRecoveryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recovery-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 id="recovery-title" className="text-lg font-bold text-slate-900">
                Reset Account Password
              </h3>
              <button
                type="button"
                aria-label="Close recovery dialog"
                onClick={() => setShowRecoveryModal(false)}
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Enter your registered email address to request assistance from SwiftParcel support.
            </p>
            <form onSubmit={handleRecoverySubmit} className="mt-4 space-y-3">
              <input
                type="email"
                required
                value={recoveryEmail}
                onChange={(event) => setRecoveryEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {recoveryNotice && (
                <p className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-800">
                  {recoveryNotice}
                </p>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
              >
                Request Reset Guidance
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
