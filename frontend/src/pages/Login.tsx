import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';

type AuthTab = 'login' | 'register';

export function Login() {
  const { login, registerFirstAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<AuthTab>('login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  function handleTabChange(tab: AuthTab) {
    setActiveTab(tab);
    setFeedback(null);
  }

  async function handleLoginSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      await login(email, senha);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao autenticar.';
      setFeedback({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      await registerFirstAdmin(nome, email, senha);
      setFeedback({
        type: 'success',
        message: 'Administrador criado com sucesso! Faça login para entrar no sistema.',
      });
      setNome('');
      setSenha('');
      setActiveTab('login');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao cadastrar administrador.';
      setFeedback({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex items-center justify-center p-4 relative transition-colors duration-200 selection:bg-indigo-500 selection:text-white">
      {/* Botão Flutuante de Tema */}
      <button
        type="button"
        onClick={toggleTheme}
        className="absolute top-5 right-5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
      >
        {isDark ? '☀️ Modo Claro' : '🌙 Modo Escuro'}
      </button>

      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-indigo-600/10 dark:bg-indigo-600/20 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 font-bold text-xl mb-3">
            RH
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            RH System
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Gestão de Pessoas, Folha CLT e Estrutura Organizacional
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl dark:shadow-2xl overflow-hidden">
          <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
            <button
              type="button"
              onClick={() => handleTabChange('login')}
              className={`py-3.5 text-sm font-medium border-b-2 transition cursor-pointer ${
                activeTab === 'login'
                  ? 'border-indigo-600 dark:border-indigo-500 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('register')}
              className={`py-3.5 text-sm font-medium border-b-2 transition cursor-pointer ${
                activeTab === 'register'
                  ? 'border-emerald-600 dark:border-emerald-500 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Primeiro Acesso
            </button>
          </div>

          <div className="p-6 sm:p-8">
            {feedback && (
              <div
                className={`mb-5 p-3.5 rounded-xl border text-xs leading-relaxed ${
                  feedback.type === 'error'
                    ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/50 dark:border-rose-500/40 dark:text-rose-200'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-500/40 dark:text-emerald-200'
                }`}
              >
                {feedback.message}
              </div>
            )}

            {activeTab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  >
                    E-mail Corporativo
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@rhsystem.com.br"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-senha"
                    className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  >
                    Senha
                  </label>
                  <input
                    id="login-senha"
                    type="password"
                    required
                    minLength={6}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm shadow-lg shadow-indigo-600/20 transition disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Autenticando...' : 'Acessar Painel'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 dark:bg-indigo-950/40 dark:border-indigo-500/20 dark:text-indigo-200 text-xs leading-relaxed">
                  Disponível quando a base de usuários estiver vazia para cadastrar o primeiro{' '}
                  <strong>ADMIN_RH</strong>.
                </div>

                <div>
                  <label
                    htmlFor="reg-nome"
                    className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  >
                    Nome Completo
                  </label>
                  <input
                    id="reg-nome"
                    type="text"
                    required
                    minLength={3}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="João Pedro Santos"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  >
                    E-mail
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@rhsystem.com.br"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-senha"
                    className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  >
                    Senha (mín. 6 caracteres)
                  </label>
                  <input
                    id="reg-senha"
                    type="password"
                    required
                    minLength={6}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="Senha@123"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm shadow-lg shadow-emerald-600/20 transition disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Cadastrando...' : 'Criar Administrador Inicial'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}