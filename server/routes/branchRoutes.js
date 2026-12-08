import { Router } from 'express';
import {
  listBranches,
  createBranch,
  updateBranch,
  toggleBranchStatus,
  deleteBranch,
} from '../controllers/branchController.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, ROLES } from '../middleware/authorize.js';

const router = Router();

router.use(authenticate);
router.get('/', listBranches);
router.post('/', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER), createBranch);
router.put('/:id', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER), updateBranch);
router.patch('/:id/toggle-status', authorizeRoles(ROLES.ADMIN, ROLES.LOGISTICS_MANAGER), toggleBranchStatus);
router.delete('/:id', authorizeRoles(ROLES.ADMIN), deleteBranch);

export default router;
