import bcrypt from 'bcrypt';
import { AppError } from '../errors/AppError';
import {
  ColaboradorDetalhado,
  CreateColaboradorDTO,
  HistoricoMovimentacaoDetalhado,
  ListColaboradoresFilter,
  MovimentacaoColaboradorDTO,
  PaginatedColaboradores,
  RegimeContratacao,
  UpdateColaboradorDTO,
} from '../models/Colaborador';
import { AuthTokenPayload, UserRole } from '../models/Usuario';
import { ColaboradorRepository } from '../repositories/ColaboradorRepository';
import { isValidCpf, sanitizeCpf } from '../utils/cpfValidator';

export class ColaboradorService {
  constructor(private readonly colaboradorRepository: ColaboradorRepository) {}

  private toIsoDate(value: string | Date): string {
    if (value instanceof Date) {
      return value.toISOString().slice(0, 10);
    }
    return String(value).slice(0, 10);
  }

  async list(
    filters: ListColaboradoresFilter,
    requester: AuthTokenPayload
  ): Promise<PaginatedColaboradores> {
    const scopedFilters: ListColaboradoresFilter = { ...filters };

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

    return this.colaboradorRepository.findAll(scopedFilters);
  }

  async getById(id: number, requester: AuthTokenPayload): Promise<ColaboradorDetalhado> {
    const colaborador = await this.colaboradorRepository.findById(id);
    if (!colaborador) {
      throw new AppError('Colaborador não encontrado.', 404);
    }

    if (requester.role === 'COLABORADOR' && colaborador.id !== requester.colaboradorId) {
      throw new AppError('Acesso negado: você só pode visualizar seu próprio cadastro.', 403);
    }

    if (
      requester.role === 'GESTOR' &&
      colaborador.id !== requester.colaboradorId &&
      colaborador.gestor_id !== requester.colaboradorId
    ) {
      throw new AppError('Acesso negado: colaborador fora da sua equipe.', 403);
    }

    return colaborador;
  }

  private async validarRegrasSalarioECargo(
    cargoId: number,
    salario: number,
    regime: RegimeContratacao
  ): Promise<void> {
    const cargo = await this.colaboradorRepository.findCargoStatus(cargoId);
    if (!cargo) {
      throw new AppError('Cargo informado não existe.', 404);
    }
    if (!cargo.ativo) {
      throw new AppError('Não é possível vincular colaborador a um cargo inativo.', 422);
    }
    if (salario < cargo.salario_base) {
      throw new AppError(
        `Salário (R$ ${salario.toFixed(2)}) não pode ser inferior ao piso do cargo (R$ ${cargo.salario_base.toFixed(2)}).`,
        422
      );
    }

    if (regime === 'CLT') {
      const salarioMinimo = await this.colaboradorRepository.findSalarioMinimoVigente();
      if (salarioMinimo !== null && salario < salarioMinimo) {
        throw new AppError(
          `Para contratação CLT, o salário (R$ ${salario.toFixed(2)}) não pode ser inferior ao Salário Mínimo vigente (R$ ${salarioMinimo.toFixed(2)}).`,
          422
        );
      }
    }
  }

  async create(data: CreateColaboradorDTO): Promise<ColaboradorDetalhado> {
    const cpfLimpo = sanitizeCpf(data.cpf);
    if (!isValidCpf(cpfLimpo)) {
      throw new AppError(
        'CPF inválido: dígitos verificadores incorretos. Utilize um CPF válido (ex: gerado no 4Devs).',
        422
      );
    }

    const departamento = await this.colaboradorRepository.findDepartamentoStatus(
      data.departamento_id
    );
    if (!departamento) {
      throw new AppError('Departamento informado não existe.', 404);
    }
    if (!departamento.ativo) {
      throw new AppError('Não é possível admitir colaborador em departamento inativo.', 422);
    }

    const regime: RegimeContratacao = data.regime_contratacao ?? 'CLT';
    await this.validarRegrasSalarioECargo(data.cargo_id, data.salario_atual, regime);

    if (data.gestor_id) {
      const gestor = await this.colaboradorRepository.findById(data.gestor_id);
      if (!gestor || gestor.status === 'DESLIGADO') {
        throw new AppError('Gestor informado não encontrado ou desligado.', 422);
      }
    }

    const pisLimpo = data.pis_pasep ? data.pis_pasep.replace(/\D/g, '') : null;
    if (pisLimpo !== null && pisLimpo.length !== 11) {
      throw new AppError('O PIS/PASEP deve conter 11 dígitos numéricos.', 422);
    }

    const role: UserRole = data.role ?? 'COLABORADOR';
    const senhaPlana = data.senha_inicial?.trim() || 'Rh@2026';
    const senhaHash = await bcrypt.hash(senhaPlana, 10);

    return this.colaboradorRepository.createWithUser(
      {
        ...data,
        matricula: data.matricula.trim().toUpperCase(),
        nome_completo: data.nome_completo.trim(),
        cpf: cpfLimpo,
        email_corporativo: data.email_corporativo.trim().toLowerCase(),
        pis_pasep: pisLimpo,
        ctps_numero: data.ctps_numero?.trim() || null,
        ctps_serie: data.ctps_serie?.trim() || null,
        regime_contratacao: regime,
      },
      senhaHash,
      role
    );
  }

  async update(id: number, data: UpdateColaboradorDTO): Promise<ColaboradorDetalhado> {
    const atual = await this.colaboradorRepository.findById(id);
    if (!atual) {
      throw new AppError('Colaborador não encontrado.', 404);
    }
    if (atual.status === 'DESLIGADO') {
      throw new AppError('Não é permitido editar o cadastro de um colaborador desligado.', 422);
    }

    if (data.departamento_id !== undefined) {
      const depto = await this.colaboradorRepository.findDepartamentoStatus(data.departamento_id);
      if (!depto || !depto.ativo) {
        throw new AppError('Departamento inválido ou inativo.', 422);
      }
    }

    if (data.gestor_id !== undefined && data.gestor_id !== null) {
      if (data.gestor_id === id) {
        throw new AppError('Um colaborador não pode ser gestor de si mesmo.', 422);
      }
      const gestor = await this.colaboradorRepository.findById(data.gestor_id);
      if (!gestor || gestor.status === 'DESLIGADO') {
        throw new AppError('Gestor informado não encontrado ou desligado.', 422);
      }
    }

    const pisLimpo =
      data.pis_pasep !== undefined
        ? data.pis_pasep
          ? data.pis_pasep.replace(/\D/g, '')
          : null
        : undefined;

    if (pisLimpo !== undefined && pisLimpo !== null && pisLimpo.length !== 11) {
      throw new AppError('O PIS/PASEP deve conter 11 dígitos numéricos.', 422);
    }

    return this.colaboradorRepository.updateDadosCadastrais(id, {
      ...data,
      ...(data.nome_completo !== undefined ? { nome_completo: data.nome_completo.trim() } : {}),
      ...(pisLimpo !== undefined ? { pis_pasep: pisLimpo } : {}),
    });
  }

  async registrarMovimentacao(
    colaboradorId: number,
    data: MovimentacaoColaboradorDTO,
    requester: AuthTokenPayload
  ): Promise<ColaboradorDetalhado> {
    const colaborador = await this.colaboradorRepository.findById(colaboradorId);
    if (!colaborador) {
      throw new AppError('Colaborador não encontrado.', 404);
    }
    if (colaborador.status === 'DESLIGADO') {
      throw new AppError('Não é possível movimentar um colaborador desligado.', 422);
    }

    if (
      colaborador.cargo_id === data.cargo_novo_id &&
      colaborador.salario_atual === data.salario_novo
    ) {
      throw new AppError('A movimentação deve alterar o cargo, o salário ou ambos.', 400);
    }

    await this.validarRegrasSalarioECargo(
      data.cargo_novo_id,
      data.salario_novo,
      colaborador.regime_contratacao
    );

    return this.colaboradorRepository.registrarMovimentacao(
      colaboradorId,
      colaborador.cargo_id,
      colaborador.salario_atual,
      {
        cargo_novo_id: data.cargo_novo_id,
        salario_novo: data.salario_novo,
        motivo: data.motivo.trim(),
      },
      requester.userId
    );
  }

  async getHistorico(
    colaboradorId: number,
    requester: AuthTokenPayload
  ): Promise<HistoricoMovimentacaoDetalhado[]> {
    await this.getById(colaboradorId, requester);
    return this.colaboradorRepository.findHistoricoMovimentacoes(colaboradorId);
  }

  async desligar(
    colaboradorId: number,
    dataDemissao: string,
    requester: AuthTokenPayload
  ): Promise<ColaboradorDetalhado> {
    if (requester.colaboradorId !== null && colaboradorId === requester.colaboradorId) {
      throw new AppError('Você não pode realizar o próprio desligamento.', 403);
    }

    const colaborador = await this.colaboradorRepository.findById(colaboradorId);
    if (!colaborador) {
      throw new AppError('Colaborador não encontrado.', 404);
    }
    if (colaborador.status === 'DESLIGADO') {
      throw new AppError('Este colaborador já se encontra desligado.', 409);
    }

    const admissao = this.toIsoDate(colaborador.data_admissao);
    if (dataDemissao < admissao) {
      throw new AppError(
        `A data de demissão (${dataDemissao}) não pode ser anterior à data de admissão (${admissao}).`,
        422
      );
    }

    return this.colaboradorRepository.desligar(colaboradorId, dataDemissao);
  }
}