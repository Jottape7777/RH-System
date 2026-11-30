import { Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import {
  REGIMES_VALIDOS,
  RegimeContratacao,
  STATUS_COLABORADOR_VALIDOS,
  StatusColaborador,
} from '../models/Colaborador';
import { UserRole } from '../models/Usuario';
import { ColaboradorService } from '../services/ColaboradorService';

const ROLES_VALIDAS: UserRole[] = ['ADMIN_RH', 'GESTOR', 'COLABORADOR'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class ColaboradorController {
  constructor(private readonly colaboradorService: ColaboradorService) {}

  private parseId(rawId: unknown, label = 'colaborador'): number {
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(`ID de ${label} inválido.`, 400);
    }
    return id;
  }

  list = async (req: Request, res: Response): Promise<void> => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const departamento_id = req.query.departamento_id
      ? this.parseId(req.query.departamento_id, 'departamento')
      : undefined;

    const cargo_id = req.query.cargo_id
      ? this.parseId(req.query.cargo_id, 'cargo')
      : undefined;

    const rawStatus = req.query.status as StatusColaborador | undefined;
    if (rawStatus !== undefined && !STATUS_COLABORADOR_VALIDOS.includes(rawStatus)) {
      throw new AppError(
        `Status inválido. Valores aceitos: ${STATUS_COLABORADOR_VALIDOS.join(', ')}.`,
        400
      );
    }

    const busca = typeof req.query.busca === 'string' ? req.query.busca.trim() : undefined;

    const data = await this.colaboradorService.list(
      { page, limit, departamento_id, cargo_id, status: rawStatus, busca },
      req.user!
    );

    res.status(200).json({ status: 'ok', data });
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const data = await this.colaboradorService.getById(id, req.user!);
    res.status(200).json({ status: 'ok', data });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const body = req.body ?? {};
    const cpfLimpo = typeof body.cpf === 'string' ? body.cpf.replace(/\D/g, '') : '';

    if (typeof body.matricula !== 'string' || body.matricula.trim().length < 3) {
      throw new AppError('A matrícula é obrigatória (mínimo 3 caracteres).', 400);
    }
    if (typeof body.nome_completo !== 'string' || body.nome_completo.trim().length < 3) {
      throw new AppError('O nome completo é obrigatório.', 400);
    }
    if (cpfLimpo.length !== 11) {
      throw new AppError('O CPF deve conter exatamente 11 dígitos numéricos.', 400);
    }
    if (typeof body.email_corporativo !== 'string' || !body.email_corporativo.includes('@')) {
      throw new AppError('Informe um e-mail corporativo válido.', 400);
    }
    if (typeof body.data_nascimento !== 'string' || !DATE_REGEX.test(body.data_nascimento)) {
      throw new AppError('data_nascimento deve estar no formato YYYY-MM-DD.', 400);
    }
    if (typeof body.data_admissao !== 'string' || !DATE_REGEX.test(body.data_admissao)) {
      throw new AppError('data_admissao deve estar no formato YYYY-MM-DD.', 400);
    }
    if (
      typeof body.salario_atual !== 'number' ||
      Number.isNaN(body.salario_atual) ||
      body.salario_atual <= 0
    ) {
      throw new AppError('salario_atual deve ser um número maior que zero.', 400);
    }
    if (!Number.isInteger(body.departamento_id) || body.departamento_id <= 0) {
      throw new AppError('departamento_id inválido.', 400);
    }
    if (!Number.isInteger(body.cargo_id) || body.cargo_id <= 0) {
      throw new AppError('cargo_id inválido.', 400);
    }
    if (
      body.regime_contratacao !== undefined &&
      !REGIMES_VALIDOS.includes(body.regime_contratacao)
    ) {
      throw new AppError(
        `Regime inválido. Valores aceitos: ${REGIMES_VALIDOS.join(', ')}.`,
        400
      );
    }
    if (body.role !== undefined && !ROLES_VALIDAS.includes(body.role)) {
      throw new AppError(`Perfil de acesso inválido. Valores aceitos: ${ROLES_VALIDAS.join(', ')}.`, 400);
    }

    const data = await this.colaboradorService.create({
      matricula: body.matricula,
      nome_completo: body.nome_completo,
      cpf: cpfLimpo,
      email_corporativo: body.email_corporativo,
      telefone: body.telefone ?? null,
      data_nascimento: body.data_nascimento,
      regime_contratacao: body.regime_contratacao as RegimeContratacao | undefined,
      pis_pasep: body.pis_pasep ?? null,
      ctps_numero: body.ctps_numero ?? null,
      ctps_serie: body.ctps_serie ?? null,
      recebe_vt: typeof body.recebe_vt === 'boolean' ? body.recebe_vt : true,
      dependentes_irrf: Number.isInteger(body.dependentes_irrf) ? body.dependentes_irrf : 0,
      data_admissao: body.data_admissao,
      salario_atual: body.salario_atual,
      departamento_id: body.departamento_id,
      cargo_id: body.cargo_id,
      gestor_id: body.gestor_id ?? null,
      role: body.role as UserRole | undefined,
      senha_inicial: body.senha_inicial,
    });

    res.status(201).json({ status: 'ok', data });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const body = req.body ?? {};

    if (
      body.nome_completo !== undefined &&
      (typeof body.nome_completo !== 'string' || body.nome_completo.trim().length < 3)
    ) {
      throw new AppError('nome_completo inválido.', 400);
    }
    if (body.recebe_vt !== undefined && typeof body.recebe_vt !== 'boolean') {
      throw new AppError('recebe_vt deve ser booleano.', 400);
    }
    if (
      body.dependentes_irrf !== undefined &&
      (!Number.isInteger(body.dependentes_irrf) || body.dependentes_irrf < 0)
    ) {
      throw new AppError('dependentes_irrf deve ser um inteiro maior ou igual a zero.', 400);
    }

    const data = await this.colaboradorService.update(id, {
      nome_completo: body.nome_completo,
      telefone: body.telefone,
      pis_pasep: body.pis_pasep,
      ctps_numero: body.ctps_numero,
      ctps_serie: body.ctps_serie,
      recebe_vt: body.recebe_vt,
      dependentes_irrf: body.dependentes_irrf,
      departamento_id: body.departamento_id,
      gestor_id: body.gestor_id,
    });

    res.status(200).json({ status: 'ok', data });
  };

  registrarMovimentacao = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const { cargo_novo_id, salario_novo, motivo } = req.body ?? {};

    if (!Number.isInteger(cargo_novo_id) || cargo_novo_id <= 0) {
      throw new AppError('cargo_novo_id inválido.', 400);
    }
    if (typeof salario_novo !== 'number' || Number.isNaN(salario_novo) || salario_novo <= 0) {
      throw new AppError('salario_novo deve ser um número maior que zero.', 400);
    }
    if (typeof motivo !== 'string' || motivo.trim().length < 3) {
      throw new AppError('O motivo da movimentação é obrigatório (mínimo 3 caracteres).', 400);
    }

    const data = await this.colaboradorService.registrarMovimentacao(
      id,
      { cargo_novo_id, salario_novo, motivo },
      req.user!
    );

    res.status(200).json({ status: 'ok', data });
  };

  getHistorico = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const data = await this.colaboradorService.getHistorico(id, req.user!);
    res.status(200).json({ status: 'ok', data });
  };

  desligar = async (req: Request, res: Response): Promise<void> => {
    const id = this.parseId(req.params.id);
    const { data_demissao } = req.body ?? {};

    if (typeof data_demissao !== 'string' || !DATE_REGEX.test(data_demissao)) {
      throw new AppError('data_demissao é obrigatória no formato YYYY-MM-DD.', 400);
    }

    const data = await this.colaboradorService.desligar(id, data_demissao, req.user!);
    res.status(200).json({ status: 'ok', data });
  };
}