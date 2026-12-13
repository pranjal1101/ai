const CRM_ROLES = ['Admin', 'Sales Representative'];
const SALES_ROLES = ['Admin', 'Sales Manager', 'Sales Representative'];
const MARKETING_ROLES = ['Admin', 'Marketing Manager'];

export function getNavItemsForRole(role) {
  if (!role) return [];
  const items = [{ to: '/dashboard', label: 'Overview' }];
  if (CRM_ROLES.includes(role)) items.push(
    { to: '/companies', label: 'Companies' },
    { to: '/contacts', label: 'Contacts' },
    { to: '/leads', label: 'Leads' }
  );
  if (SALES_ROLES.includes(role)) items.push(
    { to: '/tasks', label: 'Tasks' },
    { to: '/sales', label: 'Sales' }
  );
  if (MARKETING_ROLES.includes(role)) items.push({ to: '/campaigns', label: 'Campaigns' });
  items.push({ to: '/notifications', label: 'Notifications' });
  if (role === 'Admin') items.push({ to: '/admin', label: 'Administration' });
  return items;
}

export function hasRequiredRole(user, allowedRoles) {
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return Boolean(user);
  return Boolean(user?.role && allowedRoles.includes(user.role));
}
