import type { UserRole } from './auth';

export type PageKey = 'dashboard' | 'estrutura' | 'colaboradores' | 'ferias' | 'folha';

export type NivelCargo = 'JUNIOR' | 'PLENO' | 'SENIOR' | 'GESTAO';
export type RegimeContratacao = 'CLT' | 'ESTAGIO' | 'PJ';
export type StatusColaborador = 'ATIVO' | 'FERIAS' | 'AFASTADO' | 'DESLIGADO';
export type TipoAusencia = 'FERIAS' | 'ATESTADO' | 'LICENCA';
export type StatusAusencia = 'PENDENTE' | 'APROVADO' | 'REJEITADO';
export type StatusFolha = 'RASCUNHO' | 'FECHADA' | 'PAGA';

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Departamento {
  id: number;
  nome: string;
  centro_custo: string;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Cargo {
  id: number;
  titulo: string;
  nivel: NivelCargo;
  salario_base: number;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ColaboradorDetalhado {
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
  departamento_nome: string;
  cargo_titulo: string;
  cargo_nivel: NivelCargo;
  gestor_nome: string | null;
  role?: UserRole;
}

export interface HistoricoMovimentacao {
  id: number;
  colaborador_id: number;
  cargo_anterior_id: number;
  cargo_anterior_titulo: string;
  cargo_novo_id: number;
  cargo_novo_titulo: string;
  salario_anterior: number;
  salario_novo: number;
  motivo: string;
  data_alteracao: string;
  registrado_por: number;
  registrado_por_nome: string;
}

export interface FeriasAusenciaDetalhada {
  id: number;
  colaborador_id: number;
  tipo: TipoAusencia;
  data_inicio: string;
  data_fim: string;
  status: StatusAusencia;
  observacao: string | null;
  aprovado_por: number | null;
  colaborador_nome: string;
  colaborador_matricula: string;
  departamento_nome: string;
  aprovador_nome: string | null;
  created_at: string;
}

export interface FolhaPagamentoDetalhada {
  id: number;
  colaborador_id: number;
  competencia: string;
  salario_bruto: number;
  adicionais: number;
  desconto_inss: number;
  desconto_irrf: number;
  desconto_vt: number;
  outros_descontos: number;
  fgts_empresa: number;
  salario_liquido: number;
  status: StatusFolha;
  data_pagamento: string | null;
  colaborador_nome: string;
  colaborador_matricula: string;
  colaborador_cpf: string;
  regime_contratacao: RegimeContratacao;
  departamento_nome: string;
  cargo_titulo: string;
}