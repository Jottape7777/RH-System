import { AppError } from '../errors/AppError';
import { StatusColaborador } from '../models/Colaborador';
import {
  AvaliarFeriasAusenciaDTO,
  CreateFeriasAusenciaDTO,
  FeriasAusenciaDetalhada,
  ListFeriasAusenciasFilter,
  PaginatedFeriasAusencias,
} from '../models/FeriasAusencia';
import { AuthTokenPayload } from '../models/Usuario';
import { FeriasAusenciaRepository } from '../repositories/FeriasAusenciaRepository';

export class FeriasAusenciaService {
  constructor(private readonly feriasAusenciaRepository: FeriasAusenciaRepository) {}

  private toIsoDate(value: string | Date): string {
    if (value instanceof Date) {
      return value.toISOString().slice(0, 10);
    }
    return String(value).slice(0, 10);
  }

  async list(
    filters: ListFeriasAusenciasFilter,
    requester: AuthTokenPayload
  ): Promise<PaginatedFeriasAusencias> {
    const scopedFilters: ListFeriasAusenciasFilter = { ...filters };

    if (requester.role === 'COLABORADOR') {
      if (!requester.colaboradorId) {
        return { items: [], total: 0, page: filters.page, limit: filters.limit, totalPages: 1 };
      }
      scopedFilters.colaborador_id = requester.colaboradorId;
    } else if (requester.role === 'GESTOR') {
      if (!requester.colaboradorId) {
        return { items: [], total: 0, page: filters.page, limit: filters.limit, totalPages: 1 };
      }
      scopedFilters.gestor_id = requester.colaboradorId;
    }

    return this.feriasAusenciaRepository.findAll(scopedFilters);
  }

  async getById(id: number, requester: AuthTokenPayload): Promise<FeriasAusenciaDetalhada> {
    const registro = await this.feriasAusenciaRepository.findById(id);
    if (!registro) {
      throw new AppError('Solicitação de férias/ausência não encontrada.', 404);
    }

    if (requester.role === 'COLABORADOR' && registro.colaborador_id !== requester.colaboradorId) {
      throw new AppError('Acesso negado: você só pode visualizar suas próprias solicitações.', 403);
    }

    if (requester.role === 'GESTOR' && registro.colaborador_id !== requester.colaboradorId) {
      const colab = await this.feriasAusenciaRepository.findColaboradorInfo(
        registro.colaborador_id
      );
      if (!colab || colab.gestor_id !== requester.colaboradorId) {
        throw new AppError('Acesso negado: solicitação fora da sua equipe.', 403);
      }
    }

    return registro;
  }

  async create(
    data: CreateFeriasAusenciaDTO,
    requester: AuthTokenPayload
  ): Promise<FeriasAusenciaDetalhada> {
    const targetColaboradorId =
      requester.role === 'ADMIN_RH' && data.colaborador_id
        ? data.colaborador_id
        : requester.colaboradorId;

    if (!targetColaboradorId) {
      throw new AppError(
        'Informe o colaborador_id para registrar a solicitação de ausência.',
        400
      );
    }

    if (data.data_fim < data.data_inicio) {
      throw new AppError('A data de término não pode ser anterior à data de início.', 422);
    }

    const colaborador = await this.feriasAusenciaRepository.findColaboradorInfo(
      targetColaboradorId
    );
    if (!colaborador) {
      throw new AppError('Colaborador não encontrado.', 404);
    }

    if (colaborador.status !== 'ATIVO') {
      throw new AppError(
        `Solicitação bloqueada: apenas colaboradores com status ATIVO podem registrar ausências (status atual: ${colaborador.status}).`,
        422
      );
    }

    const conflito = await this.feriasAusenciaRepository.hasConflitoAprovado(
      targetColaboradorId,
      data.data_inicio,
      data.data_fim
    );
    if (conflito) {
      throw new AppError(
        'Conflito de datas: já existe um período aprovado que se sobrepõe às datas informadas.',
        409
      );
    }

    return this.feriasAusenciaRepository.create({
      colaborador_id: targetColaboradorId,
      tipo: data.tipo,
      data_inicio: data.data_inicio,
      data_fim: data.data_fim,
      observacao: data.observacao?.trim() || null,
    });
  }

  async avaliar(
    id: number,
    data: AvaliarFeriasAusenciaDTO,
    requester: AuthTokenPayload
  ): Promise<FeriasAusenciaDetalhada> {
    const registro = await this.feriasAusenciaRepository.findById(id);
    if (!registro) {
      throw new AppError('Solicitação de férias/ausência não encontrada.', 404);
    }

    if (registro.status !== 'PENDENTE') {
      throw new AppError(
        `Esta solicitação já foi avaliada anteriormente (status atual: ${registro.status}).`,
        409
      );
    }

    if (
      requester.colaboradorId !== null &&
      registro.colaborador_id === requester.colaboradorId
    ) {
      throw new AppError('Você não pode aprovar ou rejeitar a sua própria solicitação.', 403);
    }

    const dataInicio = this.toIsoDate(registro.data_inicio);
    const dataFim = this.toIsoDate(registro.data_fim);
    let novoStatusColaborador: StatusColaborador | undefined;

    if (data.status === 'APROVADO') {
      const conflito = await this.feriasAusenciaRepository.hasConflitoAprovado(
        registro.colaborador_id,
        dataInicio,
        dataFim,
        id
      );
      if (conflito) {
        throw new AppError(
          'Não é possível aprovar: existe outro período aprovado conflitante para este colaborador.',
          409
        );
      }

      const hoje = new Date().toISOString().slice(0, 10);
      if (hoje >= dataInicio && hoje <= dataFim) {
        novoStatusColaborador = registro.tipo === 'FERIAS' ? 'FERIAS' : 'AFASTADO';
      }
    }

    return this.feriasAusenciaRepository.avaliar(
      id,
      registro.colaborador_id,
      data.status,
      requester.userId,
      data.observacao?.trim() || null,
      novoStatusColaborador
    );
  }
}