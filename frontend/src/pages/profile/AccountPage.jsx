import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';

export default function AccountPage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  async function handleVerifySession() {
    setStatusMessage('');
    setErrorMessage('');
    setIsRefreshing(true);

    try {
      const latestUser = await refreshUser();
      setStatusMessage(
        `Session verified with GET /api/auth/me for ${latestUser?.email}.`
      );
    } catch (error) {
      if (error?.response?.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setErrorMessage(
        error?.response?.data?.message || 'Failed to verify current session.'
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card" aria-labelledby="account-heading">
          <div className="mp-section-header">
            <h1 id="account-heading" className="mp-heading">
              Authenticated Account
            </h1>
            <div className="mp-action-row">
              <button
                type="button"
                className="mp-btn"
                onClick={handleVerifySession}
                disabled={isRefreshing}
              >
                {isRefreshing ? 'Verifying...' : 'Verify Session'}
              </button>
              <button
                type="button"
                className="mp-btn"
                onClick={handleLogout}
              >
                Sign Out
              </button>
            </div>
          </div>

          <p className="mp-lead">
            Active authenticated session backed by HttpOnly JWT cookie and
            server-side verification.
          </p>

          {statusMessage && (
            <div className="mp-alert mp-alert--success" role="status">
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div className="mp-alert mp-alert--error" role="alert">
              {errorMessage}
            </div>
          )}

          <div className="mp-meta-grid">
            <div className="mp-meta-item">
              <div className="mp-meta-key">User ID</div>
              <div className="mp-meta-val mp-mono">{user?.id}</div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Name</div>
              <div className="mp-meta-val">{user?.name}</div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Email</div>
              <div className="mp-meta-val">{user?.email}</div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Role</div>
              <div className="mp-meta-val">{user?.role}</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
