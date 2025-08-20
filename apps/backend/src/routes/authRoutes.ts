import { Router } from 'express';

import { authController } from '../controllers/authController';
import { authenticateToken } from '../middlewares/auth.middleware';

const router = Router();

router.post('/register', (req, res, next) => authController.register(req, res, next));
router.post('/login', (req, res, next) => authController.login(req, res, next));
router.post('/refresh', (req, res, next) => authController.refreshToken(req, res, next));
router.post('/logout', authenticateToken, (req, res, next) => authController.logout(req, res, next));

router.get('/profile', authenticateToken, (req, res, next) => authController.getProfile(req, res, next));
router.put('/profile', authenticateToken, (req, res, next) => authController.updateProfile(req, res, next));
router.post('/change-password', authenticateToken, (req, res, next) => authController.changePassword(req, res, next));
router.delete('/account', authenticateToken, (req, res, next) => authController.deleteAccount(req, res, next));

export default router;