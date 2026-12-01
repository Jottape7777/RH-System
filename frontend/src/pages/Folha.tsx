import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';
import type {
  ColaboradorDetalhado,
  FolhaPagamentoDetalhada,
  PaginatedResponse,
  StatusFolha,
} from '../types/rh';
import {
  formatCpf,
  formatCurrency,
  formatDate,
  getCurrentCompetencia,
} from '../utils/formatters';

const STATUS_FOLHA_BADGES: Record<StatusFolha, { label: string; badgeClass: string }> = {
  RASCUNHO: {
    label: 'Rascunho',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  FECHADA: {
    label: 'Fechada',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  PAGA: {
    label: 'Paga',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
};

export function Folha() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_RH';

  const [folhas, setFolhas] = useState<FolhaPagamentoDetalhada[]>([]);
  const [colaboradoresAtivos, setColaboradoresAtivos] = useState<ColaboradorDetalhado[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [processingLote, setProcessingLote] = useState<boolean>(false);

  // Filtros
  const [filtroCompetencia, setFiltroCompetencia] = useState<string>(
    getCurrentCompetencia()
  );
  const [filtroStatus, setFiltroStatus] = useState<StatusFolha | ''>('');

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal Cálculo Individual / Recálculo
  const [individualModalOpen, setIndividualModalOpen] = useState<boolean>(false);
  const [selectedColabId, setSelectedColabId] = useState<string>('');
  const [competenciaIndividual, setCompetenciaIndividual] = useState<string>(
    getCurrentCompetencia()
  );
  const [adicionais, setAdicionais] = useState<string>('0');
  const [outrosDescontos, setOutrosDescontos] = useState<string>('0');
  const [submittingIndividual, setSubmittingIndividual] = useState<boolean>(false);
  const [individualError, setIndividualError] = useState<string | null>(null);

  // Modal Holerite Detalhado
  const [holeriteSelecionado, setHoleriteSelecionado] =
    useState<FolhaPagamentoDetalhada | null>(null);

  // Modal Confirmar Pagamento (FECHADA -> PAGA)
  const [pagamentoModal, setPagamentoModal] =
    useState<FolhaPagamentoDetalhada | null>(null);
  const [dataPagamento, setDataPagamento] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [submittingStatus, setSubmittingStatus] = useState<boolean>(false);
  const [statusModalError, setStatusModalError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (filtroCompetencia) params.set('competencia', filtroCompetencia);
      if (filtroStatus) params.set('status', filtroStatus);

      const folhaPromise = apiRequest<PaginatedResponse<FolhaPagamentoDetalhada>>(
        `/folha-pagamento?${params.toString()}`
      );

      if (isAdmin) {
        const [folhaRes, colabRes] = await Promise.all([
          folhaPromise,
          apiRequest<PaginatedResponse<ColaboradorDetalhado>>('/colaboradores?limit=100'),
        ]);
        setFolhas(folhaRes.items);
        setColaboradoresAtivos(
          colabRes.items.filter((c) => c.status !== 'DESLIGADO')
        );
      } else {
        const folhaRes = await folhaPromise;
        setFolhas(folhaRes.items);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao carregar folha de pagamento.';
      setFeedback({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }, [filtroCompetencia, filtroStatus, isAdmin]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timerId);
  }, [loadData]);

  // --- Processamento em Lote ---
  async function handleGerarLote() {
    const competenciaAlvo = filtroCompetencia || getCurrentCompetencia();
    setProcessingLote(true);
    setFeedback(null);

    try {
      const res = await apiRequest<{
        competencia: string;
        gerados: number;
        ignorados_ja_existentes: number;
      }>('/folha-pagamento/gerar-lote', {
        method: 'POST',
        body: JSON.stringify({ competencia: competenciaAlvo }),
      });

      setFeedback({
        type: 'success',
        message: `Lote ${res.competencia} processado: ${res.gerados} holerite(s) gerado(s) e ${res.ignorados_ja_existentes} já existente(s).`,
      });

      if (!filtroCompetencia) {
        setFiltroCompetencia(competenciaAlvo);
      } else {
        await loadData();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao processar folha em lote.';
      setFeedback({ type: 'error', message });
    } finally {
      setProcessingLote(false);
    }
  }

  // --- Cálculo Individual / Recálculo ---
  function openIndividualModal(existente?: FolhaPagamentoDetalhada) {
    setIndividualError(null);
    if (existente) {
      setSelectedColabId(String(existente.colaborador_id));
      setCompetenciaIndividual(existente.competencia);
      setAdicionais(String(existente.adicionais));
      setOutrosDescontos(String(existente.outros_descontos));
    } else {
      setSelectedColabId(
        colaboradoresAtivos[0] ? String(colaboradoresAtivos[0].id) : ''
      );
      setCompetenciaIndividual(filtroCompetencia || getCurrentCompetencia());
      setAdicionais('0');
      setOutrosDescontos('0');
    }
    setIndividualModalOpen(true);
  }

  async function handleIndividualSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIndividualError(null);
    setSubmittingIndividual(true);

    try {
      const gerado = await apiRequest<FolhaPagamentoDetalhada>(
        '/folha-pagamento/gerar',
        {
          method: 'POST',
          body: JSON.stringify({
            colaborador_id: Number(selectedColabId),
            competencia: competenciaIndividual,
            adicionais: Number(adicionais.replace(',', '.')) || 0,
            outros_descontos: Number(outrosDescontos.replace(',', '.')) || 0,
          }),
        }
      );

      setIndividualModalOpen(false);
      setFeedback({
        type: 'success',
        message: `Holerite de ${gerado.colaborador_nome} (${gerado.competencia}) calculado com sucesso.`,
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao calcular holerite individual.';
      setIndividualError(message);
    } finally {
      setSubmittingIndividual(false);
    }
  }

  // --- Transição de Status (FECHADA / PAGA) ---
  async function handleFecharFolha(item: FolhaPagamentoDetalhada) {
    setFeedback(null);
    try {
      await apiRequest(`/folha-pagamento/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'FECHADA' }),
      });

      setFeedback({
        type: 'success',
        message: `Holerite de ${item.colaborador_nome} (${item.competencia}) fechado para pagamento.`,
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível fechar o holerite.';
      setFeedback({ type: 'error', message });
    }
  }

  function openPagamentoModal(item: FolhaPagamentoDetalhada) {
    setStatusModalError(null);
    setDataPagamento(new Date().toISOString().slice(0, 10));
    setPagamentoModal(item);
  }

  async function handleConfirmarPagamento(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pagamentoModal) return;

    setStatusModalError(null);
    setSubmittingStatus(true);

    try {
      await apiRequest(`/folha-pagamento/${pagamentoModal.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'PAGA',
          data_pagamento: dataPagamento,
        }),
      });

      setPagamentoModal(null);
      setFeedback({
        type: 'success',
        message: `Pagamento de ${pagamentoModal.colaborador_nome} confirmado em ${formatDate(dataPagamento)}.`,
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao confirmar pagamento.';
      setStatusModalError(message);
    } finally {
      setSubmittingStatus(false);
    }
  }

  const totais = folhas.reduce(
    (acc, item) => {
      const proventos = Number(item.salario_bruto) + Number(item.adicionais);
      const descontos =
        Number(item.desconto_inss) +
        Number(item.desconto_irrf) +
        Number(item.desconto_vt) +
        Number(item.outros_descontos);

      acc.proventos += proventos;
      acc.descontos += descontos;
      acc.fgts += Number(item.fgts_empresa);
      acc.liquido += Number(item.salario_liquido);
      return acc;
    },
    { proventos: 0, descontos: 0, fgts: 0, liquido: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isAdmin ? 'Folha de Pagamento' : 'Meus Holerites'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Cálculo trabalhista CLT: INSS progressivo, IRRF por dependentes, VT (6%) e FGTS patronal (8%).
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openIndividualModal()}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-100 text-xs font-medium shadow-xs dark:shadow-none transition cursor-pointer"
            >
              + Lançamento Individual
            </button>

            <button
              type="button"
              disabled={processingLote}
              onClick={() => void handleGerarLote()}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-lg shadow-indigo-600/20 transition disabled:opacity-50 cursor-pointer"
            >
              {processingLote
                ? 'Processando Lote...'
                : `Processar Lote (${filtroCompetencia || getCurrentCompetencia()})`}
            </button>
          </div>
        )}
      </div>

      {/* Feedback */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center justify-between gap-4 ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 dark:text-rose-200'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-500/40 dark:text-emerald-200'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-75 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Resumo Financeiro da Listagem */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-none">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Proventos
          </span>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1.5">
            {formatCurrency(totais.proventos)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-none">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Descontos (INSS/IRRF/VT)
          </span>
          <p className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1.5">
            - {formatCurrency(totais.descontos)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-none">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            FGTS Patronal (8%)
          </span>
          <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400 mt-1.5">
            {formatCurrency(totais.fgts)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-none">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Líquido
          </span>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1.5">
            {formatCurrency(totais.liquido)}
          </p>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-none flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-2 flex-1">
          <input
            type="month"
            value={filtroCompetencia}
            onChange={(e) => setFiltroCompetencia(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:[color-scheme:dark]"
          />
          {filtroCompetencia && (
            <button
              type="button"
              onClick={() => setFiltroCompetencia('')}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer"
            >
              Todas
            </button>
          )}
        </div>

        <select
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value as StatusFolha | '')}
          className="sm:w-64 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Status</option>
          <option value="RASCUNHO">Rascunho</option>
          <option value="FECHADA">Fechada</option>
          <option value="PAGA">Paga</option>
        </select>
      </div>

      {/* Tabela de Holerites */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Colaborador</th>
                <th className="py-3.5 px-4">Comp.</th>
                <th className="py-3.5 px-4">Proventos</th>
                <th className="py-3.5 px-4">Retenções CLT</th>
                <th className="py-3.5 px-4">Líquido</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs"
                  >
                    Carregando holerites...
                  </td>
                </tr>
              ) : folhas.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs"
                  >
                    Nenhum holerite encontrado para o filtro selecionado.
                  </td>
                </tr>
              ) : (
                folhas.map((item) => {
                  const statusInfo = STATUS_FOLHA_BADGES[item.status];
                  const totalProventos =
                    Number(item.salario_bruto) + Number(item.adicionais);
                  const totalDescontos =
                    Number(item.desconto_inss) +
                    Number(item.desconto_irrf) +
                    Number(item.desconto_vt) +
                    Number(item.outros_descontos);

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {item.colaborador_nome}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.colaborador_matricula} • {item.cargo_titulo} (
                          {item.regime_contratacao})
                        </p>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {item.competencia}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {formatCurrency(totalProventos)}
                        </p>
                        {Number(item.adicionais) > 0 && (
                          <p className="text-[11px] text-indigo-600 dark:text-indigo-300">
                            Inclui +{formatCurrency(item.adicionais)} adic.
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-rose-600 dark:text-rose-300">
                          - {formatCurrency(totalDescontos)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          INSS {formatCurrency(item.desconto_inss)} • IRRF{' '}
                          {formatCurrency(item.desconto_irrf)}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(item.salario_liquido)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          FGTS: {formatCurrency(item.fgts_empresa)}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.label}
                        </span>
                        {item.data_pagamento && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Pago: {formatDate(item.data_pagamento)}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setHoleriteSelecionado(item)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition cursor-pointer"
                        >
                          Holerite
                        </button>

                        {isAdmin && item.status === 'RASCUNHO' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openIndividualModal(item)}
                              className="text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium cursor-pointer"
                            >
                              Recalcular
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleFecharFolha(item)}
                              className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 dark:bg-sky-600/20 dark:hover:bg-sky-600/30 dark:border-sky-500/30 dark:text-sky-300 text-xs font-medium transition cursor-pointer"
                            >
                              Fechar
                            </button>
                          </>
                        )}

                        {isAdmin && item.status === 'FECHADA' && (
                          <button
                            type="button"
                            onClick={() => openPagamentoModal(item)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-600/20 dark:hover:bg-emerald-600/30 dark:border-emerald-500/30 dark:text-emerald-300 text-xs font-medium transition cursor-pointer"
                          >
                            Confirmar Pagamento
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================== MODAL DEMONSTRATIVO DE PAGAMENTO (HOLERITE) ==================== */}
      {holeriteSelecionado !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Demonstrativo de Pagamento — Competência{' '}
                  {holeriteSelecionado.competencia}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recibo analítico de vencimentos e retenções
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHoleriteSelecionado(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-sm p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Cabeçalho do Colaborador */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Colaborador
                  </span>
                  <strong className="text-slate-900 dark:text-white text-sm">
                    {holeriteSelecionado.colaborador_nome}
                  </strong>
                  <span className="text-slate-500 dark:text-slate-400 block mt-0.5">
                    Matrícula: {holeriteSelecionado.colaborador_matricula} • CPF:{' '}
                    {formatCpf(holeriteSelecionado.colaborador_cpf)}
                  </span>
                </div>

                <div className="sm:text-right">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Lotação / Regime
                  </span>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {holeriteSelecionado.cargo_titulo}
                  </strong>
                  <span className="text-slate-500 dark:text-slate-400 block mt-0.5">
                    {holeriteSelecionado.departamento_nome} • Contrato{' '}
                    {holeriteSelecionado.regime_contratacao}
                  </span>
                </div>
              </div>

              {/* Tabela de Eventos */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <th className="py-2.5 px-4">Cód.</th>
                      <th className="py-2.5 px-4">Descrição do Evento</th>
                      <th className="py-2.5 px-4 text-right">Proventos</th>
                      <th className="py-2.5 px-4 text-right">Descontos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    <tr>
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                        001
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                        Salário Base Contratual
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-slate-900 dark:text-white">
                        {formatCurrency(holeriteSelecionado.salario_bruto)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-400 dark:text-slate-500">
                        —
                      </td>
                    </tr>

                    {Number(holeriteSelecionado.adicionais) > 0 && (
                      <tr>
                        <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                          015
                        </td>
                        <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                          Adicionais / Horas Extras / Gratificações
                        </td>
                        <td className="py-2.5 px-4 text-right font-medium text-slate-900 dark:text-white">
                          {formatCurrency(holeriteSelecionado.adicionais)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-slate-400 dark:text-slate-500">
                          —
                        </td>
                      </tr>
                    )}

                    <tr>
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                        101
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                        INSS Previdência Social
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-400 dark:text-slate-500">
                        —
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-rose-600 dark:text-rose-300">
                        {formatCurrency(holeriteSelecionado.desconto_inss)}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                        102
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                        IRRF Imposto de Renda Retido na Fonte
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-400 dark:text-slate-500">
                        —
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-rose-600 dark:text-rose-300">
                        {formatCurrency(holeriteSelecionado.desconto_irrf)}
                      </td>
                    </tr>

                    <tr>
                      <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                        108
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                        Vale-Transporte (Cota Colaborador 6%)
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-400 dark:text-slate-500">
                        —
                      </td>
                      <td className="py-2.5 px-4 text-right font-medium text-rose-600 dark:text-rose-300">
                        {formatCurrency(holeriteSelecionado.desconto_vt)}
                      </td>
                    </tr>

                    {Number(holeriteSelecionado.outros_descontos) > 0 && (
                      <tr>
                        <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                          120
                        </td>
                        <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                          Outros Descontos / Adiantamentos
                        </td>
                        <td className="py-2.5 px-4 text-right text-slate-400 dark:text-slate-500">
                          —
                        </td>
                        <td className="py-2.5 px-4 text-right font-medium text-rose-600 dark:text-rose-300">
                          {formatCurrency(holeriteSelecionado.outros_descontos)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Rodapé de Totais e FGTS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    FGTS do Mês (8% Patronal)
                  </span>
                  <strong className="text-sm text-indigo-600 dark:text-indigo-300">
                    {formatCurrency(holeriteSelecionado.fgts_empresa)}
                  </strong>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Total de Descontos
                  </span>
                  <strong className="text-sm text-rose-600 dark:text-rose-300">
                    {formatCurrency(
                      Number(holeriteSelecionado.desconto_inss) +
                        Number(holeriteSelecionado.desconto_irrf) +
                        Number(holeriteSelecionado.desconto_vt) +
                        Number(holeriteSelecionado.outros_descontos)
                    )}
                  </strong>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-500/30">
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-200 block">
                    Valor Líquido a Receber
                  </span>
                  <strong className="text-base text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(holeriteSelecionado.salario_liquido)}
                  </strong>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Situação:{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {STATUS_FOLHA_BADGES[holeriteSelecionado.status].label}
                  </strong>
                  {holeriteSelecionado.data_pagamento &&
                    ` em ${formatDate(holeriteSelecionado.data_pagamento)}`}
                </span>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 dark:bg-indigo-600/20 dark:hover:bg-indigo-600/30 dark:border-indigo-500/30 dark:text-indigo-300 text-xs font-medium cursor-pointer"
                  >
                    Imprimir / Salvar PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setHoleriteSelecionado(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL CÁLCULO INDIVIDUAL ==================== */}
      {individualModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Calcular / Recalcular Holerite
              </h2>
              <button
                type="button"
                onClick={() => setIndividualModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-sm p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleIndividualSubmit} className="p-6 space-y-4">
              {individualError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 text-xs dark:text-rose-200">
                  {individualError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Colaborador *
                </label>
                <select
                  required
                  value={selectedColabId}
                  onChange={(e) => setSelectedColabId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="">Selecione...</option>
                  {colaboradoresAtivos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome_completo} ({c.regime_contratacao} —{' '}
                      {formatCurrency(c.salario_atual)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Competência *
                </label>
                <input
                  type="month"
                  required
                  value={competenciaIndividual}
                  onChange={(e) => setCompetenciaIndividual(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Adicionais (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={adicionais}
                    onChange={(e) => setAdicionais(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Outros Descontos (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={outrosDescontos}
                    onChange={(e) => setOutrosDescontos(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIndividualModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingIndividual}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs text-white font-medium disabled:opacity-50 cursor-pointer"
                >
                  {submittingIndividual ? 'Calculando...' : 'Gerar Holerite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL CONFIRMAR PAGAMENTO ==================== */}
      {pagamentoModal !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Confirmar Pagamento de Folha
              </h2>
              <button
                type="button"
                onClick={() => setPagamentoModal(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-sm p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmarPagamento} className="p-6 space-y-4">
              {statusModalError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 text-xs dark:text-rose-200">
                  {statusModalError}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <p>
                  Colaborador: <strong>{pagamentoModal.colaborador_nome}</strong>
                </p>
                <p>
                  Competência: <strong>{pagamentoModal.competencia}</strong>
                </p>
                <p>
                  Valor Líquido:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(pagamentoModal.salario_liquido)}
                  </strong>
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Data Efetiva do Pagamento *
                </label>
                <input
                  type="date"
                  required
                  value={dataPagamento}
                  onChange={(e) => setDataPagamento(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPagamentoModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingStatus}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs text-white font-medium disabled:opacity-50 cursor-pointer"
                >
                  {submittingStatus ? 'Confirmando...' : 'Marcar como Paga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}