import { Router } from 'express';
import { listAuditLogs, getSettings, updateSettings } from '../controllers/auditController.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, ROLES } from '../middleware/authorize.js';

const router = Router();

router.use(authenticate);
router.get('/audit-logs', authorizeRoles(ROLES.ADMIN), listAuditLogs);
router.get('/settings', getSettings);
router.put('/settings', authorizeRoles(ROLES.ADMIN), updateSettings);

export default router;
