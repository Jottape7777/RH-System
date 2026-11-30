import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { NIVEIS_CARGO_VALIDOS, NivelCargo } from '../models/Cargo';
import { CargoService } from '../services/CargoService';

export class CargoController {
  constructor(private readonly cargoService: CargoService) {}

  private parseId(rawId: unknown): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('ID de cargo inválido.', 400);
    }
    return id;
  }

  list = async (req: Request, res: Response): Promise<void> => {
    const apenasAtivos = req.query.ativos === 'true';
    const data = await this.cargoService.list(apenasAtivos);
    res.status(200).json({ status: 'ok', data });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const data = await this.cargoService.getById(id);
    res.status(200).json({ status: 'ok', data });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const { titulo, nivel, salario_base } = req.body ?? {};

    if (typeof titulo !== 'string' || titulo.trim().length < 2) {
      throw new AppError('O título do cargo deve ter no mínimo 2 caracteres.', 400);
    }
    if (!NIVEIS_CARGO_VALIDOS.includes(nivel)) {
      throw new AppError(
        `Nível inválido. Valores aceitos: ${NIVEIS_CARGO_VALIDOS.join(', ')}.`,
        400
      );
    }
    if (typeof salario_base !== 'number' || Number.isNaN(salario_base) || salario_base <= 0) {
      throw new AppError('O salário base deve ser um número maior que zero.', 400);
    }

    const data = await this.cargoService.create({
      titulo,
      nivel: nivel as NivelCargo,
      salario_base,
    });
    res.status(201).json({ status: 'ok', data });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const { titulo, nivel, salario_base, ativo } = req.body ?? {};

    if (titulo !== undefined && (typeof titulo !== 'string' || titulo.trim().length < 2)) {
      throw new AppError('O título do cargo deve ter no mínimo 2 caracteres.', 400);
    }
    if (nivel !== undefined && !NIVEIS_CARGO_VALIDOS.includes(nivel)) {
      throw new AppError(
        `Nível inválido. Valores aceitos: ${NIVEIS_CARGO_VALIDOS.join(', ')}.`,
        400
      );
    }
    if (
      salario_base !== undefined &&
      (typeof salario_base !== 'number' || Number.isNaN(salario_base) || salario_base <= 0)
    ) {
      throw new AppError('O salário base deve ser um número maior que zero.', 400);
    }
    if (ativo !== undefined && typeof ativo !== 'boolean') {
      throw new AppError('O campo ativo deve ser booleano (true ou false).', 400);
    }

    const data = await this.cargoService.update(id, {
      titulo,
      nivel: nivel as NivelCargo | undefined,
      salario_base,
      ativo,
    });
    res.status(200).json({ status: 'ok', data });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    await this.cargoService.remove(id);
    res.status(200).json({ status: 'ok', message: 'Cargo inativado com sucesso.' });
  };
}