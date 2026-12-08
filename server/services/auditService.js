import { query } from '../config/db.js';

export async function logAudit({
  userId = null,
  performedBy = 'System',
  roleName = 'System',
  action,
  entityType,
  entityId,
  description,
  ipAddress = null,
}) {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, performed_by, role_name, action, entity_type, entity_id, description, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [userId, performedBy, roleName, action, entityType, String(entityId), description, ipAddress]
    );
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}
