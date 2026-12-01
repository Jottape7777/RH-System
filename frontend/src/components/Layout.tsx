import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import type { UserRole } from '../types/auth';
import type { PageKey } from '../types/rh';

interface LayoutProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  children: ReactNode;
}

interface NavItem {
  key: PageKey;
  label: string;
  subtitle: string;
  allowedRoles: UserRole[];
}

const ROLE_LABELS: Record<UserRole, { text: string; badgeClass: string }> = {
  ADMIN_RH: {
    text: 'Administrador RH',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  },
  GESTOR: {
    text: 'Gestor de Equipe',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  COLABORADOR: {
    text: 'Colaborador',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
};

export function Layout({ activePage, onNavigate, children }: LayoutProps) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) return null;

  const navItems: NavItem[] = [
    {
      key: 'dashboard',
      label: 'Visão Geral',
      subtitle: 'Indicadores e pendências',
      allowedRoles: ['ADMIN_RH', 'GESTOR', 'COLABORADOR'],
    },
    {
      key: 'estrutura',
      label: 'Departamentos & Cargos',
      subtitle: 'Centros de custo e pisos',
      allowedRoles: ['ADMIN_RH'],
    },
    {
      key: 'colaboradores',
      label:
        user.role === 'ADMIN_RH'
          ? 'Colaboradores'
          : user.role === 'GESTOR'
            ? 'Minha Equipe'
            : 'Meu Cadastro',
      subtitle:
        user.role === 'ADMIN_RH'
          ? 'Admissão CLT, histórico e demissão'
          : 'Dados cadastrais e evoluções',
      allowedRoles: ['ADMIN_RH', 'GESTOR', 'COLABORADOR'],
    },
    {
      key: 'ferias',
      label: 'Férias & Ausências',
      subtitle:
        user.role === 'ADMIN_RH'
          ? 'Solicitações e aprovações'
          : 'Minhas solicitações',
      allowedRoles: ['ADMIN_RH', 'GESTOR', 'COLABORADOR'],
    },
    {
      key: 'folha',
      label: user.role === 'ADMIN_RH' ? 'Folha de Pagamento' : 'Meus Holerites',
      subtitle: 'INSS, IRRF, VT e FGTS',
      allowedRoles: ['ADMIN_RH', 'GESTOR', 'COLABORADOR'],
    },
  ];

  const visibleItems = navItems.filter((item) => item.allowedRoles.includes(user.role));
  const roleInfo = ROLE_LABELS[user.role];

  function handleSelectPage(page: PageKey) {
    onNavigate(page);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex transition-colors duration-200">
      {/* Overlay Mobile */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-all duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Marca + Toggle Tema */}
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-600/20 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 font-bold text-sm flex items-center justify-center">
              RH
            </div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white tracking-tight block leading-none">
                RH System
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                Gestão Trabalhista CLT
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 hover:bg-slate-200 dark:bg-slate-950 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs transition cursor-pointer"
            >
              {isDark ? '☀️' : '🌙'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white p-1.5"
              aria-label="Fechar menu"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Navegação */}
        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Módulos
          </p>

          {visibleItems.map((item) => {
            const isActive = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectPage(item.key)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
                  isActive
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-950 dark:bg-indigo-600/15 dark:border-indigo-500/40 dark:text-white shadow-xs'
                    : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{item.label}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  )}
                </div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {item.subtitle}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Perfil e Logout */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 space-y-3">
          <div className="p-3 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
            <span
              className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded-md border mb-1.5 ${roleInfo.badgeClass}`}
            >
              {roleInfo.text}
            </span>
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {user.nome}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </p>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full py-2 px-3 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-medium transition cursor-pointer"
          >
            Encerrar Sessão
          </button>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Mobile */}
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 backdrop-blur-md flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium"
          >
            ☰ Menu
          </button>
          <span className="text-sm font-semibold text-slate-900 dark:text-white">
            RH System
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs"
          >
            {isDark ? '☀️' : '🌙'}
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}