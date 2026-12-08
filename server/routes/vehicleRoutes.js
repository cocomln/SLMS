import { Router } from 'express';
import {
  listVehicles,
  listMaintenanceRecords,
  createVehicle,
  updateVehicle,
  toggleVehicleActive,
  deleteVehicle,
} from '../controllers/vehicleController.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, ROLES } from '../middleware/authorize.js';

const router = Router();

router.use(authenticate);
router.get('/', listVehicles);
router.get('/maintenance', listMaintenanceRecords);
router.post('/', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER), createVehicle);
router.put('/:id', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER), updateVehicle);
router.patch('/:id/toggle-active', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER), toggleVehicleActive);
router.delete('/:id', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER), deleteVehicle);

export default router;
