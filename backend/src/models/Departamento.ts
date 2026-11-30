export interface Departamento {
  id: number;
  nome: string;
  centro_custo: string;
  ativo: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateDepartamentoDTO {
  nome: string;
  centro_custo: string;
}

export interface UpdateDepartamentoDTO {
  nome?: string;
  centro_custo?: string;
  ativo?: boolean;
}