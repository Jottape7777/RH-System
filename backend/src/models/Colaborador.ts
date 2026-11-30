import { UserRole } from './Usuario';

export type RegimeContratacao = 'CLT' | 'ESTAGIO' | 'PJ';
export type StatusColaborador = 'ATIVO' | 'FERIAS' | 'AFASTADO' | 'DESLIGADO';

export const REGIMES_VALIDOS: RegimeContratacao[] = ['CLT', 'ESTAGIO', 'PJ'];
export const STATUS_COLABORADOR_VALIDOS: StatusColaborador[] = [
  'ATIVO',
  'FERIAS',
  'AFASTADO',
  'DESLIGADO',
];

export interface Colaborador {
  id: number;
  matricula: string;
  nome_completo: string;
  cpf: string;
  email_corporativo: string;
  telefone: string | null;
  data_nascimento: string;
  regime_contratacao: RegimeContratacao;
  pis_pasep: string | null;
  ctps_numero: string | null;
  ctps_serie: string | null;
  recebe_vt: boolean;
  dependentes_irrf: number;
  data_admissao: string;
  data_demissao: string | null;
  salario_atual: number;
  status: StatusColaborador;
  departamento_id: number;
  cargo_id: number;
  gestor_id: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface ColaboradorDetalhado extends Colaborador {
  departamento_nome: string;
  cargo_titulo: string;
  cargo_nivel: string;
  gestor_nome: string | null;
}

export interface CreateColaboradorDTO {
  matricula: string;
  nome_completo: string;
  cpf: string;
  email_corporativo: string;
  telefone?: string | null;
  data_nascimento: string;
  regime_contratacao?: RegimeContratacao;
  pis_pasep?: string | null;
  ctps_numero?: string | null;
  ctps_serie?: string | null;
  recebe_vt?: boolean;
  dependentes_irrf?: number;
  data_admissao: string;
  salario_atual: number;
  departamento_id: number;
  cargo_id: number;
  gestor_id?: number | null;
  role?: UserRole;
  senha_inicial?: string;
}

export interface UpdateColaboradorDTO {
  nome_completo?: string;
  telefone?: string | null;
  pis_pasep?: string | null;
  ctps_numero?: string | null;
  ctps_serie?: string | null;
  recebe_vt?: boolean;
  dependentes_irrf?: number;
  departamento_id?: number;
  gestor_id?: number | null;
}

export interface MovimentacaoColaboradorDTO {
  cargo_novo_id: number;
  salario_novo: number;
  motivo: string;
}

export interface DesligamentoColaboradorDTO {
  data_demissao: string;
}

export interface ListColaboradoresFilter {
  page: number;
  limit: number;
  departamento_id?: number;
  cargo_id?: number;
  status?: StatusColaborador;
  busca?: string;
  gestor_id?: number;
  colaborador_id?: number;
}

export interface PaginatedColaboradores {
  items: ColaboradorDetalhado[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface HistoricoMovimentacaoDetalhado {
  id: number;
  colaborador_id: number;
  cargo_anterior_id: number;
  cargo_anterior_titulo: string;
  cargo_novo_id: number;
  cargo_novo_titulo: string;
  salario_anterior: number;
  salario_novo: number;
  motivo: string;
  data_alteracao: Date;
  registrado_por: number;
  registrado_por_nome: string;
}