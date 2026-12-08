import { query } from '../config/db.js';
import { ROLES, canAccessBranch } from '../middleware/authorize.js';
import { logAudit } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

function mapBranch(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    city: row.city,
    state: row.state,
    address: row.address,
    managerName: row.manager_name,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    declaredCapacityM3: Number(row.declared_capacity_m3),
    status: row.status,
    createdAt: row.created_at,
  };
}

export async function listBranches(req, res, next) {
  try {
    const isAdmin = req.user.role === ROLES.ADMIN;
    let result;
    if (isAdmin) {
      result = await query(`SELECT * FROM branches ORDER BY id ASC`);
    } else if (req.user.branchIds.length === 0) {
      return res.json({ success: true, data: [] });
    } else {
      result = await query(`SELECT * FROM branches WHERE id = ANY($1::int[]) ORDER BY id ASC`, [
        req.user.branchIds,
      ]);
    }

    res.json({ success: true, data: result.rows.map(mapBranch) });
  } catch (err) {
    next(err);
  }
}

export async function createBranch(req, res, next) {
  try {
    const {
      code,
      name,
      city,
      state = '',
      address = '',
      managerName = '',
      contactPhone = '',
      contactEmail = '',
      declaredCapacityM3,
      status = 'Active',
    } = req.body;

    if (!code || !name || !city || Number(declaredCapacityM3) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Code, name, city, and positive declared capacity (m³) are required.',
      });
    }

    const result = await query(
      `INSERT INTO branches
        (code, name, city, state, address, manager_name, contact_phone, contact_email, declared_capacity_m3, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        code.trim().toUpperCase(),
        name.trim(),
        city.trim(),
        state.trim(),
        address.trim(),
        managerName.trim(),
        contactPhone.trim(),
        contactEmail.trim(),
        Number(declaredCapacityM3),
        status === 'Inactive' ? 'Inactive' : 'Active',
      ]
    );

    const branch = mapBranch(result.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_CREATED',
      entityType: 'Branch',
      entityId: branch.code,
      description: `Created branch ${branch.name} (${branch.code}).`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'branch',
      title: `Branch Created: ${branch.code}`,
      message: `${branch.name} registered with ${branch.declaredCapacityM3} m³ declared capacity.`,
      branchId: branch.id,
      actorName: req.user.fullName,
    });

    res.status(201).json({ success: true, data: branch });
  } catch (err) {
    next(err);
  }
}

export async function updateBranch(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!canAccessBranch(req.user, id)) {
      return res.status(403).json({ success: false, message: 'No access to this branch.' });
    }

    const {
      code,
      name,
      city,
      state = '',
      address = '',
      managerName = '',
      contactPhone = '',
      contactEmail = '',
      declaredCapacityM3,
      status = 'Active',
    } = req.body;

    if (!code || !name || !city || Number(declaredCapacityM3) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Code, name, city, and positive declared capacity (m³) are required.',
      });
    }

    const result = await query(
      `UPDATE branches SET
        code = $1, name = $2, city = $3, state = $4, address = $5,
        manager_name = $6, contact_phone = $7, contact_email = $8,
        declared_capacity_m3 = $9, status = $10, updated_at = NOW()
       WHERE id = $11
       RETURNING *`,
      [
        code.trim().toUpperCase(),
        name.trim(),
        city.trim(),
        state.trim(),
        address.trim(),
        managerName.trim(),
        contactPhone.trim(),
        contactEmail.trim(),
        Number(declaredCapacityM3),
        status === 'Inactive' ? 'Inactive' : 'Active',
        id,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const branch = mapBranch(result.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_UPDATED',
      entityType: 'Branch',
      entityId: branch.code,
      description: `Updated branch ${branch.name} (${branch.code}).`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'branch',
      title: `Branch Updated: ${branch.code}`,
      message: `${branch.name} administrative details were updated.`,
      branchId: branch.id,
      actorName: req.user.fullName,
    });

    res.json({ success: true, data: branch });
  } catch (err) {
    next(err);
  }
}

export async function toggleBranchStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!canAccessBranch(req.user, id)) {
      return res.status(403).json({ success: false, message: 'No access to this branch.' });
    }

    const existing = await query(`SELECT * FROM branches WHERE id = $1`, [id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const nextStatus = existing.rows[0].status === 'Active' ? 'Inactive' : 'Active';
    const result = await query(
      `UPDATE branches SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [nextStatus, id]
    );

    const branch = mapBranch(result.rows[0]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_UPDATED',
      entityType: 'Branch',
      entityId: branch.code,
      description: `Changed branch ${branch.code} status to ${branch.status}.`,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: branch });
  } catch (err) {
    next(err);
  }
}

export async function deleteBranch(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await query(`SELECT * FROM branches WHERE id = $1`, [id]);
    if (existing.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const vCountRes = await query(`SELECT COUNT(*)::int AS count FROM vehicles WHERE branch_id = $1`, [id]);
    const cCountRes = await query(
      `SELECT COUNT(*)::int AS count FROM cargo_records WHERE branch_id = $1 AND status <> 'Archived'`,
      [id]
    );

    if (vCountRes.rows[0].count > 0 || cCountRes.rows[0].count > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete ${existing.rows[0].name}: ${vCountRes.rows[0].count} vehicle(s) and ${cCountRes.rows[0].count} active cargo record(s) are linked. Deactivate the branch instead.`,
      });
    }

    await query(`DELETE FROM branches WHERE id = $1`, [id]);

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_DELETED',
      entityType: 'Branch',
      entityId: existing.rows[0].code,
      description: `Deleted branch ${existing.rows[0].name} (${existing.rows[0].code}).`,
      ipAddress: req.ip,
    });

    res.json({ success: true, message: 'Branch deleted.' });
  } catch (err) {
    next(err);
  }
}
