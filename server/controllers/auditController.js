import { query } from '../config/db.js';
import { logAudit } from '../services/auditService.js';

export async function listAuditLogs(_req, res, next) {
  try {
    const result = await query(
      `SELECT id, action, entity_type AS "entityType", entity_id AS "entityId",
              description, performed_by AS "performedBy", role_name AS role, created_at AS "createdAt"
       FROM audit_logs
       ORDER BY created_at DESC
       LIMIT 200`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

export async function getSettings(_req, res, next) {
  try {
    const result = await query(`SELECT * FROM system_settings WHERE id = 1`);
    const row = result.rows[0];
    res.json({
      success: true,
      data: {
        organizationName: row.organization_name,
        capacityWarningThresholdPct: row.capacity_warning_threshold_pct,
        maintenanceReminderDays: row.maintenance_reminder_days,
        defaultVolumeUnit: row.default_volume_unit,
        dimensionInputUnit: row.dimension_input_unit,
        enableLiveNotifications: row.enable_live_notifications,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const {
      organizationName,
      capacityWarningThresholdPct,
      maintenanceReminderDays,
      enableLiveNotifications,
    } = req.body;

    const result = await query(
      `UPDATE system_settings SET
        organization_name = $1,
        capacity_warning_threshold_pct = $2,
        maintenance_reminder_days = $3,
        enable_live_notifications = $4,
        updated_at = NOW()
       WHERE id = 1
       RETURNING *`,
      [
        organizationName,
        Number(capacityWarningThresholdPct),
        Number(maintenanceReminderDays),
        Boolean(enableLiveNotifications),
      ]
    );

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_UPDATED',
      entityType: 'Settings',
      entityId: 'SYSTEM',
      description: 'Updated administrative system thresholds & preferences.',
      ipAddress: req.ip,
    });

    const row = result.rows[0];
    res.json({
      success: true,
      data: {
        organizationName: row.organization_name,
        capacityWarningThresholdPct: row.capacity_warning_threshold_pct,
        maintenanceReminderDays: row.maintenance_reminder_days,
        defaultVolumeUnit: row.default_volume_unit,
        dimensionInputUnit: row.dimension_input_unit,
        enableLiveNotifications: row.enable_live_notifications,
      },
    });
  } catch (err) {
    next(err);
  }
}
