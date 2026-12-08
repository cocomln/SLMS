import { Router } from 'express';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  sendAdminBroadcast,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, ROLES } from '../middleware/authorize.js';

const router = Router();

router.use(authenticate);
router.get('/', listNotifications);
router.patch('/:id/read', markNotificationRead);
router.patch('/read-all', markAllNotificationsRead);
router.post('/broadcast', authorizeRoles(ROLES.ADMIN), sendAdminBroadcast);

export default router;
