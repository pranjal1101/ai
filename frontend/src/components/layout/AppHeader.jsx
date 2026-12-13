import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, LogOut, UserRound } from 'lucide-react';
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
    <aside className="mp-header">
      <div className="mp-header-inner">
        <Link to={isAuthenticated ? '/dashboard' : '/login'} className="mp-brand mp-brand-link">
          <div className="mp-brand-mark" aria-hidden="true">MP</div>
          <div className="mp-brand-copy">
            <p className="mp-brand-title">MarketPulse</p>
            <p className="mp-brand-subtitle">Revenue workspace</p>
          </div>
        </Link>
        {isAuthenticated && (
          <div className="mp-sidebar-section">
            <span className="mp-sidebar-label">WORKSPACE</span>
            <nav className="mp-nav" aria-label="Primary navigation">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === '/dashboard'}
                  className={({ isActive }) => `mp-nav-link${isActive ? ' mp-nav-link--active' : ''}`}>
                  {item.label === 'Notifications' && unreadCount > 0
                    ? <><span>{item.label}</span><span className="mp-nav-count">{unreadCount}</span></>
                    : item.label}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
        <div className="mp-sidebar-footer">
          {isLoading ? <span className="mp-sidebar-muted">Checking session…</span> :
            isAuthenticated ? <>
              <Link to="/account" className="mp-user-profile">
                <span className="mp-user-avatar"><UserRound size={17} /></span>
                <span className="mp-user-details"><strong>{user.name}</strong><small>{user.role}</small></span>
              </Link>
              <button type="button" className="mp-logout-button" onClick={handleLogout}>
                <LogOut size={16} aria-hidden="true" /> Sign out
              </button>
            </> : <div className="mp-auth-links">
              <Link to="/login" className="mp-btn mp-btn--primary">Sign in</Link>
              <Link to="/register" className="mp-link">Create an account</Link>
            </div>}
        </div>
      </div>
    </aside>
  );
}
