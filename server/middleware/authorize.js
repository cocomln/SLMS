export const ROLES = {
  ADMIN: 'Administrator',
  LOGISTICS_MANAGER: 'Logistics Manager',
  INVENTORY_MANAGER: 'Inventory Manager',
  GENERAL_USER: 'General User',
};

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied for role "${req.user.role}".`,
      });
    }
    next();
  };
}

export function canAccessBranch(user, branchId) {
  if (!user) return false;
  if (user.role === ROLES.ADMIN) return true;
  return Array.isArray(user.branchIds) && user.branchIds.includes(Number(branchId));
}
