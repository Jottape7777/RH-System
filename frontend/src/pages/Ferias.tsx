import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';
import type {
  ColaboradorDetalhado,
  FeriasAusenciaDetalhada,
  PaginatedResponse,
  StatusAusencia,
  TipoAusencia,
} from '../types/rh';
import { formatDate } from '../utils/formatters';

const TIPO_BADGES: Record<TipoAusencia, { label: string; badgeClass: string }> = {
  FERIAS: {
    label: 'Férias',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  ATESTADO: {
    label: 'Atestado Médico',
    badgeClass:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  },
  LICENCA: {
    label: 'Licença',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  },
};

const STATUS_BADGES: Record<StatusAusencia, string> = {
  PENDENTE:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  APROVADO:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  REJEITADO:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
};

function calcularDiasCorridos(dataInicio: string, dataFim: string): number {
  const inicio = new Date(`${String(dataInicio).slice(0, 10)}T00:00:00`);
  const fim = new Date(`${String(dataFim).slice(0, 10)}T00:00:00`);
  const diffMs = fim.getTime() - inicio.getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

export function Ferias() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_RH';

  const [ausencias, setAusencias] = useState<FeriasAusenciaDetalhada[]>([]);
  const [colaboradoresAtivos, setColaboradoresAtivos] = useState<ColaboradorDetalhado[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filtros
  const [filtroTipo, setFiltroTipo] = useState<TipoAusencia | ''>('');
  const [filtroStatus, setFiltroStatus] = useState<StatusAusencia | ''>('');

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal Nova Solicitação
  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [colaboradorId, setColaboradorId] = useState<string>('');
  const [tipo, setTipo] = useState<TipoAusencia>('FERIAS');
  const [dataInicio, setDataInicio] = useState<string>('');
  const [dataFim, setDataFim] = useState<string>('');
  const [observacao, setObservacao] = useState<string>('');
  const [submittingCreate, setSubmittingCreate] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Modal Avaliação (Aprovar / Rejeitar)
  const [avaliacaoModal, setAvaliacaoModal] = useState<{
    item: FeriasAusenciaDetalhada;
    decisao: 'APROVADO' | 'REJEITADO';
  } | null>(null);
  const [observacaoAvaliacao, setObservacaoAvaliacao] = useState<string>('');
  const [submittingAvaliacao, setSubmittingAvaliacao] = useState<boolean>(false);
  const [avaliacaoError, setAvaliacaoError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (filtroTipo) params.set('tipo', filtroTipo);
      if (filtroStatus) params.set('status', filtroStatus);

      const feriasPromise = apiRequest<PaginatedResponse<FeriasAusenciaDetalhada>>(
        `/ferias-ausencias?${params.toString()}`
      );

      if (isAdmin) {
        const [feriasRes, colabRes] = await Promise.all([
          feriasPromise,
          apiRequest<PaginatedResponse<ColaboradorDetalhado>>('/colaboradores?limit=100'),
        ]);
        setAusencias(feriasRes.items);
        setColaboradoresAtivos(
          colabRes.items.filter((c) => c.status === 'ATIVO')
        );
      } else {
        const feriasRes = await feriasPromise;
        setAusencias(feriasRes.items);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao carregar férias e ausências.';
      setFeedback({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }, [filtroTipo, filtroStatus, isAdmin]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadData();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadData]);

  function openCreateModal() {
    setCreateError(null);
    setColaboradorId(colaboradoresAtivos[0] ? String(colaboradoresAtivos[0].id) : '');
    setTipo('FERIAS');
    const hoje = new Date().toISOString().slice(0, 10);
    setDataInicio(hoje);
    setDataFim(hoje);
    setObservacao('');
    setCreateModalOpen(true);
  }

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);
    setSubmittingCreate(true);

    try {
      await apiRequest('/ferias-ausencias', {
        method: 'POST',
        body: JSON.stringify({
          ...(isAdmin && colaboradorId ? { colaborador_id: Number(colaboradorId) } : {}),
          tipo,
          data_inicio: dataInicio,
          data_fim: dataFim,
          observacao: observacao.trim() || null,
        }),
      });

      setCreateModalOpen(false);
      setFeedback({
        type: 'success',
        message: 'Solicitação de ausência registrada com status PENDENTE.',
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível registrar a solicitação.';
      setCreateError(message);
    } finally {
      setSubmittingCreate(false);
    }
  }

  function openAvaliacaoModal(
    item: FeriasAusenciaDetalhada,
    decisao: 'APROVADO' | 'REJEITADO'
  ) {
    setAvaliacaoError(null);
    setObservacaoAvaliacao(item.observacao ?? '');
    setAvaliacaoModal({ item, decisao });
  }

  async function handleAvaliacaoSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!avaliacaoModal) return;

    setAvaliacaoError(null);
    setSubmittingAvaliacao(true);

    try {
      await apiRequest(`/ferias-ausencias/${avaliacaoModal.item.id}/avaliar`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: avaliacaoModal.decisao,
          observacao: observacaoAvaliacao.trim() || null,
        }),
      });

      const acaoTexto =
        avaliacaoModal.decisao === 'APROVADO' ? 'aprovada' : 'rejeitada';
      setAvaliacaoModal(null);
      setFeedback({
        type: 'success',
        message: `Solicitação de ${avaliacaoModal.item.colaborador_nome} ${acaoTexto} com sucesso.`,
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao avaliar solicitação.';
      setAvaliacaoError(message);
    } finally {
      setSubmittingAvaliacao(false);
    }
  }

  const diasPreview = calcularDiasCorridos(dataInicio, dataFim);
  const podeSolicitar = isAdmin || Boolean(user?.colaboradorId);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Férias & Ausências
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Controle de férias programadas, atestados médicos e licenças com validação de conflitos.
          </p>
        </div>

        {podeSolicitar && (
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-lg shadow-indigo-600/20 transition cursor-pointer self-start sm:self-auto"
          >
            + Nova Solicitação
          </button>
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

      {/* Filtros */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-none grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value as TipoAusencia | '')}
          className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Tipos de Ausência</option>
          <option value="FERIAS">Férias</option>
          <option value="ATESTADO">Atestado Médico</option>
          <option value="LICENCA">Licença</option>
        </select>

        <select
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value as StatusAusencia | '')}
          className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
        >
          <option value="">Todos os Status</option>
          <option value="PENDENTE">Pendente de Aprovação</option>
          <option value="APROVADO">Aprovado</option>
          <option value="REJEITADO">Rejeitado</option>
        </select>
      </div>

      {/* Tabela de Solicitações */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Colaborador</th>
                <th className="py-3.5 px-4">Tipo</th>
                <th className="py-3.5 px-4">Período</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Avaliador / Obs.</th>
                {isAdmin && <th className="py-3.5 px-4 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 6 : 5}
                    className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs"
                  >
                    Carregando registros de férias e ausências...
                  </td>
                </tr>
              ) : ausencias.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 6 : 5}
                    className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs"
                  >
                    Nenhuma solicitação encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                ausencias.map((item) => {
                  const tipoInfo = TIPO_BADGES[item.tipo];
                  const dias = calcularDiasCorridos(item.data_inicio, item.data_fim);
                  const podeAvaliar =
                    isAdmin &&
                    item.status === 'PENDENTE' &&
                    user?.colaboradorId !== item.colaborador_id;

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
                          {item.colaborador_matricula} • {item.departamento_nome}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${tipoInfo.badgeClass}`}
                        >
                          {tipoInfo.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-slate-800 dark:text-slate-200 font-medium">
                          {formatDate(item.data_inicio)} até {formatDate(item.data_fim)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {dias} {dias === 1 ? 'dia corrido' : 'dias corridos'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${STATUS_BADGES[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        {item.aprovador_nome && (
                          <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                            Por: {item.aprovador_nome}
                          </p>
                        )}
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.observacao || 'Sem observações'}
                        </p>
                      </td>

                      {isAdmin && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                          {podeAvaliar ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openAvaliacaoModal(item, 'APROVADO')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 dark:bg-emerald-600/20 dark:hover:bg-emerald-600/30 dark:border-emerald-500/30 dark:text-emerald-300 text-xs font-medium transition cursor-pointer"
                              >
                                Aprovar
                              </button>
                              <button
                                type="button"
                                onClick={() => openAvaliacaoModal(item, 'REJEITADO')}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 dark:bg-rose-600/20 dark:hover:bg-rose-600/30 dark:border-rose-500/30 dark:text-rose-300 text-xs font-medium transition cursor-pointer"
                              >
                                Rejeitar
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              —
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================== MODAL NOVA SOLICITAÇÃO ==================== */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Registrar Férias ou Ausência
              </h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-sm p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4">
              {createError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 text-xs dark:text-rose-200">
                  {createError}
                </div>
              )}

              {isAdmin && (
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Colaborador Ativo *
                  </label>
                  <select
                    required
                    value={colaboradorId}
                    onChange={(e) => setColaboradorId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Selecione o colaborador...</option>
                    {colaboradoresAtivos.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome_completo} ({c.matricula})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Tipo de Solicitação *
                </label>
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as TipoAusencia)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="FERIAS">Férias</option>
                  <option value="ATESTADO">Atestado Médico</option>
                  <option value="LICENCA">Licença</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Data de Início *
                  </label>
                  <input
                    type="date"
                    required
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:[color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Data de Término *
                  </label>
                  <input
                    type="date"
                    required
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:[color-scheme:dark]"
                  />
                </div>
              </div>

              {diasPreview > 0 && (
                <div className="px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 dark:bg-indigo-950/40 dark:border-indigo-500/20 text-xs dark:text-indigo-200">
                  Duração calculada: <strong>{diasPreview}</strong>{' '}
                  {diasPreview === 1 ? 'dia corrido' : 'dias corridos'}.
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Observação
                </label>
                <textarea
                  rows={3}
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Detalhes adicionais sobre o período solicitado..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs text-white font-medium disabled:opacity-50 cursor-pointer"
                >
                  {submittingCreate ? 'Enviando...' : 'Enviar Solicitação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL AVALIAÇÃO RH ==================== */}
      {avaliacaoModal !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {avaliacaoModal.decisao === 'APROVADO'
                  ? 'Aprovar Solicitação'
                  : 'Rejeitar Solicitação'}
              </h2>
              <button
                type="button"
                onClick={() => setAvaliacaoModal(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-sm p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAvaliacaoSubmit} className="p-6 space-y-4">
              {avaliacaoError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 text-xs dark:text-rose-200">
                  {avaliacaoError}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <p>
                  Colaborador: <strong>{avaliacaoModal.item.colaborador_nome}</strong>
                </p>
                <p>
                  Período:{' '}
                  <strong>
                    {formatDate(avaliacaoModal.item.data_inicio)} até{' '}
                    {formatDate(avaliacaoModal.item.data_fim)}
                  </strong>
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Parecer / Observação do RH
                </label>
                <textarea
                  rows={3}
                  value={observacaoAvaliacao}
                  onChange={(e) => setObservacaoAvaliacao(e.target.value)}
                  placeholder="Justificativa ou observação da avaliação..."
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAvaliacaoModal(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingAvaliacao}
                  className={`px-5 py-2 rounded-xl text-xs text-white font-medium disabled:opacity-50 cursor-pointer ${
                    avaliacaoModal.decisao === 'APROVADO'
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {submittingAvaliacao
                    ? 'Processando...'
                    : avaliacaoModal.decisao === 'APROVADO'
                      ? 'Confirmar Aprovação'
                      : 'Confirmar Rejeição'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}