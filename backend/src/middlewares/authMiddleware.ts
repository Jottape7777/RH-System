import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { AuthTokenPayload, UserRole } from '../models/Usuario';

function parseBearerToken(authHeader: string): AuthTokenPayload {
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Formato do token inválido. Utilize: Bearer <token>.', 401);
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    return {
      userId: decoded.userId,
      colaboradorId: decoded.colaboradorId,
      role: decoded.role,
    };
  } catch {
    throw new AppError('Token inválido ou expirado.', 401);
  }
}

export const ensureAuthenticated: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    throw new AppError('Token de autenticação não fornecido.', 401);
  }

  req.user = parseBearerToken(authHeader);
  next();
};

export const optionalAuthenticated: RequestHandler = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    req.user = parseBearerToken(authHeader);
  }
  next();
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