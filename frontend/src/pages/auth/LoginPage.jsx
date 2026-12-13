import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import AppHeader from '../../components/layout/AppHeader';
import { API_BASE_URL } from '../../services/api';
import { validateLoginForm } from '../../utils/authValidation';

function formatAuthError(error) {
  if (!error?.response) {
    return `Unable to reach the backend server at ${API_BASE_URL}. Confirm Express is running and try again.`;
  }
  return (
    error.response.data?.message ||
    `Sign-in failed with status ${error.response.status}.`
  );
}

export default function LoginPage() {
  const { isAuthenticated, isLoading, login, sessionNotice, clearSessionNotice } =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');
    clearSessionNotice();

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      setSubmitError(formatAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card mp-auth-card" aria-labelledby="login-heading">
          <h1 id="login-heading" className="mp-heading">
            Sign in to MarketPulse
          </h1>
          <p className="mp-lead">
            Enter your account credentials to start an authenticated session.
          </p>

          {sessionNotice && (
            <div className="mp-alert mp-alert--warning" role="alert">
              {sessionNotice}
            </div>
          )}

          {submitError && (
            <div className="mp-alert mp-alert--error" role="alert">
              {submitError}
            </div>
          )}

          <form className="mp-form" onSubmit={handleSubmit} noValidate>
            <div className="mp-field">
              <label className="mp-label" htmlFor="login-email">
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                className="mp-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                placeholder="you@company.com"
              />
              {fieldErrors.email && (
                <p className="mp-field-error">{fieldErrors.email}</p>
              )}
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                className="mp-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
                placeholder="Enter your password"
              />
              {fieldErrors.password && (
                <p className="mp-field-error">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              className="mp-btn mp-btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mp-auth-footer">
            Need a Sales Representative account?{' '}
            <Link to="/register" className="mp-link">
              Register here
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
