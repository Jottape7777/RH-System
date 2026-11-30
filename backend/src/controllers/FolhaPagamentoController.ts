import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { STATUS_FOLHA_VALIDOS, StatusFolha } from '../models/FolhaPagamento';
import { FolhaPagamentoService } from '../services/FolhaPagamentoService';

const COMPETENCIA_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class FolhaPagamentoController {
  constructor(private readonly folhaService: FolhaPagamentoService) {}

  private parseId(rawId: unknown, label = 'holerite'): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(`ID de ${label} inválido.`, 400);
    }
    return id;
  }

  list = async (req: Request, res: Response): Promise<void> => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const colaborador_id = req.query.colaborador_id
      ? this.parseId(req.query.colaborador_id, 'colaborador')
      : undefined;

    const competencia =
      typeof req.query.competencia === 'string' ? req.query.competencia.trim() : undefined;

    if (competencia !== undefined && !COMPETENCIA_REGEX.test(competencia)) {
      throw new AppError('competencia inválida. Utilize o formato YYYY-MM (ex: 2026-11).', 400);
    }

    const rawStatus = req.query.status as StatusFolha | undefined;
    if (rawStatus !== undefined && !STATUS_FOLHA_VALIDOS.includes(rawStatus)) {
      throw new AppError(
        `Status inválido. Valores aceitos: ${STATUS_FOLHA_VALIDOS.join(', ')}.`,
        400
      );
    }

    const data = await this.folhaService.list(
      { page, limit, colaborador_id, competencia, status: rawStatus },
      req.user!
    );

    res.status(200).json({ status: 'ok', data });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const data = await this.folhaService.getById(id, req.user!);
    res.status(200).json({ status: 'ok', data });
  };

  gerarIndividual = async (req: Request, res: Response): Promise<void> => {
    const { colaborador_id, competencia, adicionais, outros_descontos } = req.body ?? {};

    if (!Number.isInteger(colaborador_id) || colaborador_id <= 0) {
      throw new AppError('colaborador_id inválido.', 400);
    }
    if (typeof competencia !== 'string' || !COMPETENCIA_REGEX.test(competencia)) {
      throw new AppError('competencia é obrigatória no formato YYYY-MM (ex: 2026-11).', 400);
    }
    if (
      adicionais !== undefined &&
      (typeof adicionais !== 'number' || Number.isNaN(adicionais) || adicionais < 0)
    ) {
      throw new AppError('adicionais deve ser um número maior ou igual a zero.', 400);
    }
    if (
      outros_descontos !== undefined &&
      (typeof outros_descontos !== 'number' ||
        Number.isNaN(outros_descontos) ||
        outros_descontos < 0)
    ) {
      throw new AppError('outros_descontos deve ser um número maior ou igual a zero.', 400);
    }

    const data = await this.folhaService.gerarIndividual({
      colaborador_id,
      competencia,
      adicionais,
      outros_descontos,
    });

    res.status(201).json({ status: 'ok', data });
  };

  gerarLote = async (req: Request, res: Response): Promise<void> => {
    const { competencia } = req.body ?? {};

    if (typeof competencia !== 'string' || !COMPETENCIA_REGEX.test(competencia)) {
      throw new AppError('competencia é obrigatória no formato YYYY-MM (ex: 2026-11).', 400);
    }

    const data = await this.folhaService.gerarLote(competencia);
    res.status(201).json({ status: 'ok', data });
  };

  atualizarStatus = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const { status, data_pagamento } = req.body ?? {};

    if (status !== 'FECHADA' && status !== 'PAGA') {
      throw new AppError('Status inválido. Valores permitidos: FECHADA ou PAGA.', 400);
    }
    if (
      data_pagamento !== undefined &&
      (typeof data_pagamento !== 'string' || !DATE_REGEX.test(data_pagamento))
    ) {
      throw new AppError('data_pagamento deve estar no formato YYYY-MM-DD.', 400);
    }

    const data = await this.folhaService.atualizarStatus(id, { status, data_pagamento });
    res.status(200).json({ status: 'ok', data });
  };
}