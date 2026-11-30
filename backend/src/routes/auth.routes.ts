import { Router } from 'express';
import { AuthRepository } from '../repositories/AuthRepository';
import { AuthService } from '../services/AuthService';
import { AuthController } from '../controllers/AuthController';
import { ensureAuthenticated } from '../middlewares/authMiddleware';

const authRoutes = Router();

const authRepository = new AuthRepository();
const authService = new AuthService(authRepository);
const authController = new AuthController(authService);

authRoutes.post('/register', authController.register);
authRoutes.post('/login', authController.login);
authRoutes.get('/me', ensureAuthenticated, authController.me);

export { authRoutes };