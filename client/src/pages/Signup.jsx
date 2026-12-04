import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../utils/sessionHelpers';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSignup(values) {
  const errors = {};
  const name = values.name.trim();
  const email = values.email.trim();

  if (!name) {
    errors.name = 'Full name is required.';
  } else if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!values.consentAccepted) {
    errors.consentAccepted =
      'Please acknowledge the local-first focus consent policy.';
  }

  return errors;
}

export default function Signup() {
  const { signup, user, token, loading } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    consentAccepted: false,
  });
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && token && user) {
      navigate('/dashboard', { replace: true });
    }
  }, [loading, token, user, navigate]);

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    const nextValue = type === 'checkbox' ? checked : value;
    const nextValues = { ...values, [name]: nextValue };
    setValues(nextValues);
    setServerError('');

    if (touched[name]) {
      const nextErrors = validateSignup(nextValues);
      setErrors((prev) => ({
        ...prev,
        [name]: nextErrors[name],
        ...(name === 'password' && touched.confirmPassword
          ? { confirmPassword: nextErrors.confirmPassword }
          : {}),
      }));
    }
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const nextErrors = validateSignup(values);
    setErrors((prev) => ({ ...prev, [name]: nextErrors[name] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validateSignup(values);
    setTouched({
      name: true,
      email: true,
      password: true,
      confirmPassword: true,
      consentAccepted: true,
    });
    setErrors(validationErrors);
    setServerError('');

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await signup({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });

      if (result?.token) {
        toast.success('Account created! Welcome to FocusMode.');
        navigate('/dashboard', { replace: true });
      } else {
        toast.success('Account created! Please sign in to continue.');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      const message = getApiErrorMessage(
        err,
        'Could not create account. Please try again.'
      );
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-screen min-h-svh bg-surface text-ink flex flex-col justify-center px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        {/* Brand Header */}
        <div className="mb-8 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 focus:outline-none"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-ink">
              FocusMode
            </span>
          </Link>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">
            Create your calm account
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Set up your allowlists and pair your local desktop agent in minutes.
          </p>
        </div>

        {/* Form Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          {serverError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/5 px-3.5 py-3 text-sm text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Full Name */}
            <div>
              <label
                htmlFor="signup-name"
                className="block text-sm font-semibold text-ink"
              >
                Full name
              </label>
              <input
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                value={values.name}
                onChange={handleChange}
                onBlur={handleBlur}
                disabled={submitting}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'signup-name-error' : undefined}
                placeholder="Alex Rivera"
                className={`mt-1.5 block w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 transition-colors ${
                  errors.name
                    ? 'border-danger focus:border-danger focus:ring-danger/20'
                    : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                }`}
              />
              {errors.name && (
                <p
                  id="signup-name-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.name}</span>
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="signup-email"
                className="block text-sm font-semibold text-ink"
              >
                Email address
              </label>
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={handleChange}
                onBlur={handleBlur}
                disabled={submitting}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'signup-email-error' : undefined}
                placeholder="you@example.com"
                className={`mt-1.5 block w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 transition-colors ${
                  errors.email
                    ? 'border-danger focus:border-danger focus:ring-danger/20'
                    : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                }`}
              />
              {errors.email && (
                <p
                  id="signup-email-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.email}</span>
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="signup-password"
                className="block text-sm font-semibold text-ink"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="signup-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={values.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? 'signup-password-error' : undefined
                  }
                  placeholder="At least 8 characters"
                  className={`block w-full rounded-xl border bg-surface py-2.5 pl-3.5 pr-11 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 transition-colors ${
                    errors.password
                      ? 'border-danger focus:border-danger focus:ring-danger/20'
                      : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p
                  id="signup-password-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.password}</span>
                </p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="signup-confirm-password"
                className="block text-sm font-semibold text-ink"
              >
                Confirm password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="signup-confirm-password"
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={submitting}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={
                    errors.confirmPassword
                      ? 'signup-confirm-error'
                      : undefined
                  }
                  placeholder="Re-enter your password"
                  className={`block w-full rounded-xl border bg-surface py-2.5 pl-3.5 pr-11 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 transition-colors ${
                    errors.confirmPassword
                      ? 'border-danger focus:border-danger focus:ring-danger/20'
                      : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.confirmPassword && (
                <p
                  id="signup-confirm-error"
                  className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.confirmPassword}</span>
                </p>
              )}
            </div>

            {/* Consent Checkbox */}
            <div className="rounded-xl border border-slate-200 bg-surface p-3.5">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="consentAccepted"
                  checked={values.consentAccepted}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={submitting}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                <span className="text-xs leading-relaxed text-muted">
                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                    <ShieldCheck className="h-3.5 w-3.5 text-teal" />
                    Consent-first guarantee:
                  </span>{' '}
                  I understand FocusMode only manages windows during sessions I
                  explicitly start, with no keylogging or screen capture.
                </span>
              </label>
              {errors.consentAccepted && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-danger">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{errors.consentAccepted}</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span>Create account</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-primary hover:text-primary-hover"
            >
              Sign in
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          <Link to="/" className="hover:text-ink transition-colors">
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}
