export const ROLE_HOMES = {
  admin: '/admin',
  manager: '/manager',
  employee: '/employee',
};

export const ROUTE_PERMISSIONS = [
  { path: '/employee', exact: true, roles: ['employee'] },
  { path: '/employee/leaves', exact: true, roles: ['employee'] },
  { path: '/manager', exact: true, roles: ['manager'] },
  { path: '/manager/approvals', exact: false, roles: ['manager', 'admin'] },
  { path: '/availability', exact: false, roles: ['employee', 'manager', 'admin'] },
  { path: '/escalations', exact: false, roles: ['manager', 'admin'] },
  { path: '/analytics', exact: false, roles: ['manager', 'admin'] },
  { path: '/admin', exact: true, roles: ['admin'] },
  { path: '/admin/employees', exact: false, roles: ['admin'] },
  { path: '/admin/departments', exact: false, roles: ['admin'] },
  { path: '/admin/policies', exact: false, roles: ['admin'] },
  { path: '/admin/audit', exact: false, roles: ['admin'] },
];

export const isRouteAllowedForRole = (pathname, role) => {
  if (!pathname || !role) return false;
  for (const item of ROUTE_PERMISSIONS) {
    if (item.exact) {
      if (pathname === item.path) {
        return item.roles.includes(role);
      }
    } else {
      if (pathname === item.path || pathname.startsWith(item.path + '/')) {
        return item.roles.includes(role);
      }
    }
  }
  return false;
};

export const getPostLoginRedirect = (fromPath, role) => {
  if (!fromPath || fromPath === '/login' || fromPath === '/' || fromPath === '/unauthorized') {
    return ROLE_HOMES[role] || '/login';
  }
  if (isRouteAllowedForRole(fromPath, role)) {
    return fromPath;
  }
  return ROLE_HOMES[role] || '/login';
};
