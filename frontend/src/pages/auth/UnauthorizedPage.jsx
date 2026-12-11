import { Link, useLocation } from 'react-router-dom';
import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';

export default function UnauthorizedPage() {
  const { user } = useAuth();
  const location = useLocation();
  const requiredRoles = location.state?.requiredRoles;

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card" aria-labelledby="unauthorized-heading">
          <h1 id="unauthorized-heading" className="mp-heading">
            Access Restricted
          </h1>
          <p className="mp-lead">
            Your current role ({user?.role || 'Unknown'}) does not permit access
            to this area.
          </p>
          {Array.isArray(requiredRoles) && requiredRoles.length > 0 && (
            <p className="mp-status-detail">
              Permitted roles: {requiredRoles.join(', ')}
            </p>
          )}
          <div className="mp-action-row">
            <Link to="/account" className="mp-btn">
              Return to Account
            </Link>
            <Link to="/" className="mp-btn">
              System Status
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
