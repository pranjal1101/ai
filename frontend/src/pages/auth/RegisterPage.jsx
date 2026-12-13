import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import AppHeader from '../../components/layout/AppHeader';
import { API_BASE_URL } from '../../services/api';
import { validateRegisterForm } from '../../utils/authValidation';

function formatRegistrationError(error) {
  if (!error?.response) {
    return `Unable to reach the backend server at ${API_BASE_URL}. Confirm Express is running and try again.`;
  }
  const details = error.response.data?.error?.details;
  if (Array.isArray(details) && details.length > 0) {
    return details.map((d) => d.message).join(' ');
  }
  return (
    error.response.data?.message ||
    `Registration failed with status ${error.response.status}.`
  );
}

export default function RegisterPage() {
  const { isAuthenticated, isLoading, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/account" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');

    const errors = validateRegisterForm({
      name,
      email,
      password,
      confirmPassword,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setSubmitError(formatRegistrationError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card mp-auth-card" aria-labelledby="register-heading">
          <h1 id="register-heading" className="mp-heading">
            Create a MarketPulse Account
          </h1>
          <p className="mp-lead">
            Public registration provisions a standard{' '}
            <strong>Sales Representative</strong> account. Privileged roles
            are assigned only by an administrator.
          </p>

          {submitError && (
            <div className="mp-alert mp-alert--error" role="alert">
              {submitError}
            </div>
          )}

          <form className="mp-form" onSubmit={handleSubmit} noValidate>
            <div className="mp-field">
              <label className="mp-label" htmlFor="register-name">
                Full Name
              </label>
              <input
                id="register-name"
                name="name"
                type="text"
                autoComplete="name"
                className="mp-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSubmitting}
                placeholder="Priya Sharma"
              />
              {fieldErrors.name && (
                <p className="mp-field-error">{fieldErrors.name}</p>
              )}
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="register-email">
                Email
              </label>
              <input
                id="register-email"
                name="email"
                type="email"
                autoComplete="email"
                className="mp-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting}
                placeholder="priya@company.com"
              />
              {fieldErrors.email && (
                <p className="mp-field-error">{fieldErrors.email}</p>
              )}
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="register-password">
                Password
              </label>
              <input
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                className="mp-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
                placeholder="Minimum 8 characters"
              />
              {fieldErrors.password && (
                <p className="mp-field-error">{fieldErrors.password}</p>
              )}
            </div>

            <div className="mp-field">
              <label className="mp-label" htmlFor="register-confirm">
                Confirm Password
              </label>
              <input
                id="register-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                className="mp-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isSubmitting}
                placeholder="Re-enter password"
              />
              {fieldErrors.confirmPassword && (
                <p className="mp-field-error">{fieldErrors.confirmPassword}</p>
              )}
            </div>

            <button
              type="submit"
              className="mp-btn mp-btn--primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="mp-auth-footer">
            Already have an account?{' '}
            <Link to="/login" className="mp-link">
              Sign in
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
