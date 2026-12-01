import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';
import type { Cargo, Departamento, NivelCargo } from '../types/rh';
import { formatCurrency } from '../utils/formatters';

const NIVEIS_CARGO: { value: NivelCargo; label: string; badgeClass: string }[] = [
  {
    value: 'JUNIOR',
    label: 'Júnior',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  {
    value: 'PLENO',
    label: 'Pleno',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  },
  {
    value: 'SENIOR',
    label: 'Sênior',
    badgeClass:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  },
  {
    value: 'GESTAO',
    label: 'Gestão',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
];

export function Estrutura() {
  const { user } = useAuth();

  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [showInativos, setShowInativos] = useState<boolean>(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Estados do formulário de Departamento
  const [editingDeptoId, setEditingDeptoId] = useState<number | null>(null);
  const [deptoNome, setDeptoNome] = useState('');
  const [deptoCentroCusto, setDeptoCentroCusto] = useState('');
  const [savingDepto, setSavingDepto] = useState(false);

  // Estados do formulário de Cargo
  const [editingCargoId, setEditingCargoId] = useState<number | null>(null);
  const [cargoTitulo, setCargoTitulo] = useState('');
  const [cargoNivel, setCargoNivel] = useState<NivelCargo>('PLENO');
  const [cargoSalarioBase, setCargoSalarioBase] = useState('');
  const [savingCargo, setSavingCargo] = useState(false);

  const loadEstrutura = useCallback(async () => {
    setLoading(true);
    try {
      const query = showInativos ? '' : '?ativos=true';
      const [deptosRes, cargosRes] = await Promise.all([
        apiRequest<Departamento[]>(`/departamentos${query}`),
        apiRequest<Cargo[]>(`/cargos${query}`),
      ]);
      setDepartamentos(deptosRes);
      setCargos(cargosRes);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao carregar estrutura organizacional.';
      setFeedback({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }, [showInativos]);

  useEffect(() => {
    void Promise.resolve().then(loadEstrutura);
  }, [loadEstrutura]);

  if (user?.role !== 'ADMIN_RH') {
    return (
      <div className="bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-500/40 rounded-2xl p-6 dark:text-rose-200 text-sm">
        Acesso restrito: apenas administradores do RH podem gerenciar departamentos e cargos.
      </div>
    );
  }

  function startEditDepto(depto: Departamento) {
    setFeedback(null);
    setEditingDeptoId(depto.id);
    setDeptoNome(depto.nome);
    setDeptoCentroCusto(depto.centro_custo);
  }

  function cancelEditDepto() {
    setEditingDeptoId(null);
    setDeptoNome('');
    setDeptoCentroCusto('');
  }

  async function handleDeptoSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingDepto(true);
    setFeedback(null);

    try {
      if (editingDeptoId !== null) {
        await apiRequest<Departamento>(`/departamentos/${editingDeptoId}`, {
          method: 'PUT',
          body: JSON.stringify({
            nome: deptoNome.trim(),
            centro_custo: deptoCentroCusto.trim().toUpperCase(),
          }),
        });
        setFeedback({ type: 'success', message: 'Departamento atualizado com sucesso.' });
      } else {
        await apiRequest<Departamento>('/departamentos', {
          method: 'POST',
          body: JSON.stringify({
            nome: deptoNome.trim(),
            centro_custo: deptoCentroCusto.trim().toUpperCase(),
          }),
        });
        setFeedback({ type: 'success', message: 'Departamento cadastrado com sucesso.' });
      }

      cancelEditDepto();
      await loadEstrutura();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar departamento.';
      setFeedback({ type: 'error', message });
    } finally {
      setSavingDepto(false);
    }
  }

  async function handleToggleDeptoStatus(depto: Departamento) {
    setFeedback(null);
    const isAtivo = Boolean(depto.ativo);

    try {
      if (isAtivo) {
        await apiRequest(`/departamentos/${depto.id}`, { method: 'DELETE' });
        setFeedback({
          type: 'success',
          message: `Departamento "${depto.nome}" inativado.`,
        });
      } else {
        await apiRequest(`/departamentos/${depto.id}`, {
          method: 'PUT',
          body: JSON.stringify({ ativo: true }),
        });
        setFeedback({
          type: 'success',
          message: `Departamento "${depto.nome}" reativado.`,
        });
      }
      await loadEstrutura();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível alterar o status do departamento.';
      setFeedback({ type: 'error', message });
    }
  }

  function startEditCargo(cargo: Cargo) {
    setFeedback(null);
    setEditingCargoId(cargo.id);
    setCargoTitulo(cargo.titulo);
    setCargoNivel(cargo.nivel);
    setCargoSalarioBase(String(cargo.salario_base));
  }

  function cancelEditCargo() {
    setEditingCargoId(null);
    setCargoTitulo('');
    setCargoNivel('PLENO');
    setCargoSalarioBase('');
  }

  async function handleCargoSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingCargo(true);
    setFeedback(null);

    const salarioNumerico = Number(cargoSalarioBase.replace(',', '.'));

    try {
      if (editingCargoId !== null) {
        await apiRequest<Cargo>(`/cargos/${editingCargoId}`, {
          method: 'PUT',
          body: JSON.stringify({
            titulo: cargoTitulo.trim(),
            nivel: cargoNivel,
            salario_base: salarioNumerico,
          }),
        });
        setFeedback({ type: 'success', message: 'Cargo atualizado com sucesso.' });
      } else {
        await apiRequest<Cargo>('/cargos', {
          method: 'POST',
          body: JSON.stringify({
            titulo: cargoTitulo.trim(),
            nivel: cargoNivel,
            salario_base: salarioNumerico,
          }),
        });
        setFeedback({ type: 'success', message: 'Cargo cadastrado com sucesso.' });
      }

      cancelEditCargo();
      await loadEstrutura();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao salvar cargo.';
      setFeedback({ type: 'error', message });
    } finally {
      setSavingCargo(false);
    }
  }

  async function handleToggleCargoStatus(cargo: Cargo) {
    setFeedback(null);
    const isAtivo = Boolean(cargo.ativo);

    try {
      if (isAtivo) {
        await apiRequest(`/cargos/${cargo.id}`, { method: 'DELETE' });
        setFeedback({
          type: 'success',
          message: `Cargo "${cargo.titulo} (${cargo.nivel})" inativado.`,
        });
      } else {
        await apiRequest(`/cargos/${cargo.id}`, {
          method: 'PUT',
          body: JSON.stringify({ ativo: true }),
        });
        setFeedback({
          type: 'success',
          message: `Cargo "${cargo.titulo} (${cargo.nivel})" reativado.`,
        });
      }
      await loadEstrutura();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível alterar o status do cargo.';
      setFeedback({ type: 'error', message });
    }
  }

  function getNivelBadge(nivel: NivelCargo) {
    const found = NIVEIS_CARGO.find((n) => n.value === nivel);
    return (
      <span
        className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
          found?.badgeClass ??
          'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
        }`}
      >
        {found?.label ?? nivel}
      </span>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Departamentos & Cargos
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Centros de custo, planos de carreira e pisos salariais (piso mínimo CLT: R$ 1.621,00).
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3.5 py-2 rounded-xl shadow-xs dark:shadow-none cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showInativos}
            onChange={(e) => setShowInativos(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-indigo-600 focus:ring-indigo-500"
          />
          Exibir registros inativos
        </label>
      </div>

      {/* Feedback Global da Página */}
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

      {/* Grid Principal: Departamentos | Cargos */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* ==================== BLOCO 1: DEPARTAMENTOS ==================== */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {editingDeptoId !== null ? 'Editar Departamento' : 'Novo Departamento'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Unidades organizacionais e códigos de centro de custo
            </p>

            <form onSubmit={handleDeptoSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="depto-nome"
                    className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Nome do Departamento
                  </label>
                  <input
                    id="depto-nome"
                    type="text"
                    required
                    minLength={2}
                    value={deptoNome}
                    onChange={(e) => setDeptoNome(e.target.value)}
                    placeholder="Ex: Recursos Humanos"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="depto-cc"
                    className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Centro de Custo
                  </label>
                  <input
                    id="depto-cc"
                    type="text"
                    required
                    minLength={2}
                    maxLength={20}
                    value={deptoCentroCusto}
                    onChange={(e) => setDeptoCentroCusto(e.target.value)}
                    placeholder="CC-200"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 uppercase placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingDepto}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition disabled:opacity-50 cursor-pointer"
                >
                  {savingDepto
                    ? 'Salvando...'
                    : editingDeptoId !== null
                      ? 'Salvar Alterações'
                      : '+ Cadastrar Departamento'}
                </button>

                {editingDeptoId !== null && (
                  <button
                    type="button"
                    onClick={cancelEditDepto}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Lista de Departamentos */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Departamento</th>
                  <th className="py-3 px-4">Centro Custo</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
                {loading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs"
                    >
                      Carregando departamentos...
                    </td>
                  </tr>
                ) : departamentos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs"
                    >
                      Nenhum departamento encontrado.
                    </td>
                  </tr>
                ) : (
                  departamentos.map((depto) => {
                    const isAtivo = Boolean(depto.ativo);
                    return (
                      <tr
                        key={depto.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition"
                      >
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                          <span className="text-xs text-slate-400 dark:text-slate-500 mr-1.5">
                            #{depto.id}
                          </span>
                          {depto.nome}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {depto.centro_custo}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                              isAtivo
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                            }`}
                          >
                            {isAtivo ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditDepto(depto)}
                            className="text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium cursor-pointer"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleDeptoStatus(depto)}
                            className={`text-xs font-medium cursor-pointer ${
                              isAtivo
                                ? 'text-rose-600 hover:text-rose-500 dark:text-rose-400 dark:hover:text-rose-300'
                                : 'text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300'
                            }`}
                          >
                            {isAtivo ? 'Inativar' : 'Reativar'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ==================== BLOCO 2: CARGOS E PISOS ==================== */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs dark:shadow-none overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {editingCargoId !== null ? 'Editar Cargo' : 'Novo Cargo'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Definição de nível hierárquico e piso salarial contratual
            </p>

            <form onSubmit={handleCargoSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="cargo-titulo"
                  className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  Título do Cargo
                </label>
                <input
                  id="cargo-titulo"
                  type="text"
                  required
                  minLength={2}
                  value={cargoTitulo}
                  onChange={(e) => setCargoTitulo(e.target.value)}
                  placeholder="Ex: Analista de Departamento Pessoal"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cargo-nivel"
                    className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Nível
                  </label>
                  <select
                    id="cargo-nivel"
                    value={cargoNivel}
                    onChange={(e) => setCargoNivel(e.target.value as NivelCargo)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  >
                    {NIVEIS_CARGO.map((n) => (
                      <option key={n.value} value={n.value}>
                        {n.label} ({n.value})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cargo-salario"
                    className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Salário Base (R$)
                  </label>
                  <input
                    id="cargo-salario"
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={cargoSalarioBase}
                    onChange={(e) => setCargoSalarioBase(e.target.value)}
                    placeholder="3500.00"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={savingCargo}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition disabled:opacity-50 cursor-pointer"
                >
                  {savingCargo
                    ? 'Salvando...'
                    : editingCargoId !== null
                      ? 'Salvar Alterações'
                      : '+ Cadastrar Cargo'}
                </button>

                {editingCargoId !== null && (
                  <button
                    type="button"
                    onClick={cancelEditCargo}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Lista de Cargos */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Cargo</th>
                  <th className="py-3 px-4">Nível</th>
                  <th className="py-3 px-4">Piso Salarial</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70 text-sm">
                {loading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs"
                    >
                      Carregando cargos...
                    </td>
                  </tr>
                ) : cargos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs"
                    >
                      Nenhum cargo encontrado.
                    </td>
                  </tr>
                ) : (
                  cargos.map((cargo) => {
                    const isAtivo = Boolean(cargo.ativo);
                    return (
                      <tr
                        key={cargo.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/30 transition ${
                          !isAtivo ? 'opacity-60' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                          <span className="text-xs text-slate-400 dark:text-slate-500 mr-1.5">
                            #{cargo.id}
                          </span>
                          {cargo.titulo}
                          {!isAtivo && (
                            <span className="ml-2 text-[10px] uppercase text-slate-400">
                              (Inativo)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">{getNivelBadge(cargo.nivel)}</td>
                        <td className="py-3 px-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatCurrency(cargo.salario_base)}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditCargo(cargo)}
                            className="text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium cursor-pointer"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleCargoStatus(cargo)}
                            className={`text-xs font-medium cursor-pointer ${
                              isAtivo
                                ? 'text-rose-600 hover:text-rose-500 dark:text-rose-400 dark:hover:text-rose-300'
                                : 'text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300'
                            }`}
                          >
                            {isAtivo ? 'Inativar' : 'Reativar'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}