import { query } from '../config/db.js';

let ioInstance = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export async function createNotification({
  type,
  title,
  message,
  branchId = null,
  actorName = 'System',
}) {
  const result = await query(
    `INSERT INTO notifications (type, title, message, branch_id, actor_name)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, type, title, message, branch_id AS "branchId", actor_name AS actor, is_read AS "isRead", created_at AS "createdAt"`,
    [type, title, message, branchId, actorName]
  );

  const notification = result.rows[0];
  if (ioInstance && notification) {
    ioInstance.emit('notification:new', notification);
  }

  return notification;
}
