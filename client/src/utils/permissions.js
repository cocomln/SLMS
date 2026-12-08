export const ROLES = {
  ADMIN: 'Administrator',
  LOGISTICS_MANAGER: 'Logistics Manager',
  INVENTORY_MANAGER: 'Inventory Manager',
  GENERAL_USER: 'General User',
};

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: {
    manageBranches: true,
    deleteBranches: true,
    manageFleet: true,
    deleteFleet: true,
    manageCargo: true,
    deleteCargo: true,
    manageUsers: true,
    viewAuditLogs: true,
    manageSettings: true,
    sendAdminBroadcast: true,
    exportReports: true,
  },
  [ROLES.LOGISTICS_MANAGER]: {
    manageBranches: true,
    deleteBranches: false,
    manageFleet: true,
    deleteFleet: true,
    manageCargo: true,
    deleteCargo: true,
    manageUsers: false,
    viewAuditLogs: false,
    manageSettings: false,
    sendAdminBroadcast: false,
    exportReports: true,
  },
  [ROLES.INVENTORY_MANAGER]: {
    manageBranches: false,
    deleteBranches: false,
    manageFleet: false,
    deleteFleet: false,
    manageCargo: true,
    deleteCargo: true,
    manageUsers: false,
    viewAuditLogs: false,
    manageSettings: false,
    sendAdminBroadcast: false,
    exportReports: true,
  },
  [ROLES.GENERAL_USER]: {
    manageBranches: false,
    deleteBranches: false,
    manageFleet: false,
    deleteFleet: false,
    manageCargo: false,
    deleteCargo: false,
    manageUsers: false,
    viewAuditLogs: false,
    manageSettings: false,
    sendAdminBroadcast: false,
    exportReports: true,
  },
};

export function hasPermission(role, permissionKey) {
  const perms = ROLE_PERMISSIONS[role];
  return Boolean(perms && perms[permissionKey]);
}

export function getRoleBadgeColor(role) {
  switch (role) {
    case ROLES.ADMIN:
      return 'bg-brand-50 text-brand-700 border-brand-200';
    case ROLES.LOGISTICS_MANAGER:
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case ROLES.INVENTORY_MANAGER:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}
