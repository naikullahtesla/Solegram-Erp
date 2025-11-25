import { Router } from 'express';
import { login, register, getCurrentUser, updateUser } from './controller';
import { authenticate, requireRole } from '../../shared/middleware/authenticate';

const router = Router();

router.post('/login', login);
router.post('/register', authenticate, requireRole('MASTER'), register);
router.get('/me', authenticate, getCurrentUser);
router.put('/me', authenticate, updateUser);

export default router;


