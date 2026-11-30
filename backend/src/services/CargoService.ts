import { AppError } from '../errors/AppError';
import { Cargo, CreateCargoDTO, UpdateCargoDTO } from '../models/Cargo';
import { CargoRepository } from '../repositories/CargoRepository';

export class CargoService {
  constructor(private readonly cargoRepository: CargoRepository) {}

  async list(apenasAtivos?: boolean): Promise<Cargo[]> {
    return this.cargoRepository.findAll(apenasAtivos);
  }

  async getById(id: number): Promise<Cargo> {
    const cargo = await this.cargoRepository.findById(id);
    if (!cargo) {
      throw new AppError('Cargo não encontrado.', 404);
    }
    return cargo;
  }

  private async validarSalarioMinimo(salarioBase: number): Promise<void> {
    const salarioMinimo = await this.cargoRepository.findSalarioMinimoVigente();
    if (salarioMinimo !== null && salarioBase < salarioMinimo) {
      throw new AppError(
        `O salário base (R$ ${salarioBase.toFixed(2)}) não pode ser inferior ao Salário Mínimo Nacional vigente (R$ ${salarioMinimo.toFixed(2)}).`,
        422
      );
    }
  }

  async create(data: CreateCargoDTO): Promise<Cargo> {
    await this.validarSalarioMinimo(data.salario_base);

    return this.cargoRepository.create({
      titulo: data.titulo.trim(),
      nivel: data.nivel,
      salario_base: data.salario_base,
    });
  }

  async update(id: number, data: UpdateCargoDTO): Promise<Cargo> {
    await this.getById(id);

    if (data.salario_base !== undefined) {
      await this.validarSalarioMinimo(data.salario_base);

      const menorSalarioAtivo = await this.cargoRepository.findMenorSalarioColaboradorAtivo(id);
      if (menorSalarioAtivo !== null && data.salario_base > menorSalarioAtivo) {
        throw new AppError(
          `Existem colaboradores ativos neste cargo recebendo R$ ${menorSalarioAtivo.toFixed(2)}. Reajuste o salário deles antes de elevar o piso para R$ ${data.salario_base.toFixed(2)}.`,
          422
        );
      }
    }

    if (data.ativo === false) {
      const ativos = await this.cargoRepository.countColaboradoresAtivos(id);
      if (ativos > 0) {
        throw new AppError(
          `Não é possível inativar o cargo: existem ${ativos} colaborador(es) ativo(s) vinculado(s).`,
          409
        );
      }
    }

    return this.cargoRepository.update(id, {
      ...(data.titulo !== undefined ? { titulo: data.titulo.trim() } : {}),
      ...(data.nivel !== undefined ? { nivel: data.nivel } : {}),
      ...(data.salario_base !== undefined ? { salario_base: data.salario_base } : {}),
      ...(data.ativo !== undefined ? { ativo: data.ativo } : {}),
    });
  }

  async remove(id: number): Promise<void> {
    await this.getById(id);

    const ativos = await this.cargoRepository.countColaboradoresAtivos(id);
    if (ativos > 0) {
      throw new AppError(
        `Exclusão bloqueada: existem ${ativos} colaborador(es) ativo(s) neste cargo.`,
        409
      );
    }

    await this.cargoRepository.deactivate(id);
  }
}