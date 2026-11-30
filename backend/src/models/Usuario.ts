export type UserRole = 'ADMIN_RH' | 'GESTOR' | 'COLABORADOR';

export interface UsuarioAuthData {
  id: number;
  colaborador_id: number;
  email: string;
  senha_hash: string;
  role: UserRole;
  ativo: boolean;
  nome_completo: string;
  colaborador_status: 'ATIVO' | 'FERIAS' | 'AFASTADO' | 'DESLIGADO';
}

export interface AuthTokenPayload {
  userId: number;
  colaboradorId: number;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
    }
  }
}