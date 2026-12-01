import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { apiRequest, STORAGE_KEYS } from '../services/api';
import type { LoginResponse, UsuarioSessao } from '../types/auth';

interface AuthContextData {
  user: UsuarioSessao | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, senha: string) => Promise<void>;
  registerFirstAdmin: (nome: string, email: string, senha: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextData>({} as AuthContextData);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEYS.TOKEN)
  );

  const [user, setUser] = useState<UsuarioSessao | null>(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.USER);
    return stored ? (JSON.parse(stored) as UsuarioSessao) : null;
  });

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
    };

    window.addEventListener('rhsystem:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('rhsystem:unauthorized', handleUnauthorized);
  }, []);

  async function login(email: string, senha: string): Promise<void> {
    const data = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
    });

    localStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.usuario));
    setToken(data.token);
    setUser(data.usuario);
  }

  async function registerFirstAdmin(
    nome: string,
    email: string,
    senha: string
  ): Promise<void> {
    await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nome, email, senha }),
    });
  }

  function logout(): void {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        login,
        registerFirstAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextData {
  return useContext(AuthContext);
}