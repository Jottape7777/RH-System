export type TipoAusencia = 'FERIAS' | 'ATESTADO' | 'LICENCA';
export type StatusAusencia = 'PENDENTE' | 'APROVADO' | 'REJEITADO';

export const TIPOS_AUSENCIA_VALIDOS: TipoAusencia[] = ['FERIAS', 'ATESTADO', 'LICENCA'];
export const STATUS_AUSENCIA_VALIDOS: StatusAusencia[] = ['PENDENTE', 'APROVADO', 'REJEITADO'];

export interface FeriasAusencia {
  id: number;
  colaborador_id: number;
  tipo: TipoAusencia;
  data_inicio: string | Date;
  data_fim: string | Date;
  status: StatusAusencia;
  observacao: string | null;
  aprovado_por: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface FeriasAusenciaDetalhada extends FeriasAusencia {
  colaborador_nome: string;
  colaborador_matricula: string;
  departamento_nome: string;
  aprovador_nome: string | null;
}

export interface CreateFeriasAusenciaDTO {
  colaborador_id?: number;
  tipo: TipoAusencia;
  data_inicio: string;
  data_fim: string;
  observacao?: string | null;
}

export interface AvaliarFeriasAusenciaDTO {
  status: 'APROVADO' | 'REJEITADO';
  observacao?: string | null;
}

export interface ListFeriasAusenciasFilter {
  page: number;
  limit: number;
  colaborador_id?: number;
  gestor_id?: number;
  tipo?: TipoAusencia;
  status?: StatusAusencia;
}

export interface PaginatedFeriasAusencias {
  items: FeriasAusenciaDetalhada[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}