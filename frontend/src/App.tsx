import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Estrutura } from './pages/Estrutura';
import { Colaboradores } from './pages/Colaboradores';
import { Ferias } from './pages/Ferias';
import { Folha } from './pages/Folha';
import type { PageKey } from './types/rh';

function AppContent() {
  const { isAuthenticated, user } = useAuth();
  const [activePage, setActivePage] = useState<PageKey>('dashboard');

  if (!isAuthenticated || !user) {
    return <Login />;
  }

  return (
    <Layout activePage={activePage} onNavigate={setActivePage}>
      {activePage === 'dashboard' && <Dashboard onNavigate={setActivePage} />}
      {activePage === 'estrutura' && <Estrutura />}
      {activePage === 'colaboradores' && <Colaboradores />}
      {activePage === 'ferias' && <Ferias />}
      {activePage === 'folha' && <Folha />}
    </Layout>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;