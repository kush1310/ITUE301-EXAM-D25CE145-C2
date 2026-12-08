import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  Mail,
  PackageCheck,
  Phone,
  ShieldAlert,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_V1_URL } from '../utils/apiConfig';

/**
 * LoginPage
 *
 * Authentication entry page at route '/'. Styled with the zine/manifest
 * aesthetic (#2E2E2E faded black + #E9E1D4 paper + asymmetric 7/5 layout),
 * clickable text links for Sign Up, Forgot Password, and Track a Parcel, and
 * intentionally omits NavBar and Logout controls.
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
   * and navigates based on account role.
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
   * Handles the Forgot Password modal submission without leaking account existence.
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
    <main className="flex min-h-[100dvh] items-center justify-center px-6 py-10">
      <div className="zine-card-elevated animate-entry grid w-full max-w-[1280px] overflow-hidden lg:grid-cols-12">
        <section className="flex flex-col justify-between bg-ink p-8 text-paper-light lg:col-span-7 lg:p-12">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mid-gray/30 pb-5">
              <div>
                <p className="text-2xl font-bold tracking-tight text-paper-light">
                  Swift<span className="text-burnt-orange">Parcel</span>
                </p>
                <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-burnt-orange">
                  Regional Courier Dispatch Ledger
                </p>
              </div>
              <span className="rounded border border-sky-brand bg-sky-brand/15 px-2.5 py-1 text-xs font-bold uppercase tracking-widest text-sky-brand">
                EST. GUJARAT CORRIDOR
              </span>
            </div>

            <h1 className="mt-8 text-[clamp(2.1rem,4vw,3.4rem)] font-bold leading-[1.1] text-paper-light">
              Book parcels at the hub. Track every scan to the doorstep.
            </h1>

            <p className="mt-5 max-w-[65ch] text-base leading-relaxed text-paper">
              Built for regional shippers and delivery runners who need verified hub availability,
              deterministic rupee billing, and conflict-free status handoffs without manual
              spreadsheets.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-12">
            <div className="duct-tape rounded-lg border border-burnt-orange/70 bg-ink-soft p-5 sm:col-span-7">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-burnt-orange">
                <PackageCheck className="h-4 w-4" aria-hidden="true" />
                <span>Tariff Stamp Rule</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-paper-light">
                ₹50 base + ₹20 × weight (kg). Express priority applies a 1.5× multiplier, rounded to
                the nearest rupee.
              </p>
              <p className="mt-2 text-xs text-mid-gray">
                Example: 2 kg express = (50 + 40) × 1.5 = ₹135
              </p>
            </div>

            <div className="rounded-lg border border-dashed border-sky-brand bg-ink-soft p-5 sm:col-span-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-brand">
                <Truck className="h-4 w-4" aria-hidden="true" />
                <span>Public Tracking</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-paper">
                Recipients can inspect live hub scans with any SP tracking code.
              </p>
              <Link
                to="/track"
                className="mt-3 inline-flex cursor-pointer items-center gap-1 text-xs font-bold uppercase tracking-wider text-green-brand underline hover:text-paper-light"
              >
                <span>Open Tracker</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="bg-paper-light p-8 sm:p-10 lg:col-span-5">
          <div className="mx-auto max-w-md">
            <p className="text-xs font-bold uppercase tracking-widest text-orange-deep">
              {isRegisterMode ? 'New Shipper Enrollment' : 'Dispatch Terminal Access'}
            </p>
            <h2 className="mt-1.5 text-2xl font-bold text-ink">
              {isRegisterMode ? 'Create Customer Account' : 'Sign in to SwiftParcel'}
            </h2>
            <p className="mt-1.5 text-sm text-concrete">
              {isRegisterMode
                ? 'Enroll to book parcels, print waybills, and track active shipments.'
                : 'Enter your registered email and password to continue.'}
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-muted-red bg-muted-red/10 p-3.5 text-sm font-medium text-muted-red"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              {isRegisterMode && (
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="block text-xs font-bold uppercase tracking-wider text-ink"
                  >
                    Full Name
                  </label>
                  <div className="relative mt-1.5">
                    <User
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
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
                      className="w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 pl-10 text-sm text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-bold uppercase tracking-wider text-ink"
                >
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={emailAddress}
                    onChange={(event) => setEmailAddress(event.target.value)}
                    placeholder="customer@swiftparcel.in"
                    className="w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 pl-10 text-sm text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                  />
                </div>
              </div>

              {isRegisterMode && (
                <div>
                  <label
                    htmlFor="auth-phone"
                    className="block text-xs font-bold uppercase tracking-wider text-ink"
                  >
                    Phone Number
                  </label>
                  <div className="relative mt-1.5">
                    <Phone
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-phone"
                      type="tel"
                      value={phoneNumber}
                      onChange={(event) => setPhoneNumber(event.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 pl-10 text-sm text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-bold uppercase tracking-wider text-ink"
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
                      className="cursor-pointer text-xs font-bold text-denim-blue underline hover:text-burnt-orange"
                    >
                      Forgot Password
                    </span>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-concrete"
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
                    className="w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 pl-10 text-sm text-ink placeholder-concrete focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-ink px-4 py-3 text-sm font-semibold text-paper shadow-sm transition-all duration-200 hover:bg-burnt-orange hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2 active:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {isSubmitting
                    ? 'Authorizing...'
                    : isRegisterMode
                      ? 'Create Account'
                      : 'Sign In'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            <div className="torn-divider mt-6 space-y-2.5 pt-5 text-center text-sm text-ink">
              <p>
                {isRegisterMode ? 'Already enrolled? ' : 'New to SwiftParcel? '}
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
                  className="cursor-pointer font-bold text-denim-blue underline hover:text-burnt-orange"
                >
                  {isRegisterMode ? 'Sign In' : 'Sign Up'}
                </span>
              </p>

              <p className="text-xs text-concrete">
                Have a tracking number?{' '}
                <Link
                  to="/track"
                  className="cursor-pointer font-bold text-ink underline hover:text-burnt-orange"
                >
                  Track a Parcel
                </Link>
              </p>
            </div>
          </div>
        </section>
      </div>

      {showRecoveryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recovery-title"
          className="fixed inset-0 z-[300] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-xs"
        >
          <div className="zine-card-elevated w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-ink/25 pb-3">
              <h3 id="recovery-title" className="text-lg font-bold text-ink">
                Reset Account Password
              </h3>
              <button
                type="button"
                aria-label="Close recovery dialog"
                onClick={() => setShowRecoveryModal(false)}
                className="cursor-pointer rounded-lg p-1 text-ink/70 transition-colors hover:bg-paper-dark hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-3 text-sm text-concrete">
              Enter your registered email address to request assistance from SwiftParcel support.
            </p>
            <form onSubmit={handleRecoverySubmit} className="mt-4 space-y-3">
              <input
                type="email"
                required
                value={recoveryEmail}
                onChange={(event) => setRecoveryEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-ink bg-paper px-3.5 py-2.5 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-denim-blue focus-visible:ring-offset-2"
              />
              {recoveryNotice && (
                <p className="rounded-lg border border-denim-blue bg-denim-blue/10 p-3 text-xs font-medium text-ink">
                  {recoveryNotice}
                </p>
              )}
              <button
                type="submit"
                className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-burnt-orange"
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
