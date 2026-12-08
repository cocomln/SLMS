import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/db.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authentication token required.' });
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.jwt.secret);

    const userRes = await query(
      `SELECT u.id, u.full_name, u.email, u.department, u.status, r.name AS role
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (userRes.rowCount === 0) {
      return res.status(401).json({ success: false, message: 'User account not found.' });
    }

    const user = userRes.rows[0];
    if (user.status !== 'Active') {
      return res.status(403).json({ success: false, message: 'User account is deactivated.' });
    }

    const branchAccessRes = await query(
      `SELECT branch_id FROM user_branch_access WHERE user_id = $1`,
      [user.id]
    );

    req.user = {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      department: user.department,
      status: user.status,
      role: user.role,
      branchIds: branchAccessRes.rows.map((r) => r.branch_id),
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: 'Invalid or expired session token.' });
    }
    next(err);
  }
}
