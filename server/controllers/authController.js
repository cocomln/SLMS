import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { logAudit } from '../services/auditService.js';

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const result = await query(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.department, u.status, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE LOWER(u.email) = $1`,
      [normalizedEmail]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email address or password.' });
    }

    const userRow = result.rows[0];
    if (userRow.status !== 'Active') {
      return res.status(403).json({
        success: false,
        message: 'This user account is deactivated. Contact an Administrator.',
      });
    }

    const validPassword = await bcrypt.compare(password, userRow.password_hash);
    if (!validPassword) {
      return res.status(401).json({ success: false, message: 'Invalid email address or password.' });
    }

    await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [userRow.id]);

    const branchRes = await query(
      `SELECT branch_id FROM user_branch_access WHERE user_id = $1`,
      [userRow.id]
    );

    const branchIds = branchRes.rows.map((b) => b.branch_id);

    const token = jwt.sign(
      { userId: userRow.id, role: userRow.role, email: userRow.email },
      env.jwt.secret,
      { expiresIn: env.jwt.expiresIn }
    );

    await logAudit({
      userId: userRow.id,
      performedBy: userRow.full_name,
      roleName: userRow.role,
      action: 'USER_LOGIN',
      entityType: 'Auth',
      entityId: `USR-${userRow.id}`,
      description: `${userRow.role} ${userRow.full_name} signed in.`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      token,
      user: {
        id: userRow.id,
        fullName: userRow.full_name,
        email: userRow.email,
        department: userRow.department,
        role: userRow.role,
        branchIds,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getProfile(req, res) {
  res.json({ success: true, user: req.user });
}

export async function logout(req, res) {
  await logAudit({
    userId: req.user.id,
    performedBy: req.user.fullName,
    roleName: req.user.role,
    action: 'USER_LOGOUT',
    entityType: 'Auth',
    entityId: `USR-${req.user.id}`,
    description: `${req.user.fullName} signed out.`,
    ipAddress: req.ip,
  });
  res.json({ success: true, message: 'Signed out successfully.' });
}
