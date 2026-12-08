import { Router } from 'express';
import { recordReportExport } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.post('/log-export', recordReportExport);

export default router;
