import { Router } from 'express';
import { listRoles, listUsers, createUser, updateUser } from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, ROLES } from '../middleware/authorize.js';

const router = Router();

router.use(authenticate);
router.use(authorizeRoles(ROLES.ADMIN));
router.get('/roles', listRoles);
router.get('/', listUsers);
router.post('/', createUser);
router.put('/:id', updateUser);

export default router;
