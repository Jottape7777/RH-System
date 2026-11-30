import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import {
  STATUS_AUSENCIA_VALIDOS,
  StatusAusencia,
  TIPOS_AUSENCIA_VALIDOS,
  TipoAusencia,
} from '../models/FeriasAusencia';
import { FeriasAusenciaService } from '../services/FeriasAusenciaService';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class FeriasAusenciaController {
  constructor(private readonly feriasAusenciaService: FeriasAusenciaService) {}

  private parseId(rawId: unknown, label = 'solicitação'): number {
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

    const rawTipo = req.query.tipo as TipoAusencia | undefined;
    if (rawTipo !== undefined && !TIPOS_AUSENCIA_VALIDOS.includes(rawTipo)) {
      throw new AppError(
        `Tipo inválido. Valores aceitos: ${TIPOS_AUSENCIA_VALIDOS.join(', ')}.`,
        400
      );
    }

    const rawStatus = req.query.status as StatusAusencia | undefined;
    if (rawStatus !== undefined && !STATUS_AUSENCIA_VALIDOS.includes(rawStatus)) {
      throw new AppError(
        `Status inválido. Valores aceitos: ${STATUS_AUSENCIA_VALIDOS.join(', ')}.`,
        400
      );
    }

    const data = await this.feriasAusenciaService.list(
      { page, limit, colaborador_id, tipo: rawTipo, status: rawStatus },
      req.user!
    );

    res.status(200).json({ status: 'ok', data });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const data = await this.feriasAusenciaService.getById(id, req.user!);
    res.status(200).json({ status: 'ok', data });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const { colaborador_id, tipo, data_inicio, data_fim, observacao } = req.body ?? {};

    if (!TIPOS_AUSENCIA_VALIDOS.includes(tipo)) {
      throw new AppError(
        `Tipo de ausência inválido. Valores aceitos: ${TIPOS_AUSENCIA_VALIDOS.join(', ')}.`,
        400
      );
    }
    if (typeof data_inicio !== 'string' || !DATE_REGEX.test(data_inicio)) {
      throw new AppError('data_inicio é obrigatória no formato YYYY-MM-DD.', 400);
    }
    if (typeof data_fim !== 'string' || !DATE_REGEX.test(data_fim)) {
      throw new AppError('data_fim é obrigatória no formato YYYY-MM-DD.', 400);
    }
    if (
      colaborador_id !== undefined &&
      (!Number.isInteger(colaborador_id) || colaborador_id <= 0)
    ) {
      throw new AppError('colaborador_id inválido.', 400);
    }
    if (observacao !== undefined && observacao !== null && typeof observacao !== 'string') {
      throw new AppError('observacao deve ser texto.', 400);
    }

    const data = await this.feriasAusenciaService.create(
      {
        colaborador_id,
        tipo: tipo as TipoAusencia,
        data_inicio,
        data_fim,
        observacao,
      },
      req.user!
    );

    res.status(201).json({ status: 'ok', data });
  };

  avaliar = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const { status, observacao } = req.body ?? {};

    if (status !== 'APROVADO' && status !== 'REJEITADO') {
      throw new AppError('Status de avaliação inválido. Utilize APROVADO ou REJEITADO.', 400);
    }
    if (observacao !== undefined && observacao !== null && typeof observacao !== 'string') {
      throw new AppError('observacao deve ser texto.', 400);
    }

    const data = await this.feriasAusenciaService.avaliar(
      id,
      { status, observacao },
      req.user!
    );

    res.status(200).json({ status: 'ok', data });
  };
}