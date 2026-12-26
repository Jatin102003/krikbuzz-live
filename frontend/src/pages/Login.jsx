import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, LogIn, Radio } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ErrorMessage from '../components/common/ErrorMessage';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { login, isAuthenticated, sessionExpiredNotice, clearSessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rawFrom = location.state?.from;
  const redirectTo =
    typeof rawFrom === 'string' && rawFrom.startsWith('/') && rawFrom !== '/login' && rawFrom !== '/signup'
      ? rawFrom
      : '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  useEffect(() => {
    return () => {
      clearSessionNotice?.();
    };
  }, [clearSessionNotice]);

  const validate = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg = extractApiError(err, 'Invalid email or password. Please try again.');
      setSubmitError(msg || 'Invalid email or password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#22C55E]/30 bg-[#22C55E]/15 text-[#22C55E]">
            <Radio className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="inline-flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Krikbuzz</h1>
            <span className="rounded-md border border-[#EF4444]/35 bg-[#EF4444]/15 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-[#EF4444]">
              Live
            </span>
          </div>
          <p className="mt-2 text-sm text-[#94A3B8]">
            Sign in to follow live scores, predictions, fan chat, and AI match Q&amp;A.
          </p>
        </div>

        <section
          aria-labelledby="login-heading"
          className="rounded-2xl border border-[#263449] bg-[#151F32] p-6 sm:p-8 shadow-card"
        >
          <h2 id="login-heading" className="text-lg font-semibold text-[#F8FAFC]">
            Welcome back
          </h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Enter your credentials to enter the match centre.
          </p>

          {sessionExpiredNotice && (
            <ErrorMessage message={sessionExpiredNotice} className="mt-4" compact />
          )}
          {submitError && <ErrorMessage message={submitError} className="mt-4" />}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-[#F8FAFC]">
                Email address
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: null }));
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                className={`w-full rounded-xl border bg-[#0B1120] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] transition focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 ${
                  fieldErrors.email ? 'border-red-500/70' : 'border-[#263449]'
                }`}
              />
              {fieldErrors.email && (
                <p id="login-email-error" role="alert" className="mt-1 text-xs text-red-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-[#F8FAFC]">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: null }));
                  }}
                  placeholder="Enter your password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                  className={`w-full rounded-xl border bg-[#0B1120] px-3.5 py-2.5 pr-11 text-sm text-[#F8FAFC] placeholder-[#64748B] transition focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25 ${
                    fieldErrors.password ? 'border-red-500/70' : 'border-[#263449]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#94A3B8] transition hover:text-[#F8FAFC]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="login-password-error" role="alert" className="mt-1 text-xs text-red-400">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-4 py-3 text-sm font-semibold text-[#0B1120] transition hover:bg-[#16A34A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing in...
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Sign In
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[#94A3B8]">
            New to Krikbuzz Live?{' '}
            <Link
              to="/signup"
              className="font-semibold text-[#38BDF8] transition hover:text-[#7DD3FC]"
            >
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
