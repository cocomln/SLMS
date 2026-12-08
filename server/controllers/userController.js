import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../config/db.js';
import { ROLES } from '../middleware/authorize.js';
import { logAudit } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';

export async function listRoles(_req, res, next) {
  try {
    const result = await query(`SELECT id, name, description FROM roles ORDER BY id ASC`);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(_req, res, next) {
  try {
    const usersRes = await query(
      `SELECT u.id, u.full_name, u.email, u.department, u.status, u.last_login_at, u.created_at, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       ORDER BY u.id ASC`
    );

    const accessRes = await query(`SELECT user_id, branch_id FROM user_branch_access`);
    const branchMap = {};
    accessRes.rows.forEach((row) => {
      if (!branchMap[row.user_id]) branchMap[row.user_id] = [];
      branchMap[row.user_id].push(row.branch_id);
    });

    const data = usersRes.rows.map((u) => ({
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      department: u.department,
      status: u.status,
      role: u.role,
      branchIds: branchMap[u.id] || [],
      lastLoginAt: u.last_login_at,
      createdAt: u.created_at,
    }));

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const {
      fullName,
      email,
      password,
      role,
      status = 'Active',
      department = 'Logistics Operations',
      branchIds = [],
    } = req.body;

    if (!fullName || !email || !password || password.length < 6 || !role) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, role, and password (min 6 chars) are required.',
      });
    }

    const roleRes = await query(`SELECT id FROM roles WHERE name = $1`, [role]);
    if (roleRes.rowCount === 0) {
      return res.status(400).json({ success: false, message: 'Invalid role selected.' });
    }
    const roleId = roleRes.rows[0].id;
    const passwordHash = await bcrypt.hash(password, 10);

    const createdUser = await withTransaction(async (client) => {
      const uRes = await client.query(
        `INSERT INTO users (role_id, full_name, email, password_hash, department, status)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, full_name, email, department, status, created_at`,
        [roleId, fullName.trim(), email.trim().toLowerCase(), passwordHash, department.trim(), status]
      );
      const user = uRes.rows[0];

      const effectiveBranches =
        role === ROLES.ADMIN
          ? (await client.query(`SELECT id FROM branches`)).rows.map((b) => b.id)
          : branchIds;

      for (const bId of effectiveBranches) {
        await client.query(
          `INSERT INTO user_branch_access (user_id, branch_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [user.id, Number(bId)]
        );
      }

      return { ...user, role, branchIds: effectiveBranches.map(Number) };
    });

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'RECORD_CREATED',
      entityType: 'User',
      entityId: `USR-${createdUser.id}`,
      description: `Created user ${createdUser.full_name} with role ${role}.`,
      ipAddress: req.ip,
    });

    await createNotification({
      type: 'permission',
      title: `New User Account: ${createdUser.full_name}`,
      message: `Assigned role ${role} across ${createdUser.branchIds.length} branch(es).`,
      actorName: req.user.fullName,
    });

    res.status(201).json({
      success: true,
      data: {
        id: createdUser.id,
        fullName: createdUser.full_name,
        email: createdUser.email,
        department: createdUser.department,
        status: createdUser.status,
        role: createdUser.role,
        branchIds: createdUser.branchIds,
        createdAt: createdUser.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    const {
      fullName,
      email,
      password,
      role,
      status = 'Active',
      department = 'Logistics Operations',
      branchIds = [],
    } = req.body;

    if (!fullName || !email || !role) {
      return res.status(400).json({ success: false, message: 'Full name, email, and role are required.' });
    }

    const existingRes = await query(
      `SELECT u.*, r.name AS role_name FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
      [id]
    );
    if (existingRes.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const roleRes = await query(`SELECT id FROM roles WHERE name = $1`, [role]);
    if (roleRes.rowCount === 0) {
      return res.status(400).json({ success: false, message: 'Invalid role selected.' });
    }
    const roleId = roleRes.rows[0].id;
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;

    const updated = await withTransaction(async (client) => {
      if (passwordHash) {
        await client.query(
          `UPDATE users SET role_id = $1, full_name = $2, email = $3, password_hash = $4, department = $5, status = $6, updated_at = NOW() WHERE id = $7`,
          [roleId, fullName.trim(), email.trim().toLowerCase(), passwordHash, department.trim(), status, id]
        );
      } else {
        await client.query(
          `UPDATE users SET role_id = $1, full_name = $2, email = $3, department = $4, status = $5, updated_at = NOW() WHERE id = $6`,
          [roleId, fullName.trim(), email.trim().toLowerCase(), department.trim(), status, id]
        );
      }

      await client.query(`DELETE FROM user_branch_access WHERE user_id = $1`, [id]);

      const effectiveBranches =
        role === ROLES.ADMIN
          ? (await client.query(`SELECT id FROM branches`)).rows.map((b) => b.id)
          : branchIds;

      for (const bId of effectiveBranches) {
        await client.query(
          `INSERT INTO user_branch_access (user_id, branch_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [id, Number(bId)]
        );
      }

      return {
        id,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        department: department.trim(),
        status,
        role,
        branchIds: effectiveBranches.map(Number),
      };
    });

    const permissionChanged =
      existingRes.rows[0].role_name !== role || existingRes.rows[0].status !== status;

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: permissionChanged ? 'PERMISSION_CHANGED' : 'RECORD_UPDATED',
      entityType: 'User',
      entityId: `USR-${id}`,
      description: `Updated user ${updated.fullName} (Role: ${updated.role}, Status: ${updated.status}).`,
      ipAddress: req.ip,
    });

    if (permissionChanged) {
      await createNotification({
        type: 'permission',
        title: `Permissions Updated: ${updated.fullName}`,
        message: `Role set to ${updated.role}, Status: ${updated.status}.`,
        actorName: req.user.fullName,
      });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}
