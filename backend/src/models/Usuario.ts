export type UserRole = 'ADMIN_RH' | 'GESTOR' | 'COLABORADOR';

export const USER_ROLES_VALIDAS: UserRole[] = ['ADMIN_RH', 'GESTOR', 'COLABORADOR'];

export interface UsuarioAuthData {
  id: number;
  colaborador_id: number | null;
  nome: string;
  email: string;
  senha_hash: string;
  role: UserRole;
  ativo: boolean;
  colaborador_status: 'ATIVO' | 'FERIAS' | 'AFASTADO' | 'DESLIGADO' | null;
}

export interface AuthTokenPayload {
  userId: number;
  colaboradorId: number | null;
  role: UserRole;
}

export interface RegisterUsuarioDTO {
  nome: string;
  email: string;
  senha: string;
  role?: UserRole;
  colaborador_id?: number | null;
}

export interface LoginDTO {
  email: string;
  senha: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
    }
  }
}