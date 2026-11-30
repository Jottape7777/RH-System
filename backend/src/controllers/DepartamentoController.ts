import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { DepartamentoService } from '../services/DepartamentoService';

export class DepartamentoController {
  constructor(private readonly departamentoService: DepartamentoService) {}

  private parseId(rawId: unknown): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('ID de departamento inválido.', 400);
    }
    return id;
  }

  list = async (req: Request, res: Response): Promise<void> => {
    const apenasAtivos = req.query.ativos === 'true';
    const data = await this.departamentoService.list(apenasAtivos);
    res.status(200).json({ status: 'ok', data });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const data = await this.departamentoService.getById(id);
    res.status(200).json({ status: 'ok', data });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const { nome, centro_custo } = req.body ?? {};

    if (typeof nome !== 'string' || nome.trim().length < 2) {
      throw new AppError('O nome do departamento deve ter no mínimo 2 caracteres.', 400);
    }
    if (typeof centro_custo !== 'string' || centro_custo.trim().length < 2) {
      throw new AppError('O centro de custo é obrigatório.', 400);
    }

    const data = await this.departamentoService.create({ nome, centro_custo });
    res.status(201).json({ status: 'ok', data });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const { nome, centro_custo, ativo } = req.body ?? {};

    if (nome !== undefined && (typeof nome !== 'string' || nome.trim().length < 2)) {
      throw new AppError('O nome do departamento deve ter no mínimo 2 caracteres.', 400);
    }
    if (
      centro_custo !== undefined &&
      (typeof centro_custo !== 'string' || centro_custo.trim().length < 2)
    ) {
      throw new AppError('O centro de custo informado é inválido.', 400);
    }
    if (ativo !== undefined && typeof ativo !== 'boolean') {
      throw new AppError('O campo ativo deve ser booleano (true ou false).', 400);
    }

    const data = await this.departamentoService.update(id, { nome, centro_custo, ativo });
    res.status(200).json({ status: 'ok', data });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    await this.departamentoService.remove(id);
    res.status(200).json({ status: 'ok', message: 'Departamento inativado com sucesso.' });
  };
}