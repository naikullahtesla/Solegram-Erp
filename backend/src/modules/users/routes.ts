import { Router } from 'express';
import {
  createUser,
  listUsers,
  updateUserDetails,
  updateUserPermissions,
} from './controller';
import { authenticate, requireRole } from '../../shared/middleware/authenticate';

const router = Router();

router.use(authenticate, requireRole('MASTER'));

router.get('/', listUsers);
router.post('/', createUser);
router.put('/:id', updateUserDetails);
router.patch('/:id/permissions', updateUserPermissions);

export default router;


