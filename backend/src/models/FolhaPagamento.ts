import { RegimeContratacao, StatusColaborador } from './Colaborador';

export type StatusFolha = 'RASCUNHO' | 'FECHADA' | 'PAGA';
export type TipoTributo = 'SALARIO_MINIMO' | 'INSS' | 'IRRF' | 'FGTS' | 'VT';

export const STATUS_FOLHA_VALIDOS: StatusFolha[] = ['RASCUNHO', 'FECHADA', 'PAGA'];

export interface RegraTributaria {
  id: number;
  tipo: TipoTributo;
  ano_vigencia: number;
  faixa_ordem: number;
  valor_de: number;
  valor_ate: number | null;
  aliquota: number;
  parcela_deduzir: number;
  deducao_dependente: number;
  ativo: boolean;
}

export interface FolhaPagamento {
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
  data_pagamento: string | Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface FolhaPagamentoDetalhada extends FolhaPagamento {
  colaborador_nome: string;
  colaborador_matricula: string;
  colaborador_cpf: string;
  regime_contratacao: RegimeContratacao;
  departamento_nome: string;
  cargo_titulo: string;
}

export interface ColaboradorFolhaInfo {
  id: number;
  nome_completo: string;
  regime_contratacao: RegimeContratacao;
  recebe_vt: boolean;
  dependentes_irrf: number;
  salario_atual: number;
  status: StatusColaborador;
  gestor_id: number | null;
}

export interface GerarFolhaIndividualDTO {
  colaborador_id: number;
  competencia: string;
  adicionais?: number;
  outros_descontos?: number;
}

export interface GerarFolhaLoteDTO {
  competencia: string;
}

export interface AtualizarStatusFolhaDTO {
  status: 'FECHADA' | 'PAGA';
  data_pagamento?: string;
}

export interface ListFolhaFilter {
  page: number;
  limit: number;
  competencia?: string;
  status?: StatusFolha;
  colaborador_id?: number;
  gestor_id?: number;
}

export interface PaginatedFolha {
  items: FolhaPagamentoDetalhada[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}