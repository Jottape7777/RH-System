import { Router } from 'express';
import { AuthRepository } from '../repositories/AuthRepository';
import { AuthService } from '../services/AuthService';
import { AuthController } from '../controllers/AuthController';
import { ensureAuthenticated, optionalAuthenticated } from '../middlewares/authMiddleware';

const authRoutes = Router();

const authRepository = new AuthRepository();
const authService = new AuthService(authRepository);
const authController = new AuthController(authService);

authRoutes.post('/register', optionalAuthenticated, authController.register);
authRoutes.post('/login', authController.login);
authRoutes.get('/me', ensureAuthenticated, authController.me);

export { authRoutes };