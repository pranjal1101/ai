import AppHeader from '../../components/layout/AppHeader';
import { useAuth } from '../../hooks/useAuth';

export default function RoleAccessPage({ title, description, allowedRoles }) {
  const { user } = useAuth();

  return (
    <div className="mp-shell">
      <AppHeader />
      <main className="mp-main">
        <section className="mp-card" aria-labelledby="role-area-heading">
          <h1 id="role-area-heading" className="mp-heading">
            {title}
          </h1>
          <p className="mp-lead">{description}</p>

          <div className="mp-meta-grid">
            <div className="mp-meta-item">
              <div className="mp-meta-key">Authenticated User</div>
              <div className="mp-meta-val">{user?.name}</div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Assigned Role</div>
              <div className="mp-meta-val">{user?.role}</div>
            </div>
            <div className="mp-meta-item">
              <div className="mp-meta-key">Permitted Roles</div>
              <div className="mp-meta-val">{allowedRoles.join(', ')}</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
