import { Router } from 'express';
import { register, login, getCurrentUser, logout } from './auth.controller';
import { authRateLimiter } from '../../middleware/rateLimiter';
import { authenticateToken } from '../../middleware/auth';

const router = Router();

router.post('/register', authRateLimiter, register);
router.post('/login', authRateLimiter, login);
router.post('/logout', logout);
router.get('/me', authenticateToken, getCurrentUser);

export default router;
