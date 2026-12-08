import { query } from '../config/db.js';
import { ROLES, canAccessBranch } from '../middleware/authorize.js';
import { logAudit } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

function mapVehicle(row) {
  return {
    id: row.id,
    registrationNumber: row.registration_number,
    category: row.category,
    model: row.model,
    declaredCapacityM3: Number(row.declared_capacity_m3),
    branchId: row.branch_id,
    availabilityStatus: row.availability_status,
    maintenanceStatus: row.maintenance_status,
    registrationExpiry: row.registration_expiry ? row.registration_expiry.toISOString().slice(0, 10) : '',
    lastMaintenanceDate: row.last_maintenance_date ? row.last_maintenance_date.toISOString().slice(0, 10) : '',
    nextMaintenanceDate: row.next_maintenance_date ? row.next_maintenance_date.toISOString().slice(0, 10) : '',
    notes: row.notes || '',
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

export async function listVehicles(req, res, next) {
  try {
    const isAdmin = req.user.role === ROLES.ADMIN;
    let result;
    if (isAdmin) {
      result = await query(`SELECT * FROM vehicles ORDER BY id DESC`);
    } else if (req.user.branchIds.length === 0) {
      return res.json({ success: true, data: [] });
    } else {
      result = await query(`SELECT * FROM vehicles WHERE branch_id = ANY($1::int[]) ORDER BY id DESC`, [
        req.user.branchIds,
      ]);
    }
    res.json({ success: true, data: result.rows.map(mapVehicle) });
  } catch (err) {
    next(err);
  }
}

export async function listMaintenanceRecords(req, res, next) {
  try {
    const isAdmin = req.user.role === ROLES.ADMIN;
    const sql = isAdmin
      ? `SELECT m.*, v.registration_number FROM maintenance_records m JOIN vehicles v ON v.id = m.vehicle_id ORDER BY m.id DESC`
      : `SELECT m.*, v.registration_number FROM maintenance_records m JOIN vehicles v ON v.id = m.vehicle_id WHERE v.branch_id = ANY($1::int[]) ORDER BY m.id DESC`;
    const result = isAdmin ? await query(sql) : await query(sql, [req.user.branchIds]);

    const data = result.rows.map((r) => ({
      id: r.id,
      vehicleId: r.vehicle_id,
      registrationNumber: r.registration_number,
      serviceType: r.service_type,
      serviceDate: r.service_date ? r.service_date.toISOString().slice(0, 10) : '',
      nextDueDate: r.next_due_date ? r.next_due_date.toISOString().slice(0, 10) : '',
      status: r.status,
      notes: r.notes || '',
    }));

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createVehicle(req, res, next) {
  try {
    const {
      registrationNumber,
      category,
      model,
      declaredCapacityM3,
      branchId,
      availabilityStatus = 'Available',
      maintenanceStatus = 'Up to Date',
      registrationExpiry,
      lastMaintenanceDate,
      nextMaintenanceDate,
      notes = '',
    } = req.body;

    if (!registrationNumber || !category || !model || !branchId || Number(declaredCapacityM3) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Registration number, category, model, branch, and positive declared capacity are required.',
      });
    }

    if (!canAccessBranch(req.user, branchId)) {
      return res.status(403).json({ success: false, message: 'No access to assign vehicle to this branch.' });
    }

    const result = await query(
      `INSERT INTO vehicles
        (registration_number, category, model, declared_capacity_m3, branch_id, availability_status, maintenance_status, registration_expiry, last_maintenance_date, next_maintenance_date, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        registrationNumber.trim().toUpperCase(),
        category,
        model.trim(),
        Number(declaredCapacityM3),
        Number(branchId),
        availabilityStatus,
        maintenanceStatus,
        registrationExpiry || null,
        lastMaintenanceDate || null,
        nextMaintenanceDate || null,
        notes,
      ]
    );

    const vehicle = mapVehicle(result.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_CREATED',
      entityType: 'Vehicle',
      entityId: vehicle.registrationNumber,
      description: `Registered vehicle ${vehicle.registrationNumber} (${vehicle.model}).`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'fleet',
      title: `Vehicle Added: ${vehicle.registrationNumber}`,
      message: `${vehicle.model} (${vehicle.declaredCapacityM3} m³) registered.`,
      branchId: vehicle.branchId,
      actorName: req.user.fullName,
    });

    res.status(201).json({ success: true, data: vehicle });
  } catch (err) {
    next(err);
  }
}

export async function updateVehicle(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await query(`SELECT * FROM vehicles WHERE id = $1`, [id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }

    if (!canAccessBranch(req.user, existing.rows[0].branch_id)) {
      return res.status(403).json({ success: false, message: 'No access to this vehicle.' });
    }

    const {
      registrationNumber,
      category,
      model,
      declaredCapacityM3,
      branchId,
      availabilityStatus,
      maintenanceStatus,
      registrationExpiry,
      lastMaintenanceDate,
      nextMaintenanceDate,
      notes = '',
    } = req.body;

    if (!registrationNumber || !model || !branchId || Number(declaredCapacityM3) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Registration number, model, branch, and positive declared capacity are required.',
      });
    }

    const result = await query(
      `UPDATE vehicles SET
        registration_number = $1, category = $2, model = $3, declared_capacity_m3 = $4,
        branch_id = $5, availability_status = $6, maintenance_status = $7,
        registration_expiry = $8, last_maintenance_date = $9, next_maintenance_date = $10,
        notes = $11, updated_at = NOW()
       WHERE id = $12
       RETURNING *`,
      [
        registrationNumber.trim().toUpperCase(),
        category,
        model.trim(),
        Number(declaredCapacityM3),
        Number(branchId),
        availabilityStatus,
        maintenanceStatus,
        registrationExpiry || null,
        lastMaintenanceDate || null,
        nextMaintenanceDate || null,
        notes,
        id,
      ]
    );

    const vehicle = mapVehicle(result.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_UPDATED',
      entityType: 'Vehicle',
      entityId: vehicle.registrationNumber,
      description: `Updated vehicle ${vehicle.registrationNumber} (${vehicle.availabilityStatus}).`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'fleet',
      title: `Vehicle Updated: ${vehicle.registrationNumber}`,
      message: `Status: ${vehicle.availabilityStatus} • Maintenance: ${vehicle.maintenanceStatus}.`,
      branchId: vehicle.branchId,
      actorName: req.user.fullName,
    });

    res.json({ success: true, data: vehicle });
  } catch (err) {
    next(err);
  }
}

export async function toggleVehicleActive(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await query(`SELECT * FROM vehicles WHERE id = $1`, [id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }

    const nextActive = !existing.rows[0].is_active;
    const nextAvailability = nextActive ? 'Available' : 'Deactivated';

    const result = await query(
      `UPDATE vehicles SET is_active = $1, availability_status = $2, updated_at = NOW() WHERE id = $3 RETURNING *`,
      [nextActive, nextAvailability, id]
    );

    const vehicle = mapVehicle(result.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_UPDATED',
      entityType: 'Vehicle',
      entityId: vehicle.registrationNumber,
      description: `${nextActive ? 'Activated' : 'Deactivated'} vehicle ${vehicle.registrationNumber}.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: vehicle });
  } catch (err) {
    next(err);
  }
}

export async function deleteVehicle(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await query(`SELECT * FROM vehicles WHERE id = $1`, [id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }

    const linkedCargo = await query(
      `SELECT COUNT(*)::int AS count FROM cargo_records WHERE vehicle_id = $1 AND status <> 'Archived'`,
      [id]
    );

    if (linkedCargo.rows[0].count > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete ${existing.rows[0].registration_number}: ${linkedCargo.rows[0].count} active cargo record(s) reference this vehicle.`,
      });
    }

    await query(`DELETE FROM vehicles WHERE id = $1`, [id]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_DELETED',
      entityType: 'Vehicle',
      entityId: existing.rows[0].registration_number,
      description: `Deleted vehicle ${existing.rows[0].registration_number}.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Vehicle deleted.' });
  } catch (err) {
    next(err);
  }
}
