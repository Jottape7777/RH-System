import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { AuthService } from '../services/AuthService';
import { UserRole } from '../models/Usuario';

const ROLES_VALIDAS: UserRole[] = ['ADMIN_RH', 'GESTOR', 'COLABORADOR'];

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const { nome_completo, cpf, email, senha, role, departamento_id, cargo_id, salario_atual } = req.body ?? {};

    if (typeof nome_completo !== 'string' || nome_completo.trim().length < 3) {
      throw new AppError('Informe o nome_completo com no mínimo 3 caracteres.', 400);
    }

    const cpfLimpo = typeof cpf === 'string' ? cpf.replace(/\D/g, '') : '';
    if (cpfLimpo.length !== 11) {
      throw new AppError('Informe um CPF válido com 11 dígitos.', 400);
    }

    if (typeof email !== 'string' || !email.includes('@')) {
      throw new AppError('Informe um e-mail válido.', 400);
    }

    if (typeof senha !== 'string' || senha.trim().length < 6) {
      throw new AppError('A senha deve ter no mínimo 6 caracteres.', 400);
    }

    if (role !== undefined && !ROLES_VALIDAS.includes(role)) {
      throw new AppError(`Role inválida. Use: ${ROLES_VALIDAS.join(', ')}.`, 400);
    }

    const result = await this.authService.register({
      nome_completo,
      cpf: cpfLimpo,
      email,
      senha,
      role,
      departamento_id,
      cargo_id,
      salario_atual,
    });

    res.status(201).json({
      status: 'ok',
      data: result,
    });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const { email, senha } = req.body ?? {};

    if (typeof email !== 'string' || !email.includes('@')) {
      throw new AppError('Informe um e-mail válido.', 400);
    }

    if (typeof senha !== 'string' || senha.trim().length < 6) {
      throw new AppError('A senha deve ter no mínimo 6 caracteres.', 400);
    }

    const result = await this.authService.login({ email, senha });

    res.status(200).json({
      status: 'ok',
      data: result,
    });
  };

  me = async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({
      status: 'ok',
      data: req.user,
    });
  };
}