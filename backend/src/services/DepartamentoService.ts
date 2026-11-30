import { AppError } from '../errors/AppError';
import {
  CreateDepartamentoDTO,
  Departamento,
  UpdateDepartamentoDTO,
} from '../models/Departamento';
import { DepartamentoRepository } from '../repositories/DepartamentoRepository';

export class DepartamentoService {
  constructor(private readonly departamentoRepository: DepartamentoRepository) {}

  async list(apenasAtivos?: boolean): Promise<Departamento[]> {
    return this.departamentoRepository.findAll(apenasAtivos);
  }

  async getById(id: number): Promise<Departamento> {
    const departamento = await this.departamentoRepository.findById(id);
    if (!departamento) {
      throw new AppError('Departamento não encontrado.', 404);
    }
    return departamento;
  }

  async create(data: CreateDepartamentoDTO): Promise<Departamento> {
    return this.departamentoRepository.create({
      nome: data.nome.trim(),
      centro_custo: data.centro_custo.trim().toUpperCase(),
    });
  }

  async update(id: number, data: UpdateDepartamentoDTO): Promise<Departamento> {
    await this.getById(id);

    if (data.ativo === false) {
      const ativos = await this.departamentoRepository.countColaboradoresAtivos(id);
      if (ativos > 0) {
        throw new AppError(
          `Não é possível inativar o departamento: existem ${ativos} colaborador(es) ativo(s) vinculado(s).`,
          409
        );
      }
    }

    return this.departamentoRepository.update(id, {
      ...(data.nome !== undefined ? { nome: data.nome.trim() } : {}),
      ...(data.centro_custo !== undefined
        ? { centro_custo: data.centro_custo.trim().toUpperCase() }
        : {}),
      ...(data.ativo !== undefined ? { ativo: data.ativo } : {}),
    });
  }

  async remove(id: number): Promise<void> {
    await this.getById(id);

    const ativos = await this.departamentoRepository.countColaboradoresAtivos(id);
    if (ativos > 0) {
      throw new AppError(
        `Exclusão bloqueada: existem ${ativos} colaborador(es) ativo(s) neste departamento.`,
        409
      );
    }

    await this.departamentoRepository.deactivate(id);
  }
}