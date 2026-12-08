import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, getProfile, logout } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please wait and try again.' },
});

router.post('/login', loginLimiter, login);
router.get('/me', authenticate, getProfile);
router.post('/logout', authenticate, logout);

export default router;
