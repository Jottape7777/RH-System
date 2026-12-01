import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { apiRequest } from '../services/api';
import type {
  Cargo,
  ColaboradorDetalhado,
  Departamento,
  FeriasAusenciaDetalhada,
  FolhaPagamentoDetalhada,
  PageKey,
  PaginatedResponse,
} from '../types/rh';
import {
  formatCurrency,
  formatDate,
  getCurrentCompetencia,
} from '../utils/formatters';

interface DashboardProps {
  onNavigate: (page: PageKey) => void;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { user } = useAuth();

  const [competencia, setCompetencia] = useState<string>(getCurrentCompetencia());
  const [colaboradores, setColaboradores] = useState<ColaboradorDetalhado[]>([]);
  const [pendentesAusencia, setPendentesAusencia] = useState<FeriasAusenciaDetalhada[]>([]);
  const [totalPendentesAusencia, setTotalPendentesAusencia] = useState<number>(0);
  const [folhas, setFolhas] = useState<FolhaPagamentoDetalhada[]>([]);
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [colabRes, feriasRes, folhaRes, deptosRes, cargosRes] = await Promise.all([
        apiRequest<PaginatedResponse<ColaboradorDetalhado>>('/colaboradores?limit=100'),
        apiRequest<PaginatedResponse<FeriasAusenciaDetalhada>>(
          '/ferias-ausencias?status=PENDENTE&limit=5'
        ),
        apiRequest<PaginatedResponse<FolhaPagamentoDetalhada>>(
          `/folha-pagamento?competencia=${competencia}&limit=100`
        ),
        apiRequest<Departamento[]>('/departamentos?ativos=true'),
        apiRequest<Cargo[]>('/cargos?ativos=true'),
      ]);

      setColaboradores(colabRes.items);
      setPendentesAusencia(feriasRes.items);
      setTotalPendentesAusencia(feriasRes.total);
      setFolhas(folhaRes.items);
      setDepartamentos(deptosRes);
      setCargos(cargosRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao carregar indicadores.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [competencia]);

  useEffect(() => {
    void Promise.resolve().then(loadDashboardData);
  }, [loadDashboardData]);

  const colaboradoresAtivos = colaboradores.filter((c) => c.status !== 'DESLIGADO');
  const colaboradoresDesligados = colaboradores.filter((c) => c.status === 'DESLIGADO');

  const resumoFolha = folhas.reduce(
    (acc, item) => {
      acc.bruto += Number(item.salario_bruto) + Number(item.adicionais);
      acc.inss += Number(item.desconto_inss);
      acc.irrf += Number(item.desconto_irrf);
      acc.vt += Number(item.desconto_vt);
      acc.fgts += Number(item.fgts_empresa);
      acc.liquido += Number(item.salario_liquido);
      return acc;
    },
    { bruto: 0, inss: 0, irrf: 0, vt: 0, fgts: 0, liquido: 0 }
  );

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Olá, {user?.nome.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Resumo operacional de quadro de pessoal, ausências e folha CLT.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="dash-competencia"
            className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Competência:
          </label>
          <input
            id="dash-competencia"
            type="month"
            value={competencia}
            onChange={(e) => setCompetencia(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 dark:[color-scheme:dark]"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 text-sm dark:text-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadDashboardData()}
            className="px-3 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 text-xs font-medium cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Cards de KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs dark:shadow-none">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {user?.role === 'COLABORADOR' ? 'Meu Status' : 'Quadro Ativo'}
          </span>
          <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2">
            {loading ? '...' : colaboradoresAtivos.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            {colaboradoresDesligados.length > 0
              ? `${colaboradoresDesligados.length} desligado(s) no histórico`
              : 'Nenhum desligamento registrado'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs dark:shadow-none">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Ausências Pendentes
          </span>
          <p className="text-3xl font-bold text-amber-600 dark:text-amber-400 mt-2">
            {loading ? '...' : totalPendentesAusencia}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('ferias')}
            className="text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium mt-2 inline-block cursor-pointer"
          >
            Gerenciar solicitações →
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs dark:shadow-none">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Líquido Folha ({competencia})
          </span>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
            {loading ? '...' : formatCurrency(resumoFolha.liquido)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            {folhas.length} holerite(s) gerado(s) no mês
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs dark:shadow-none">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Estrutura Ativa
          </span>
          <p className="text-3xl font-bold text-slate-900 dark:text-white mt-2">
            {loading ? '...' : `${departamentos.length} / ${cargos.length}`}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            Departamentos e cargos ativos
          </p>
        </div>
      </div>

      {/* Painéis Detalhados */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Painel 1: Resumo Tributário e Encargos da Competência */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs dark:shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Consolidado da Folha ({competencia})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Proventos, retenções legais CLT e FGTS patronal (8%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('folha')}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 dark:bg-indigo-600/20 dark:hover:bg-indigo-600/30 dark:border-indigo-500/30 dark:text-indigo-300 text-xs font-medium transition cursor-pointer"
              >
                Abrir Folha
              </button>
            </div>

            {folhas.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Nenhuma folha processada para <strong>{competencia}</strong>.
                </p>
              </div>
            ) : (
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between py-2 border-b border-slate-200/80 dark:border-slate-800/80">
                  <dt className="text-slate-600 dark:text-slate-400">
                    Total Proventos (Bruto + Adicionais)
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {formatCurrency(resumoFolha.bruto)}
                  </dd>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/80 dark:border-slate-800/80">
                  <dt className="text-slate-600 dark:text-slate-400">Retenção INSS</dt>
                  <dd className="font-medium text-rose-600 dark:text-rose-300">
                    - {formatCurrency(resumoFolha.inss)}
                  </dd>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/80 dark:border-slate-800/80">
                  <dt className="text-slate-600 dark:text-slate-400">Retenção IRRF</dt>
                  <dd className="font-medium text-rose-600 dark:text-rose-300">
                    - {formatCurrency(resumoFolha.irrf)}
                  </dd>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/80 dark:border-slate-800/80">
                  <dt className="text-slate-600 dark:text-slate-400">Vale-Transporte (6%)</dt>
                  <dd className="font-medium text-rose-600 dark:text-rose-300">
                    - {formatCurrency(resumoFolha.vt)}
                  </dd>
                </div>
                <div className="flex justify-between py-2 border-b border-slate-200/80 dark:border-slate-800/80">
                  <dt className="text-slate-600 dark:text-slate-400">
                    FGTS Patronal (8% — encargo empresa)
                  </dt>
                  <dd className="font-medium text-indigo-600 dark:text-indigo-300">
                    {formatCurrency(resumoFolha.fgts)}
                  </dd>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold">
                  <dt className="text-slate-900 dark:text-white">Total Líquido a Pagar</dt>
                  <dd className="text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(resumoFolha.liquido)}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        </div>

        {/* Painel 2: Fila de Aprovações de Férias e Ausências */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs dark:shadow-none flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Férias e Ausências Pendentes
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Solicitações aguardando avaliação do RH
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ferias')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition cursor-pointer"
              >
                Ver todas
              </button>
            </div>

            {pendentesAusencia.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Nenhuma solicitação pendente no momento.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendentesAusencia.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {item.colaborador_nome}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.tipo} • {formatDate(item.data_inicio)} até{' '}
                        {formatDate(item.data_fim)}
                      </p>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                      PENDENTE
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {user?.role === 'ADMIN_RH' && (
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('colaboradores')}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition cursor-pointer"
              >
                + Admitir Colaborador
              </button>
              <button
                type="button"
                onClick={() => onNavigate('estrutura')}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition cursor-pointer"
              >
                Configurar Cargos
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}