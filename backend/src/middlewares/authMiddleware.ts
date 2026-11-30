import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { AuthTokenPayload, UserRole } from '../models/Usuario';

export const ensureAuthenticated: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    throw new AppError('Token de autenticação não fornecido.', 401);
  }

  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Formato do token inválido. Utilize: Bearer <token>.', 401);
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    req.user = {
      userId: decoded.userId,
      colaboradorId: decoded.colaboradorId,
      role: decoded.role,
    };
    next();
  } catch {
    throw new AppError('Token inválido ou expirado.', 401);
  }
};

export function authorizeRoles(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      throw new AppError('Usuário não autenticado.', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError('Acesso negado: seu perfil não possui permissão para esta ação.', 403);
    }

    next();
  };
}