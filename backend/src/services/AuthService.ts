import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { AuthRepository } from '../repositories/AuthRepository';
import { AuthTokenPayload, UserRole } from '../models/Usuario';

interface LoginInput {
  email: string;
  senha: string;
}

interface RegisterInput {
  nome_completo: string;
  cpf: string;
  email: string;
  senha: string;
  role?: UserRole;
  departamento_id?: number;
  cargo_id?: number;
  salario_atual?: number;
}

interface LoginOutput {
  token: string;
  usuario: {
    id: number;
    colaboradorId: number;
    nome: string;
    email: string;
    role: UserRole;
  };
}

export class AuthService {
  constructor(private readonly authRepository: AuthRepository) {}

  async register(input: RegisterInput): Promise<{ id: number; colaboradorId: number; email: string; role: UserRole }> {
    const email = input.email.trim().toLowerCase();
    const cpf = input.cpf.replace(/\D/g, '');
    const role: UserRole = input.role ?? 'ADMIN_RH';
    const senhaHash = await bcrypt.hash(input.senha, 10);
    const matricula = `USR-${Date.now().toString().slice(-6)}`;

    const created = await this.authRepository.createUserWithColaborador({
      matricula,
      nome_completo: input.nome_completo.trim(),
      cpf,
      email,
      senha_hash: senhaHash,
      role,
      departamento_id: input.departamento_id ?? 1,
      cargo_id: input.cargo_id ?? 1,
      salario_atual: input.salario_atual ?? 9000.0,
    });

    return {
      id: created.userId,
      colaboradorId: created.colaboradorId,
      email,
      role,
    };
  }

  async login({ email, senha }: LoginInput): Promise<LoginOutput> {
    const normalizedEmail = email.trim().toLowerCase();
    const usuario = await this.authRepository.findByEmail(normalizedEmail);

    if (!usuario) {
      throw new AppError('E-mail ou senha inválidos.', 401);
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);
    if (!senhaValida) {
      throw new AppError('E-mail ou senha inválidos.', 401);
    }

    if (!usuario.ativo || usuario.colaborador_status === 'DESLIGADO') {
      throw new AppError('Acesso bloqueado: usuário inativo ou colaborador desligado.', 403);
    }

    const payload: AuthTokenPayload = {
      userId: usuario.id,
      colaboradorId: usuario.colaborador_id,
      role: usuario.role,
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });

    await this.authRepository.updateLastLogin(usuario.id);

    return {
      token,
      usuario: {
        id: usuario.id,
        colaboradorId: usuario.colaborador_id,
        nome: usuario.nome_completo,
        email: usuario.email,
        role: usuario.role,
      },
    };
  }
}