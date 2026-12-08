import { query } from '../config/db.js';
import { ROLES } from '../middleware/authorize.js';
import { calculateCapacitySummary } from '../services/capacityService.js';

export async function getCapacitySummaries(req, res, next) {
  try {
    const isAdmin = req.user.role === ROLES.ADMIN;
    const settingsRes = await query(`SELECT capacity_warning_threshold_pct FROM system_settings WHERE id = 1`);
    const threshold = settingsRes.rows[0]?.capacity_warning_threshold_pct || 85;

    const branchSql = isAdmin
      ? `SELECT b.id, b.code, b.name, b.declared_capacity_m3,
                COALESCE(SUM(CASE WHEN cr.status <> 'Archived' THEN cr.total_volume_m3 ELSE 0 END), 0) AS aggregate_volume_m3,
                COUNT(CASE WHEN cr.status <> 'Archived' THEN 1 END)::int AS record_count
         FROM branches b
         LEFT JOIN cargo_records cr ON cr.branch_id = b.id
         GROUP BY b.id ORDER BY b.id ASC`
      : `SELECT b.id, b.code, b.name, b.declared_capacity_m3,
                COALESCE(SUM(CASE WHEN cr.status <> 'Archived' THEN cr.total_volume_m3 ELSE 0 END), 0) AS aggregate_volume_m3,
                COUNT(CASE WHEN cr.status <> 'Archived' THEN 1 END)::int AS record_count
         FROM branches b
         LEFT JOIN cargo_records cr ON cr.branch_id = b.id
         WHERE b.id = ANY($1::int[])
         GROUP BY b.id ORDER BY b.id ASC`;

    const branchRows = isAdmin ? await query(branchSql) : await query(branchSql, [req.user.branchIds]);

    const vehicleSql = isAdmin
      ? `SELECT v.id, v.registration_number, v.model, v.declared_capacity_m3, b.code AS branch_code,
                COALESCE(SUM(CASE WHEN cr.status <> 'Archived' THEN cr.total_volume_m3 ELSE 0 END), 0) AS aggregate_volume_m3,
                COUNT(CASE WHEN cr.status <> 'Archived' THEN 1 END)::int AS record_count
         FROM vehicles v
         JOIN branches b ON b.id = v.branch_id
         LEFT JOIN cargo_records cr ON cr.vehicle_id = v.id
         GROUP BY v.id, b.code ORDER BY v.id ASC`
      : `SELECT v.id, v.registration_number, v.model, v.declared_capacity_m3, b.code AS branch_code,
                COALESCE(SUM(CASE WHEN cr.status <> 'Archived' THEN cr.total_volume_m3 ELSE 0 END), 0) AS aggregate_volume_m3,
                COUNT(CASE WHEN cr.status <> 'Archived' THEN 1 END)::int AS record_count
         FROM vehicles v
         JOIN branches b ON b.id = v.branch_id
         LEFT JOIN cargo_records cr ON cr.vehicle_id = v.id
         WHERE v.branch_id = ANY($1::int[])
         GROUP BY v.id, b.code ORDER BY v.id ASC`;

    const vehicleRows = isAdmin ? await query(vehicleSql) : await query(vehicleSql, [req.user.branchIds]);

    res.json({
      success: true,
      disclaimer: 'Informational administrative estimates only, not safety-certified loading calculations.',
      branches: branchRows.rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        recordCount: r.record_count,
        ...calculateCapacitySummary(r.declared_capacity_m3, r.aggregate_volume_m3, threshold),
      })),
      vehicles: vehicleRows.rows.map((r) => ({
        id: r.id,
        code: r.registration_number,
        name: `${r.model} (${r.branch_code})`,
        recordCount: r.record_count,
        ...calculateCapacitySummary(r.declared_capacity_m3, r.aggregate_volume_m3, threshold),
      })),
    });
  } catch (err) {
    next(err);
  }
}
