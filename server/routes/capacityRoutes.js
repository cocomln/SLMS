import { Router } from 'express';
import { getCapacitySummaries } from '../controllers/capacityController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);
router.get('/', getCapacitySummaries);

export default router;
