import { Router } from 'express';
import {
  listCargoCategories,
  listCargoRecords,
  createCargoRecord,
  updateCargoRecord,
  deleteCargoRecord,
} from '../controllers/cargoController.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, ROLES } from '../middleware/authorize.js';

const router = Router();

router.use(authenticate);
router.get('/categories', listCargoCategories);
router.get('/', listCargoRecords);
router.post('/', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER, ROLES.INVENTORY_MANAGER), createCargoRecord);
router.put('/:id', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER, ROLES.INVENTORY_MANAGER), updateCargoRecord);
router.delete('/:id', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER, ROLES.INVENTORY_MANAGER), deleteCargoRecord);

export default router;
