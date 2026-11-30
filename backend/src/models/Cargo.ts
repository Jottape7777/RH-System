export type NivelCargo = 'JUNIOR' | 'PLENO' | 'SENIOR' | 'GESTAO';

export const NIVEIS_CARGO_VALIDOS: NivelCargo[] = ['JUNIOR', 'PLENO', 'SENIOR', 'GESTAO'];

export interface Cargo {
  id: number;
  titulo: string;
  nivel: NivelCargo;
  salario_base: number;
  ativo: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCargoDTO {
  titulo: string;
  nivel: NivelCargo;
  salario_base: number;
}

export interface UpdateCargoDTO {
  titulo?: string;
  nivel?: NivelCargo;
  salario_base?: number;
  ativo?: boolean;
}