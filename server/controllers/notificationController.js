import { query } from '../config/db.js';
import { createNotification } from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';

export async function listNotifications(_req, res, next) {
  try {
    const result = await query(
      `SELECT id, type, title, message, branch_id AS "branchId", actor_name AS actor, is_read AS "isRead", created_at AS "createdAt"
       FROM notifications ORDER BY created_at DESC LIMIT 100`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const id = Number(req.params.id);
    await query(`UPDATE notifications SET is_read = TRUE WHERE id = $1`, [id]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(_req, res, next) {
  try {
    await query(`UPDATE notifications SET is_read = TRUE WHERE is_read = FALSE`);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function sendAdminBroadcast(req, res, next) {
  try {
    const { title, message } = req.body;
    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required.' });
    }

    const notification = await createNotification({
      type: 'admin',
      title: title.trim(),
      message: message.trim(),
      actorName: req.user.fullName,
    });

    await logAudit({
      userId: req.user.id,
      performedBy: req.user.fullName,
      roleName: req.user.role,
      action: 'ADMIN_MESSAGE',
      entityType: 'Notification',
      entityId: `MSG-${notification.id}`,
      description: `Sent administrative broadcast: "${notification.title}".`,
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: notification });
  } catch (err) {
    next(err);
  }
}
