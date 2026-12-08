import { query } from '../config/db.js';
import { ROLES, canAccessBranch } from '../middleware/authorize.js';
import { calculateCargoVolume } from '../services/capacityService.js';
import { logAudit } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

function mapCargoRecord(row) {
  return {
    id: row.record_code,
    dbId: row.id,
    categoryId: row.category_id,
    categoryName: row.category_name,
    description: row.description,
    lengthCm: Number(row.length_cm),
    widthCm: Number(row.width_cm),
    heightCm: Number(row.height_cm),
    quantity: Number(row.quantity),
    packageVolumeM3: Number(row.package_volume_m3),
    totalVolumeM3: Number(row.total_volume_m3),
    volumeValid: true,
    branchId: row.branch_id,
    vehicleId: row.vehicle_id,
    status: row.status,
    createdBy: row.created_by_name || 'System',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listCargoCategories(_req, res, next) {
  try {
    const result = await query(`SELECT id, code, name, description FROM cargo_categories ORDER BY id ASC`);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

export async function listCargoRecords(req, res, next) {
  try {
    const isAdmin = req.user.role === ROLES.ADMIN;
    const baseSql = `
      SELECT cr.*, cc.name AS category_name, u.full_name AS created_by_name
      FROM cargo_records cr
      JOIN cargo_categories cc ON cc.id = cr.category_id
      LEFT JOIN users u ON u.id = cr.created_by
    `;

    let result;
    if (isAdmin) {
      result = await query(`${baseSql} ORDER BY cr.created_at DESC`);
    } else if (req.user.branchIds.length === 0) {
      return res.json({ success: true, data: [] });
    } else {
      result = await query(`${baseSql} WHERE cr.branch_id = ANY($1::int[]) ORDER BY cr.created_at DESC`, [
        req.user.branchIds,
      ]);
    }

    res.json({ success: true, data: result.rows.map(mapCargoRecord) });
  } catch (err) {
    next(err);
  }
}

export async function createCargoRecord(req, res, next) {
  try {
    const {
      categoryId,
      description,
      lengthCm,
      widthCm,
      heightCm,
      quantity,
      branchId,
      vehicleId = null,
      status = 'Recorded',
    } = req.body;

    if (!categoryId || !description || !branchId) {
      return res.status(400).json({
        success: false,
        message: 'Category, description, and branch are required.',
      });
    }

    if (!canAccessBranch(req.user, branchId)) {
      return res.status(403).json({ success: false, message: 'No access to record cargo for this branch.' });
    }

    const calc = calculateCargoVolume(lengthCm, widthCm, heightCm, quantity);
    if (!calc.valid) {
      return res.status(400).json({ success: false, message: calc.error });
    }

    const seqRes = await query(`SELECT COALESCE(MAX(id), 0) + 1001 AS next_num FROM cargo_records`);
    const recordCode = `CRG-${new Date().getFullYear()}-${seqRes.rows[0].next_num}`;

    const insertRes = await query(
      `INSERT INTO cargo_records
        (record_code, category_id, description, length_cm, width_cm, height_cm, quantity, package_volume_m3, total_volume_m3, branch_id, vehicle_id, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id`,
      [
        recordCode,
        Number(categoryId),
        description.trim(),
        Number(lengthCm),
        Number(widthCm),
        Number(heightCm),
        Number(quantity),
        calc.packageVolumeM3,
        calc.totalVolumeM3,
        Number(branchId),
        vehicleId ? Number(vehicleId) : null,
        status,
        req.user.id,
      ]
    );

    const fetched = await query(
      `SELECT cr.*, cc.name AS category_name, u.full_name AS created_by_name
       FROM cargo_records cr
       JOIN cargo_categories cc ON cc.id = cr.category_id
       LEFT JOIN users u ON u.id = cr.created_by
       WHERE cr.id = $1`,
      [insertRes.rows[0].id]
    );

    const record = mapCargoRecord(fetched.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_CREATED',
      entityType: 'CargoRecord',
      entityId: record.id,
      description: `Created cargo record ${record.id} (${record.totalVolumeM3.toFixed(2)} m³).`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'cargo',
      title: `New Cargo Record ${record.id}`,
      message: `${record.description} (${record.quantity} units, ${record.totalVolumeM3.toFixed(2)} m³) recorded.`,
      branchId: record.branchId,
      actorName: req.user.fullName,
    });

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
}

export async function updateCargoRecord(req, res, next) {
  try {
    const codeOrId = req.params.id;
    const existingRes = await query(
      `SELECT * FROM cargo_records WHERE record_code = $1 OR id::text = $1`,
      [codeOrId]
    );

    if (existingRes.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Cargo record not found.' });
    }

    const existing = existingRes.rows[0];
    if (!canAccessBranch(req.user, existing.branch_id)) {
      return res.status(403).json({ success: false, message: 'No access to this cargo record.' });
    }

    const {
      categoryId,
      description,
      lengthCm,
      widthCm,
      heightCm,
      quantity,
      branchId,
      vehicleId = null,
      status = 'Recorded',
    } = req.body;

    const calc = calculateCargoVolume(lengthCm, widthCm, heightCm, quantity);
    if (!calc.valid) {
      return res.status(400).json({ success: false, message: calc.error });
    }

    await query(
      `UPDATE cargo_records SET
        category_id = $1, description = $2, length_cm = $3, width_cm = $4, height_cm = $5,
        quantity = $6, package_volume_m3 = $7, total_volume_m3 = $8, branch_id = $9,
        vehicle_id = $10, status = $11, updated_at = NOW()
       WHERE id = $12`,
      [
        Number(categoryId),
        description.trim(),
        Number(lengthCm),
        Number(widthCm),
        Number(heightCm),
        Number(quantity),
        calc.packageVolumeM3,
        calc.totalVolumeM3,
        Number(branchId),
        vehicleId ? Number(vehicleId) : null,
        status,
        existing.id,
      ]
    );

    const fetched = await query(
      `SELECT cr.*, cc.name AS category_name, u.full_name AS created_by_name
       FROM cargo_records cr
       JOIN cargo_categories cc ON cc.id = cr.category_id
       LEFT JOIN users u ON u.id = cr.created_by
       WHERE cr.id = $1`,
      [existing.id]
    );

    const record = mapCargoRecord(fetched.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_UPDATED',
      entityType: 'CargoRecord',
      entityId: record.id,
      description: `Updated cargo record ${record.id} (Status: ${record.status}, Volume: ${record.totalVolumeM3.toFixed(2)} m³).`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'cargo',
      title: `Cargo Record Updated: ${record.id}`,
      message: `Status updated to ${record.status} (${record.totalVolumeM3.toFixed(2)} m³).`,
      branchId: record.branchId,
      actorName: req.user.fullName,
    });

    res.json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
}

export async function deleteCargoRecord(req, res, next) {
  try {
    const codeOrId = req.params.id;
    const existingRes = await query(
      `SELECT * FROM cargo_records WHERE record_code = $1 OR id::text = $1`,
      [codeOrId]
    );

    if (existingRes.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Cargo record not found.' });
    }

    const existing = existingRes.rows[0];
    if (!canAccessBranch(req.user, existing.branch_id)) {
      return res.status(403).json({ success: false, message: 'No access to this cargo record.' });
    }

    if (existing.status === 'Assigned') {
      return res.status(409).json({
        success: false,
        message: `Safeguard: Cargo record ${existing.record_code} is currently "Assigned". Change status to "Archived" or "Hold" before deleting.`,
      });
    }

    await query(`DELETE FROM cargo_records WHERE id = $1`, [existing.id]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_DELETED',
      entityType: 'CargoRecord',
      entityId: existing.record_code,
      description: `Deleted cargo record ${existing.record_code} (${existing.description}).`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Cargo record deleted.' });
  } catch (err) {
    next(err);
  }
}
