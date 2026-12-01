import { AppError } from '../errors/AppError';
import {
  AtualizarStatusFolhaDTO,
  ColaboradorFolhaInfo,
  FolhaPagamentoDetalhada,
  GerarFolhaIndividualDTO,
  ListFolhaFilter,
  PaginatedFolha,
  RegraTributaria,
} from '../models/FolhaPagamento';
import { AuthTokenPayload } from '../models/Usuario';
import {
  FolhaCalculadaRecord,
  FolhaPagamentoRepository,
} from '../repositories/FolhaPagamentoRepository';

export class FolhaPagamentoService {
  constructor(private readonly folhaRepository: FolhaPagamentoRepository) {}

  private round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private calcularHolerite(
    colaborador: ColaboradorFolhaInfo,
    competencia: string,
    adicionais: number,
    outrosDescontos: number,
    regras: RegraTributaria[]
  ): FolhaCalculadaRecord {
    const salarioBruto = this.round2(colaborador.salario_atual);
    const totalProventos = this.round2(salarioBruto + adicionais);

    let descontoInss = 0;
    let descontoIrrf = 0;
    let descontoVt = 0;
    let fgtsEmpresa = 0;

    if (colaborador.regime_contratacao === 'CLT') {
      const faixasInss = regras.filter((r) => r.tipo === 'INSS');
      const faixasIrrf = regras.filter((r) => r.tipo === 'IRRF');
      const regraVt = regras.find((r) => r.tipo === 'VT');
      const regraFgts = regras.find((r) => r.tipo === 'FGTS');

      // 1. INSS Progressivo (limitado ao teto da última faixa)
      if (faixasInss.length > 0) {
        const ultimaFaixa = faixasInss[faixasInss.length - 1];
        const tetoInss = ultimaFaixa.valor_ate ?? totalProventos;
        const baseInss = Math.min(totalProventos, tetoInss);

        const faixaAplicavel =
          faixasInss.find(
            (f) => baseInss >= f.valor_de && (f.valor_ate === null || baseInss <= f.valor_ate)
          ) ?? ultimaFaixa;

        descontoInss = Math.max(
          0,
          this.round2(baseInss * (faixaAplicavel.aliquota / 100) - faixaAplicavel.parcela_deduzir)
        );
      }

      // 2. IRRF Progressivo (Base: Proventos - INSS - Dedução por Dependentes)
      if (faixasIrrf.length > 0) {
        const deducaoPorDependente = faixasIrrf[0].deducao_dependente || 0;
        const totalDeducaoDependentes = this.round2(
          colaborador.dependentes_irrf * deducaoPorDependente
        );
        const baseIrrf = Math.max(
          0,
          this.round2(totalProventos - descontoInss - totalDeducaoDependentes)
        );

        const faixaIrrf =
          faixasIrrf.find(
            (f) => baseIrrf >= f.valor_de && (f.valor_ate === null || baseIrrf <= f.valor_ate)
          ) ?? faixasIrrf[faixasIrrf.length - 1];

        descontoIrrf = Math.max(
          0,
          this.round2(baseIrrf * (faixaIrrf.aliquota / 100) - faixaIrrf.parcela_deduzir)
        );
      }

      // 3. Vale-Transporte (teto de 6% sobre o salário-base contratual)
      if (Boolean(colaborador.recebe_vt) && regraVt) {
        descontoVt = this.round2(salarioBruto * (regraVt.aliquota / 100));
      }

      // 4. FGTS (8% encargo patronal — não descontado do líquido do colaborador)
      if (regraFgts) {
        fgtsEmpresa = this.round2(totalProventos * (regraFgts.aliquota / 100));
      }
    }

    const totalDescontos = this.round2(
      descontoInss + descontoIrrf + descontoVt + outrosDescontos
    );
    const salarioLiquido = this.round2(totalProventos - totalDescontos);

    if (salarioLiquido < 0) {
      throw new AppError(
        `O salário líquido calculado para ${colaborador.nome_completo} ficou negativo (R$ ${salarioLiquido.toFixed(2)}). Verifique os descontos informados.`,
        422
      );
    }

    return {
      colaborador_id: colaborador.id,
      competencia,
      salario_bruto: salarioBruto,
      adicionais: this.round2(adicionais),
      desconto_inss: descontoInss,
      desconto_irrf: descontoIrrf,
      desconto_vt: descontoVt,
      outros_descontos: this.round2(outrosDescontos),
      fgts_empresa: fgtsEmpresa,
      salario_liquido: salarioLiquido,
    };
  }

  async list(
    filters: ListFolhaFilter,
    requester: AuthTokenPayload
  ): Promise<PaginatedFolha> {
    const scopedFilters: ListFolhaFilter = { ...filters };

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

    return this.folhaRepository.findAll(scopedFilters);
  }

  async getById(id: number, requester: AuthTokenPayload): Promise<FolhaPagamentoDetalhada> {
    const holerite = await this.folhaRepository.findById(id);
    if (!holerite) {
      throw new AppError('Holerite não encontrado.', 404);
    }

    if (requester.role === 'COLABORADOR' && holerite.colaborador_id !== requester.colaboradorId) {
      throw new AppError('Acesso negado: você só pode visualizar seus próprios holerites.', 403);
    }

    if (requester.role === 'GESTOR' && holerite.colaborador_id !== requester.colaboradorId) {
      const colab = await this.folhaRepository.findColaboradorParaFolha(holerite.colaborador_id);
      if (!colab || colab.gestor_id !== requester.colaboradorId) {
        throw new AppError('Acesso negado: holerite fora da sua equipe.', 403);
      }
    }

    return holerite;
  }

  async gerarIndividual(data: GerarFolhaIndividualDTO): Promise<FolhaPagamentoDetalhada> {
    const colaborador = await this.folhaRepository.findColaboradorParaFolha(data.colaborador_id);
    if (!colaborador) {
      throw new AppError('Colaborador não encontrado.', 404);
    }

    if (colaborador.status === 'DESLIGADO') {
      throw new AppError(
        'Não é possível gerar folha regular para colaborador com status DESLIGADO.',
        422
      );
    }

    const existente = await this.folhaRepository.findByColaboradorAndCompetencia(
      data.colaborador_id,
      data.competencia
    );

    if (existente && existente.status !== 'RASCUNHO') {
      throw new AppError(
        `A folha da competência ${data.competencia} para este colaborador já está ${existente.status} e não pode ser recalculada.`,
        409
      );
    }

    const anoCompetencia = Number(data.competencia.slice(0, 4));
    const regras = await this.folhaRepository.findRegrasTributarias(anoCompetencia);

    if (regras.length === 0) {
      throw new AppError('Nenhuma tabela tributária ativa encontrada no banco.', 500);
    }

    const calculado = this.calcularHolerite(
      colaborador,
      data.competencia,
      data.adicionais ?? 0,
      data.outros_descontos ?? 0,
      regras
    );

    return this.folhaRepository.upsertRascunho(calculado);
  }

  async gerarLote(competencia: string): Promise<{
    competencia: string;
    gerados: number;
    ignorados_ja_existentes: number;
  }> {
    const [ativos, jaExistentesIds] = await Promise.all([
      this.folhaRepository.findColaboradoresAtivosParaLote(),
      this.folhaRepository.findColaboradoresIdsComFolhaNaCompetencia(competencia),
    ]);

    const pendentes = ativos.filter((c) => !jaExistentesIds.has(c.id));

    if (pendentes.length === 0) {
      return {
        competencia,
        gerados: 0,
        ignorados_ja_existentes: jaExistentesIds.size,
      };
    }

    const anoCompetencia = Number(competencia.slice(0, 4));
    const regras = await this.folhaRepository.findRegrasTributarias(anoCompetencia);

    if (regras.length === 0) {
      throw new AppError('Nenhuma tabela tributária ativa encontrada no banco.', 500);
    }

    const payloads = pendentes.map((colab) =>
      this.calcularHolerite(colab, competencia, 0, 0, regras)
    );

    const gerados = await this.folhaRepository.insertLoteRascunho(payloads);

    return {
      competencia,
      gerados,
      ignorados_ja_existentes: jaExistentesIds.size,
    };
  }

  async atualizarStatus(
    id: number,
    data: AtualizarStatusFolhaDTO
  ): Promise<FolhaPagamentoDetalhada> {
    const holerite = await this.folhaRepository.findById(id);
    if (!holerite) {
      throw new AppError('Holerite não encontrado.', 404);
    }

    if (holerite.status === 'PAGA') {
      throw new AppError('Este holerite já foi pago e está bloqueado para alterações.', 409);
    }

    if (data.status === 'FECHADA' && holerite.status !== 'RASCUNHO') {
      throw new AppError('Apenas holerites em RASCUNHO podem ser fechados.', 409);
    }

    if (data.status === 'PAGA') {
      if (holerite.status !== 'FECHADA') {
        throw new AppError(
          'O holerite precisa estar com status FECHADA antes de ser marcado como PAGA.',
          409
        );
      }
      if (!data.data_pagamento) {
        throw new AppError('Informe data_pagamento (YYYY-MM-DD) ao confirmar o pagamento.', 400);
      }
    }

    return this.folhaRepository.updateStatus(id, data.status, data.data_pagamento);
  }
}