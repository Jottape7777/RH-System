import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { USER_ROLES_VALIDAS } from '../models/Usuario';
import { AuthService } from '../services/AuthService';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const { nome, email, senha, role, colaborador_id } = req.body ?? {};

    if (typeof nome !== 'string' || nome.trim().length < 3) {
      throw new AppError('Informe o nome com no mínimo 3 caracteres.', 400);
    }
    if (typeof email !== 'string' || !email.includes('@')) {
      throw new AppError('Informe um e-mail válido.', 400);
    }
    if (typeof senha !== 'string' || senha.trim().length < 6) {
      throw new AppError('A senha deve ter no mínimo 6 caracteres.', 400);
    }
    if (role !== undefined && !USER_ROLES_VALIDAS.includes(role)) {
      throw new AppError(`Role inválida. Valores aceitos: ${USER_ROLES_VALIDAS.join(', ')}.`, 400);
    }
    if (
      colaborador_id !== undefined &&
      colaborador_id !== null &&
      (!Number.isInteger(colaborador_id) || colaborador_id <= 0)
    ) {
      throw new AppError('colaborador_id inválido.', 400);
    }

    const data = await this.authService.register(
      { nome, email, senha, role, colaborador_id },
      req.user
    );

    res.status(201).json({ status: 'ok', data });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const { email, senha } = req.body ?? {};

    if (typeof email !== 'string' || !email.includes('@')) {
      throw new AppError('Informe um e-mail válido.', 400);
    }
    if (typeof senha !== 'string' || senha.trim().length < 6) {
      throw new AppError('A senha deve ter no mínimo 6 caracteres.', 400);
    }

    const data = await this.authService.login({ email, senha });
    res.status(200).json({ status: 'ok', data });
  };

  me = async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({ status: 'ok', data: req.user });
  };
}