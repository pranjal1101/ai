import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import RoleAccessPage from '../pages/auth/RoleAccessPage';
import UnauthorizedPage from '../pages/auth/UnauthorizedPage';
import CampaignDetailPage from '../pages/campaigns/CampaignDetailPage';
import CampaignsPage from '../pages/campaigns/CampaignsPage';
import CompaniesPage from '../pages/companies/CompaniesPage';
import CompanyDetailPage from '../pages/companies/CompanyDetailPage';
import ContactDetailPage from '../pages/contacts/ContactDetailPage';
import ContactsPage from '../pages/contacts/ContactsPage';
import DashboardPage from '../pages/dashboard/DashboardPage';
import LeadDetailPage from '../pages/leads/LeadDetailPage';
import LeadsPage from '../pages/leads/LeadsPage';
import NotificationsPage from '../pages/notifications/NotificationsPage';
import AccountPage from '../pages/profile/AccountPage';
import TasksPage from '../pages/tasks/TasksPage';
import ProtectedRoute from './ProtectedRoute';

function RootRedirect() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <div className="mp-app-loading" role="status">Loading MarketPulse…</div>;
  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
}

const CRM_ALLOWED_ROLES = ['Admin', 'Sales Representative'];

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route
        path="/account"
        element={
          <ProtectedRoute>
            <AccountPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/companies"
        element={
          <ProtectedRoute allowedRoles={CRM_ALLOWED_ROLES}>
            <CompaniesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/companies/:id"
        element={
          <ProtectedRoute allowedRoles={CRM_ALLOWED_ROLES}>
            <CompanyDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/contacts"
        element={
          <ProtectedRoute allowedRoles={CRM_ALLOWED_ROLES}>
            <ContactsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/contacts/:id"
        element={
          <ProtectedRoute allowedRoles={CRM_ALLOWED_ROLES}>
            <ContactDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/leads"
        element={
          <ProtectedRoute allowedRoles={CRM_ALLOWED_ROLES}>
            <LeadsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/leads/:id"
        element={
          <ProtectedRoute allowedRoles={CRM_ALLOWED_ROLES}>
            <LeadDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/tasks"
        element={
          <ProtectedRoute
            allowedRoles={['Admin', 'Sales Manager', 'Sales Representative']}
          >
            <TasksPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/sales"
        element={
          <ProtectedRoute
            allowedRoles={['Admin', 'Sales Manager', 'Sales Representative']}
          >
            <RoleAccessPage
              title="Sales Access"
              description="Role-protected sales workspace entry point. Team analytics and manager assignments will expand in later milestones."
              allowedRoles={['Admin', 'Sales Manager', 'Sales Representative']}
            />
          </ProtectedRoute>
        }
      />

      <Route
        path="/campaigns"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Marketing Manager']}>
            <CampaignsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/campaigns/:id"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Marketing Manager']}>
            <CampaignDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/marketing"
        element={<Navigate to="/campaigns" replace />}
      />

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <RoleAccessPage
              title="Administration Access"
              description="Administrator-only entry point. User administration screens will be implemented in later modules."
              allowedRoles={['Admin']}
            />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
