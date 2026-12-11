import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { hasRequiredRole } from '../utils/roleNav';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mp-main">
        <div className="mp-card" role="status" aria-live="polite">
          <p className="mp-lead">Verifying authentication session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!hasRequiredRole(user, allowedRoles)) {
    return (
      <Navigate
        to="/unauthorized"
        replace
        state={{ from: location, requiredRoles: allowedRoles }}
      />
    );
  }

  return children;
}
