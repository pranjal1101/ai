import { Navigate, Route, Routes } from 'react-router-dom';
import HomePage from '../pages/HomePage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import RoleAccessPage from '../pages/auth/RoleAccessPage';
import UnauthorizedPage from '../pages/auth/UnauthorizedPage';
import AccountPage from '../pages/profile/AccountPage';
import ProtectedRoute from './ProtectedRoute';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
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
        path="/sales"
        element={
          <ProtectedRoute
            allowedRoles={['Admin', 'Sales Manager', 'Sales Representative']}
          >
            <RoleAccessPage
              title="Sales Access"
              description="Role-protected sales workspace entry point. CRM modules (Companies, Contacts, Leads) will be implemented in M4."
              allowedRoles={['Admin', 'Sales Manager', 'Sales Representative']}
            />
          </ProtectedRoute>
        }
      />

      <Route
        path="/marketing"
        element={
          <ProtectedRoute allowedRoles={['Admin', 'Marketing Manager']}>
            <RoleAccessPage
              title="Marketing Access"
              description="Role-protected marketing workspace entry point. Campaign management will be implemented in M7."
              allowedRoles={['Admin', 'Marketing Manager']}
            />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <RoleAccessPage
              title="Administration Access"
              description="Administrator-only entry point. User administration screens will be implemented in M4."
              allowedRoles={['Admin']}
            />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
