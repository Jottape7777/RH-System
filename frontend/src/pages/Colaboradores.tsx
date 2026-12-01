import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';
import type { UserRole } from '../types/auth';
import type {
  Cargo,
  ColaboradorDetalhado,
  Departamento,
  HistoricoMovimentacao,
  PaginatedResponse,
  RegimeContratacao,
  StatusColaborador,
} from '../types/rh';
import {
  formatCpf,
  formatCurrency,
  formatDate,
  isValidCpf,
} from '../utils/formatters';

type ActiveModal =
  | { type: 'create' }
  | { type: 'edit'; colaborador: ColaboradorDetalhado }
  | { type: 'movimentacao'; colaborador: ColaboradorDetalhado }
  | { type: 'historico'; colaborador: ColaboradorDetalhado }
  | { type: 'desligar'; colaborador: ColaboradorDetalhado }
  | null;

const STATUS_BADGES: Record<StatusColaborador, string> = {
  ATIVO:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  FERIAS:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  AFASTADO:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  DESLIGADO:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
};

export function Colaboradores() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN_RH';

  const [colaboradores, setColaboradores] = useState<ColaboradorDetalhado[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filtros
  const [busca, setBusca] = useState('');
  const [filtroDepto, setFiltroDepto] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<StatusColaborador | ''>('');

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Modal ativo
  const [modal, setModal] = useState<ActiveModal>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Form Admissão
  const [matricula, setMatricula] = useState('');
  const [nomeCompleto, setNomeCompleto] = useState('');
  const [cpf, setCpf] = useState('');
  const [emailCorporativo, setEmailCorporativo] = useState('');
  const [telefone, setTelefone] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [regimeContratacao, setRegimeContratacao] = useState<RegimeContratacao>('CLT');
  const [pisPasep, setPisPasep] = useState('');
  const [ctpsNumero, setCtpsNumero] = useState('');
  const [ctpsSerie, setCtpsSerie] = useState('');
  const [recebeVt, setRecebeVt] = useState(true);
  const [dependentesIrrf, setDependentesIrrf] = useState('0');
  const [dataAdmissao, setDataAdmissao] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [salarioAtual, setSalarioAtual] = useState('');
  const [departamentoId, setDepartamentoId] = useState('');
  const [cargoId, setCargoId] = useState('');
  const [gestorId, setGestorId] = useState('');
  const [roleAcesso, setRoleAcesso] = useState<UserRole>('COLABORADOR');
  const [senhaInicial, setSenhaInicial] = useState('Senha@123');

  // Form Movimentação
  const [cargoNovoId, setCargoNovoId] = useState('');
  const [salarioNovo, setSalarioNovo] = useState('');
  const [motivoMovimentacao, setMotivoMovimentacao] = useState('');

  // Histórico
  const [historico, setHistorico] = useState<HistoricoMovimentacao[]>([]);
  const [loadingHistorico, setLoadingHistorico] = useState(false);

  // Form Desligamento
  const [dataDemissao, setDataDemissao] = useState(
    () => new Date().toISOString().slice(0, 10)
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (busca.trim()) params.set('busca', busca.trim());
      if (filtroDepto) params.set('departamento_id', filtroDepto);
      if (filtroStatus) params.set('status', filtroStatus);

      const [colabRes, deptosRes, cargosRes] = await Promise.all([
        apiRequest<PaginatedResponse<ColaboradorDetalhado>>(
          `/colaboradores?${params.toString()}`
        ),
        apiRequest<Departamento[]>('/departamentos?ativos=true'),
        apiRequest<Cargo[]>('/cargos?ativos=true'),
      ]);

      setColaboradores(colabRes.items);
      setDepartamentos(deptosRes);
      setCargos(cargosRes);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao carregar colaboradores.';
      setFeedback({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }, [busca, filtroDepto, filtroStatus]);

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, [loadData]);

  function closeModal() {
    setModal(null);
    setModalError(null);
  }

  function openCreateModal() {
    setModalError(null);
    setMatricula(`COL-${Date.now().toString().slice(-4)}`);
    setNomeCompleto('');
    setCpf('');
    setEmailCorporativo('');
    setTelefone('');
    setDataNascimento('1996-05-15');
    setRegimeContratacao('CLT');
    setPisPasep('');
    setCtpsNumero('');
    setCtpsSerie('');
    setRecebeVt(true);
    setDependentesIrrf('0');
    setDataAdmissao(new Date().toISOString().slice(0, 10));
    const defaultCargo = cargos[0];
    setDepartamentoId(departamentos[0] ? String(departamentos[0].id) : '');
    setCargoId(defaultCargo ? String(defaultCargo.id) : '');
    setSalarioAtual(defaultCargo ? String(defaultCargo.salario_base) : '');
    setGestorId('');
    setRoleAcesso('COLABORADOR');
    setSenhaInicial('Senha@123');
    setModal({ type: 'create' });
  }

  function openEditModal(colab: ColaboradorDetalhado) {
    setModalError(null);
    setNomeCompleto(colab.nome_completo);
    setTelefone(colab.telefone ?? '');
    setPisPasep(colab.pis_pasep ?? '');
    setCtpsNumero(colab.ctps_numero ?? '');
    setCtpsSerie(colab.ctps_serie ?? '');
    setRecebeVt(Boolean(colab.recebe_vt));
    setDependentesIrrf(String(colab.dependentes_irrf));
    setDepartamentoId(String(colab.departamento_id));
    setGestorId(colab.gestor_id ? String(colab.gestor_id) : '');
    setModal({ type: 'edit', colaborador: colab });
  }

  function openMovimentacaoModal(colab: ColaboradorDetalhado) {
    setModalError(null);
    setCargoNovoId(String(colab.cargo_id));
    setSalarioNovo(String(colab.salario_atual));
    setMotivoMovimentacao('');
    setModal({ type: 'movimentacao', colaborador: colab });
  }

  async function openHistoricoModal(colab: ColaboradorDetalhado) {
    setModalError(null);
    setHistorico([]);
    setLoadingHistorico(true);
    setModal({ type: 'historico', colaborador: colab });

    try {
      const items = await apiRequest<HistoricoMovimentacao[]>(
        `/colaboradores/${colab.id}/historico`
      );
      setHistorico(items);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao carregar histórico.';
      setModalError(message);
    } finally {
      setLoadingHistorico(false);
    }
  }

  function openDesligarModal(colab: ColaboradorDetalhado) {
    setModalError(null);
    setDataDemissao(new Date().toISOString().slice(0, 10));
    setModal({ type: 'desligar', colaborador: colab });
  }

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setModalError(null);

    const cpfDigits = cpf.replace(/\D/g, '');
    if (!isValidCpf(cpfDigits)) {
      setModalError(
        'CPF inválido pelos dígitos verificadores. Gere um CPF válido no 4Devs.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/colaboradores', {
        method: 'POST',
        body: JSON.stringify({
          matricula: matricula.trim().toUpperCase(),
          nome_completo: nomeCompleto.trim(),
          cpf: cpfDigits,
          email_corporativo: emailCorporativo.trim().toLowerCase(),
          telefone: telefone.trim() || null,
          data_nascimento: dataNascimento,
          regime_contratacao: regimeContratacao,
          pis_pasep: pisPasep.replace(/\D/g, '') || null,
          ctps_numero: ctpsNumero.trim() || null,
          ctps_serie: ctpsSerie.trim() || null,
          recebe_vt: recebeVt,
          dependentes_irrf: Number(dependentesIrrf) || 0,
          data_admissao: dataAdmissao,
          salario_atual: Number(salarioAtual.replace(',', '.')),
          departamento_id: Number(departamentoId),
          cargo_id: Number(cargoId),
          gestor_id: gestorId ? Number(gestorId) : null,
          role: roleAcesso,
          senha_inicial: senhaInicial.trim() || 'Senha@123',
        }),
      });

      closeModal();
      setFeedback({
        type: 'success',
        message: `Colaborador ${nomeCompleto.trim()} admitido com sucesso.`,
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao admitir colaborador.';
      setModalError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (modal?.type !== 'edit') return;

    setSubmitting(true);
    setModalError(null);

    try {
      await apiRequest(`/colaboradores/${modal.colaborador.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          nome_completo: nomeCompleto.trim(),
          telefone: telefone.trim() || null,
          pis_pasep: pisPasep.replace(/\D/g, '') || null,
          ctps_numero: ctpsNumero.trim() || null,
          ctps_serie: ctpsSerie.trim() || null,
          recebe_vt: recebeVt,
          dependentes_irrf: Number(dependentesIrrf) || 0,
          departamento_id: Number(departamentoId),
          gestor_id: gestorId ? Number(gestorId) : null,
        }),
      });

      closeModal();
      setFeedback({
        type: 'success',
        message: 'Dados cadastrais atualizados com sucesso.',
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao atualizar cadastro.';
      setModalError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMovimentacaoSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (modal?.type !== 'movimentacao') return;

    setSubmitting(true);
    setModalError(null);

    try {
      await apiRequest(`/colaboradores/${modal.colaborador.id}/movimentacoes`, {
        method: 'POST',
        body: JSON.stringify({
          cargo_novo_id: Number(cargoNovoId),
          salario_novo: Number(salarioNovo.replace(',', '.')),
          motivo: motivoMovimentacao.trim(),
        }),
      });

      closeModal();
      setFeedback({
        type: 'success',
        message: `Movimentação registrada para ${modal.colaborador.nome_completo}.`,
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao registrar movimentação.';
      setModalError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDesligarSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (modal?.type !== 'desligar') return;

    setSubmitting(true);
    setModalError(null);

    try {
      await apiRequest(`/colaboradores/${modal.colaborador.id}/desligar`, {
        method: 'PATCH',
        body: JSON.stringify({ data_demissao: dataDemissao }),
      });

      closeModal();
      setFeedback({
        type: 'success',
        message: `Desligamento de ${modal.colaborador.nome_completo} efetivado e acesso revogado.`,
      });
      await loadData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao efetivar desligamento.';
      setModalError(message);
    } finally {
      setSubmitting(false);
    }
  }

  const cpfDigitsCount = cpf.replace(/\D/g, '').length;
  const cpfIsValid = cpfDigitsCount === 11 && isValidCpf(cpf);
  const selectedCargoObj = cargos.find((c) => c.id === Number(cargoId));
  const colaboradoresAtivos = colaboradores.filter((c) => c.status !== 'DESLIGADO');

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isAdmin
              ? 'Gestão de Colaboradores'
              : user?.role === 'GESTOR'
                ? 'Minha Equipe'
                : 'Meu Cadastro Trabalhista'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Admissão CLT, carteira de trabalho (CTPS/PIS), promoções e desligamento.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-lg shadow-indigo-600/20 transition cursor-pointer self-start sm:self-auto"
          >
            + Admitir Colaborador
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

      {/* Barra de Filtros */}
      {user?.role !== 'COLABORADOR' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs dark:shadow-none grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, CPF ou matrícula..."
            className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
          />

          <select
            value={filtroDepto}
            onChange={(e) => setFiltroDepto(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Todos os Departamentos</option>
            {departamentos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </select>

          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value as StatusColaborador | '')}
            className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Todos os Status</option>
            <option value="ATIVO">Ativo</option>
            <option value="FERIAS">Em Férias</option>
            <option value="AFASTADO">Afastado</option>
            <option value="DESLIGADO">Desligado</option>
          </select>
        </div>
      )}

      {/* Tabela de Colaboradores */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3.5 px-4">Colaborador</th>
                <th className="py-3.5 px-4">Cargo / Depto</th>
                <th className="py-3.5 px-4">Regime & CTPS</th>
                <th className="py-3.5 px-4">Salário Atual</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs"
                  >
                    Carregando quadro de colaboradores...
                  </td>
                </tr>
              ) : colaboradores.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs"
                  >
                    Nenhum colaborador encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                colaboradores.map((colab) => {
                  const isDesligado = colab.status === 'DESLIGADO';
                  return (
                    <tr
                      key={colab.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/30 transition ${
                        isDesligado ? 'opacity-65' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {colab.nome_completo}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                          {colab.matricula} • CPF {formatCpf(colab.cpf)}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="text-slate-800 dark:text-slate-200 font-medium">
                          {colab.cargo_titulo}{' '}
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            ({colab.cargo_nivel})
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {colab.departamento_nome}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2 py-0.5 text-[11px] font-semibold rounded bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                          {colab.regime_contratacao}
                        </span>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {colab.ctps_numero
                            ? `CTPS ${colab.ctps_numero}/${colab.ctps_serie ?? '-'}`
                            : `Adm: ${formatDate(colab.data_admissao)}`}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(colab.salario_atual)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {colab.recebe_vt ? 'VT 6%' : 'Sem VT'} • {colab.dependentes_irrf}{' '}
                          dep.
                        </p>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${STATUS_BADGES[colab.status]}`}
                        >
                          {colab.status}
                        </span>
                        {colab.data_demissao && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-300 mt-1">
                            Saída: {formatDate(colab.data_demissao)}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => void openHistoricoModal(colab)}
                          className="text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white font-medium cursor-pointer"
                        >
                          Histórico
                        </button>

                        {isAdmin && !isDesligado && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(colab)}
                              className="text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => openMovimentacaoModal(colab)}
                              className="text-xs text-amber-600 hover:text-amber-500 dark:text-amber-400 dark:hover:text-amber-300 font-medium cursor-pointer"
                            >
                              Promover
                            </button>
                            {user?.colaboradorId !== colab.id && (
                              <button
                                type="button"
                                onClick={() => openDesligarModal(colab)}
                                className="text-xs text-rose-600 hover:text-rose-500 dark:text-rose-400 dark:hover:text-rose-300 font-medium cursor-pointer"
                              >
                                Desligar
                              </button>
                            )}
                          </>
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

      {/* ==================== MODAIS ==================== */}
      {modal !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Cabeçalho do Modal */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {modal.type === 'create' && 'Admissão de Novo Colaborador'}
                {modal.type === 'edit' &&
                  `Editar Cadastro — ${modal.colaborador.nome_completo}`}
                {modal.type === 'movimentacao' &&
                  `Movimentação / Promoção — ${modal.colaborador.nome_completo}`}
                {modal.type === 'historico' &&
                  `Histórico Salarial e de Cargo — ${modal.colaborador.nome_completo}`}
                {modal.type === 'desligar' &&
                  `Desligamento Contratual — ${modal.colaborador.nome_completo}`}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white text-sm p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6">
              {modalError && (
                <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 text-xs dark:text-rose-200">
                  {modalError}
                </div>
              )}

              {/* 1. MODAL ADMISSÃO */}
              {modal.type === 'create' && (
                <form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Matrícula *
                      </label>
                      <input
                        type="text"
                        required
                        value={matricula}
                        onChange={(e) => setMatricula(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 uppercase focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Nome Completo *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={nomeCompleto}
                        onChange={(e) => setNomeCompleto(e.target.value)}
                        placeholder="Ex: Mariana Costa Silva"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          CPF (4Devs) *
                        </label>
                        {cpfDigitsCount === 11 && (
                          <span
                            className={`text-[10px] font-semibold ${
                              cpfIsValid
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {cpfIsValid ? '✓ Dígitos válidos' : '✕ CPF inválido'}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        maxLength={14}
                        value={cpf}
                        onChange={(e) => setCpf(formatCpf(e.target.value))}
                        placeholder="000.000.000-00"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        E-mail Corporativo *
                      </label>
                      <input
                        type="email"
                        required
                        value={emailCorporativo}
                        onChange={(e) => setEmailCorporativo(e.target.value)}
                        placeholder="colaborador@rhsystem.com.br"
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Data Nascimento *
                      </label>
                      <input
                        type="date"
                        required
                        value={dataNascimento}
                        onChange={(e) => setDataNascimento(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:[color-scheme:dark]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Data Admissão *
                      </label>
                      <input
                        type="date"
                        required
                        value={dataAdmissao}
                        onChange={(e) => setDataAdmissao(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:[color-scheme:dark]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Regime *
                      </label>
                      <select
                        value={regimeContratacao}
                        onChange={(e) =>
                          setRegimeContratacao(e.target.value as RegimeContratacao)
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="CLT">CLT (Carteira Assinada)</option>
                        <option value="ESTAGIO">Estágio</option>
                        <option value="PJ">PJ</option>
                      </select>
                    </div>
                  </div>

                  {/* Carteira de Trabalho e Tributação */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">
                      Carteira de Trabalho & Parâmetros Folha CLT
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          PIS / PASEP
                        </label>
                        <input
                          type="text"
                          maxLength={14}
                          value={pisPasep}
                          onChange={(e) => setPisPasep(e.target.value)}
                          placeholder="11 dígitos"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          CTPS Número
                        </label>
                        <input
                          type="text"
                          value={ctpsNumero}
                          onChange={(e) => setCtpsNumero(e.target.value)}
                          placeholder="7412589"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          CTPS Série
                        </label>
                        <input
                          type="text"
                          value={ctpsSerie}
                          onChange={(e) => setCtpsSerie(e.target.value)}
                          placeholder="0045"
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                          Dependentes IRRF
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={dependentesIrrf}
                          onChange={(e) => setDependentesIrrf(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={recebeVt}
                        onChange={(e) => setRecebeVt(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600"
                      />
                      Optante por Vale-Transporte (desconto legal de até 6% na folha CLT)
                    </label>
                  </div>

                  {/* Lotação e Remuneração */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Departamento *
                      </label>
                      <select
                        required
                        value={departamentoId}
                        onChange={(e) => setDepartamentoId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Selecione...</option>
                        {departamentos.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Cargo *
                      </label>
                      <select
                        required
                        value={cargoId}
                        onChange={(e) => {
                          setCargoId(e.target.value);
                          const chosen = cargos.find(
                            (c) => c.id === Number(e.target.value)
                          );
                          if (chosen) setSalarioAtual(String(chosen.salario_base));
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Selecione...</option>
                        {cargos.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.titulo} ({c.nivel})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Salário Contratual (R$) *
                      </label>
                      <input
                        type="number"
                        required
                        step="0.01"
                        min="0.01"
                        value={salarioAtual}
                        onChange={(e) => setSalarioAtual(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                      {selectedCargoObj && (
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-1">
                          Piso do cargo: {formatCurrency(selectedCargoObj.salario_base)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Acesso ao Portal */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Gestor Direto
                      </label>
                      <select
                        value={gestorId}
                        onChange={(e) => setGestorId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Sem gestor vinculado</option>
                        {colaboradoresAtivos.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome_completo}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Perfil no Sistema
                      </label>
                      <select
                        value={roleAcesso}
                        onChange={(e) => setRoleAcesso(e.target.value as UserRole)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="COLABORADOR">Colaborador</option>
                        <option value="GESTOR">Gestor</option>
                        <option value="ADMIN_RH">Admin RH</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Senha Inicial
                      </label>
                      <input
                        type="text"
                        required
                        minLength={6}
                        value={senhaInicial}
                        onChange={(e) => setSenhaInicial(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs text-white font-medium disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? 'Registrando Admissão...' : 'Confirmar Admissão'}
                    </button>
                  </div>
                </form>
              )}

              {/* 2. MODAL EDIÇÃO */}
              {modal.type === 'edit' && (
                <form onSubmit={handleEditSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Nome Completo
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={nomeCompleto}
                        onChange={(e) => setNomeCompleto(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Telefone
                      </label>
                      <input
                        type="text"
                        value={telefone}
                        onChange={(e) => setTelefone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        PIS / PASEP
                      </label>
                      <input
                        type="text"
                        value={pisPasep}
                        onChange={(e) => setPisPasep(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        CTPS Número
                      </label>
                      <input
                        type="text"
                        value={ctpsNumero}
                        onChange={(e) => setCtpsNumero(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        CTPS Série
                      </label>
                      <input
                        type="text"
                        value={ctpsSerie}
                        onChange={(e) => setCtpsSerie(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Departamento
                      </label>
                      <select
                        value={departamentoId}
                        onChange={(e) => setDepartamentoId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {departamentos.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Gestor Direto
                      </label>
                      <select
                        value={gestorId}
                        onChange={(e) => setGestorId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Sem gestor</option>
                        {colaboradoresAtivos
                          .filter((c) => c.id !== modal.colaborador.id)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nome_completo}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Dependentes IRRF
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={dependentesIrrf}
                        onChange={(e) => setDependentesIrrf(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recebeVt}
                      onChange={(e) => setRecebeVt(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-indigo-600"
                    />
                    Optante por Vale-Transporte (6%)
                  </label>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs text-white font-medium disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? 'Salvando...' : 'Salvar Alterações'}
                    </button>
                  </div>
                </form>
              )}

              {/* 3. MODAL MOVIMENTAÇÃO / PROMOÇÃO */}
              {modal.type === 'movimentacao' && (
                <form onSubmit={handleMovimentacaoSubmit} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex justify-between">
                    <span>
                      Cargo atual: <strong>{modal.colaborador.cargo_titulo}</strong> (
                      {modal.colaborador.cargo_nivel})
                    </span>
                    <span>
                      Salário atual:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(modal.colaborador.salario_atual)}
                      </strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Novo Cargo *
                      </label>
                      <select
                        required
                        value={cargoNovoId}
                        onChange={(e) => {
                          setCargoNovoId(e.target.value);
                          const chosen = cargos.find(
                            (c) => c.id === Number(e.target.value)
                          );
                          if (chosen && Number(salarioNovo) < chosen.salario_base) {
                            setSalarioNovo(String(chosen.salario_base));
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {cargos.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.titulo} ({c.nivel}) — Piso {formatCurrency(c.salario_base)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Novo Salário (R$) *
                      </label>
                      <input
                        type="number"
                        required
                        step="0.01"
                        min="0.01"
                        value={salarioNovo}
                        onChange={(e) => setSalarioNovo(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Motivo da Movimentação (Auditoria) *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={motivoMovimentacao}
                      onChange={(e) => setMotivoMovimentacao(e.target.value)}
                      placeholder="Ex: Promoção por mérito / Dissídio anual"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs text-white font-medium disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? 'Registrando...' : 'Confirmar Movimentação'}
                    </button>
                  </div>
                </form>
              )}

              {/* 4. MODAL HISTÓRICO */}
              {modal.type === 'historico' && (
                <div className="space-y-4">
                  {loadingHistorico ? (
                    <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-6">
                      Carregando trilha de auditoria...
                    </p>
                  ) : historico.length === 0 ? (
                    <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-6 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                      Nenhuma movimentação salarial ou de cargo registrada até o momento.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {historico.map((item) => (
                        <div
                          key={item.id}
                          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>{formatDate(item.data_alteracao)}</span>
                            <span>Por: {item.registrado_por_nome}</span>
                          </div>
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            {item.cargo_anterior_titulo} → {item.cargo_novo_titulo}
                          </p>
                          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                            {formatCurrency(item.salario_anterior)} →{' '}
                            {formatCurrency(item.salario_novo)}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                            Motivo: {item.motivo}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              )}

              {/* 5. MODAL DESLIGAMENTO */}
              {modal.type === 'desligar' && (
                <form onSubmit={handleDesligarSubmit} className="space-y-4">
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-500/30 text-xs dark:text-rose-200 leading-relaxed">
                    Atenção: ao confirmar o desligamento, o status de{' '}
                    <strong>{modal.colaborador.nome_completo}</strong> será alterado para{' '}
                    <strong>DESLIGADO</strong> e o acesso dele ao sistema será revogado
                    imediatamente.
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                      Data de Demissão (Admissão:{' '}
                      {formatDate(modal.colaborador.data_admissao)}) *
                    </label>
                    <input
                      type="date"
                      required
                      value={dataDemissao}
                      onChange={(e) => setDataDemissao(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs text-white font-medium disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? 'Processando...' : 'Confirmar Desligamento'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}