import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import {
  AuthTokenPayload,
  LoginDTO,
  RegisterUsuarioDTO,
  UserRole,
} from '../models/Usuario';
import { AuthRepository } from '../repositories/AuthRepository';

export class AuthService {
  constructor(private readonly authRepository: AuthRepository) {}

  async register(data: RegisterUsuarioDTO, requester?: AuthTokenPayload) {
    const totalUsers = await this.authRepository.countUsers();
    const isFirstUser = totalUsers === 0;

    if (!isFirstUser && requester?.role !== 'ADMIN_RH') {
      throw new AppError(
        'Acesso negado: apenas administradores do RH podem cadastrar novos usuários.',
        403
      );
    }

    const role: UserRole = isFirstUser ? 'ADMIN_RH' : (data.role ?? 'COLABORADOR');
    const colaboradorId = data.colaborador_id ?? null;

    if ((role === 'GESTOR' || role === 'COLABORADOR') && !colaboradorId) {
      throw new AppError(
        `Perfis ${role} exigem vínculo com um colaborador_id ativo.`,
        400
      );
    }

    if (colaboradorId !== null) {
      const ativo = await this.authRepository.isColaboradorAtivo(colaboradorId);
      if (!ativo) {
        throw new AppError('Colaborador informado não existe ou está desligado.', 422);
      }
    }

    const emailNormalized = data.email.trim().toLowerCase();
    const nomeNormalized = data.nome.trim();
    const senhaHash = await bcrypt.hash(data.senha, 10);

    const id = await this.authRepository.create({
      nome: nomeNormalized,
      email: emailNormalized,
      senha_hash: senhaHash,
      role,
      colaborador_id: colaboradorId,
    });

    return {
      id,
      colaboradorId,
      nome: nomeNormalized,
      email: emailNormalized,
      role,
      primeiroAdmin: isFirstUser,
    };
  }

  async login({ email, senha }: LoginDTO) {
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
        nome: usuario.nome,
        email: usuario.email,
        role: usuario.role,
      },
    };
  }
}