import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, LogOut } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../hooks/useNotifications';
import { getNavItemsForRole } from '../../utils/roleNav';

export default function AppHeader() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();

  const navItems = getNavItemsForRole(user?.role);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="mp-header">
      <div className="mp-header-inner">
        <Link to="/" className="mp-brand mp-brand-link">
          <div className="mp-brand-mark" aria-hidden="true">
            MP
          </div>
          <div>
            <p className="mp-brand-title">MarketPulse</p>
            <p className="mp-brand-subtitle">
              CRM &amp; Account-Intelligence Platform
            </p>
          </div>
        </Link>

        <nav className="mp-nav" aria-label="Primary navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `mp-nav-link${isActive ? ' mp-nav-link--active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}

          {!isLoading && !isAuthenticated && (
            <>
              <NavLink
                to="/login"
                className={({ isActive }) =>
                  `mp-nav-link${isActive ? ' mp-nav-link--active' : ''}`
                }
              >
                Login
              </NavLink>
              <NavLink
                to="/register"
                className={({ isActive }) =>
                  `mp-nav-link${isActive ? ' mp-nav-link--active' : ''}`
                }
              >
                Register
              </NavLink>
            </>
          )}

          {isAuthenticated && (
            <div className="mp-user-bar">
              <Link
                to="/notifications"
                className="mp-notification-pill"
                aria-label={`Notifications (${unreadCount} unread)`}
              >
                <Bell size={14} aria-hidden="true" />
                <span>{unreadCount}</span>
              </Link>
              <span className="mp-env-pill" title={user.email}>
                {user.name} · {user.role}
              </span>
              <button
                type="button"
                className="mp-btn mp-btn--compact"
                onClick={handleLogout}
              >
                <LogOut size={14} aria-hidden="true" />
                Logout
              </button>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
