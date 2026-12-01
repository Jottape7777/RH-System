export type UserRole = 'ADMIN_RH' | 'GESTOR' | 'COLABORADOR';

export interface UsuarioSessao {
  id: number;
  colaboradorId: number | null;
  nome: string;
  email: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  usuario: UsuarioSessao;
}

export interface ApiSuccessResponse<T> {
  status: 'ok';
  data: T;
  message?: string;
}