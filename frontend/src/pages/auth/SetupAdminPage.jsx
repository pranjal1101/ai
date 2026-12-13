import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';

export default function SetupAdminPage() {
  const { isAuthenticated, isLoading, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bootstrapToken, setBootstrapToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (password.length < 8 || password.length > 72) {
      setError('Use a password between 8 and 72 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/bootstrap-admin', { name: name.trim(), email: email.trim(), password }, {
        headers: { 'X-Bootstrap-Token': bootstrapToken.trim() },
      });
      await refreshUser();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || 'Administrator setup failed. Check the setup token and try again.');
    } finally {
      setSubmitting(false);
      setBootstrapToken('');
      setPassword('');
    }
  }

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card mp-auth-card">
          <span className="mp-eyebrow">ONE-TIME CONFIGURATION</span>
          <h1 className="mp-heading">Create the first administrator</h1>
          <p className="mp-lead">This setup can succeed only once. Retrieve the bootstrap token from your private Render environment settings. It is sent directly to the API and is never saved in this application.</p>
          {error && <div className="mp-alert mp-alert--error" role="alert">{error}</div>}
          <form className="mp-form" onSubmit={handleSubmit}>
            <div className="mp-field"><label className="mp-label" htmlFor="admin-name">Full name</label><input id="admin-name" className="mp-input" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} /></div>
            <div className="mp-field"><label className="mp-label" htmlFor="admin-email">Administrator email</label><input id="admin-email" className="mp-input" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} /></div>
            <div className="mp-field"><label className="mp-label" htmlFor="admin-password">Choose a strong password</label><input id="admin-password" className="mp-input" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} /></div>
            <div className="mp-field"><label className="mp-label" htmlFor="bootstrap-token">Private bootstrap token</label><input id="bootstrap-token" className="mp-input" type="password" autoComplete="off" required value={bootstrapToken} onChange={e=>setBootstrapToken(e.target.value)} /></div>
            <button type="submit" className="mp-btn mp-btn--primary" disabled={submitting}>{submitting ? 'Creating administrator…' : 'Create administrator'}</button>
          </form>
          <p className="mp-auth-footer">After the first administrator is created, this endpoint rejects further setup attempts.</p>
        </section>
      </main>
    </div>
  );
}
