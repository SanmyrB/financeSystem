import { useState, useEffect, Suspense } from "react";
import {
  HomePage,
  AuthPage,
  ResetPassword,
  NewPassword,
  DashboardPage,
  Wallet,
  Transactions,
  Budget,
  Investments,
  SettingsPage,
  PrimeiroAcesso,
  Convite,
} from "./pages";
import { Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "./services/connectionLogin";
import { buscarConfiguracao } from "./services/primeiroAcesso";
import Carregando from "./components/Carregando";

// configurado: null = ainda verificando | false = falta a configuração inicial
function RotaPrivada({ session, configurado, children }) {
  if (!session) return <Navigate to="/" replace />;
  if (configurado == null) return <Carregando telaCheia />;
  if (!configurado) return <Navigate to="/primeiro-acesso" replace />;
  return children;
}

// A configuração inicial só abre para quem entrou e ainda não configurou
function RotaPrimeiroAcesso({ session, configurado, children }) {
  if (!session) return <Navigate to="/" replace />;
  if (configurado == null) return <Carregando telaCheia />;
  if (configurado) return <Navigate to="/home" replace />;
  return children;
}

const App = () => {
  const [session, setSession] = useState(null);
  const [carregando, setCarregando] = useState(true);
  // Resposta de "já configurou?" de cada usuário (troca de conta = nova consulta)
  const [config, setConfig] = useState({ usuario: null, configurado: null });
  const usuarioId = session?.user?.id ?? null;
  const configurado = config.usuario === usuarioId ? config.configurado : null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCarregando(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      setSession(novaSessao);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!usuarioId) return;
    let ativo = true;
    buscarConfiguracao()
      .then((ok) => ativo && setConfig({ usuario: usuarioId, configurado: ok }))
      .catch((err) => {
        // Sem resposta do banco: não trava quem já usa o app
        console.error(err);
        if (ativo) setConfig({ usuario: usuarioId, configurado: true });
      });
    return () => {
      ativo = false;
    };
  }, [usuarioId]);

  if (carregando) return <Carregando telaCheia />;

  return (
    <Suspense fallback={<Carregando telaCheia />}>
      <Routes>
        <Route
          path="/"
          element={session ? <Navigate to="/home" replace /> : <AuthPage />}
        />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/new-password" element={<NewPassword />} />

        {/* Convite para a Família: funciona antes e depois do login */}
        <Route
          path="/convite/:codigo"
          element={<Convite session={session} configurado={configurado} />}
        />

        <Route
          path="/primeiro-acesso"
          element={
            <RotaPrimeiroAcesso session={session} configurado={configurado}>
              <PrimeiroAcesso
                session={session}
                onConcluido={() =>
                  setConfig({ usuario: usuarioId, configurado: true })
                }
              />
            </RotaPrimeiroAcesso>
          }
        />

        <Route
          path="/home"
          element={
            <RotaPrivada session={session} configurado={configurado}>
              <HomePage session={session} />
            </RotaPrivada>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route
            path="dashboard"
            element={<DashboardPage session={session} />}
          />
          <Route
            path="transações"
            element={<Transactions session={session} />}
          />
          <Route path="orçamento" element={<Budget session={session} />} />
          <Route path="carteira" element={<Wallet session={session} />} />
          <Route
            path="investimentos"
            element={<Investments session={session} />}
          />
          <Route
            path="configuracoes"
            element={<SettingsPage session={session} />}
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

export default App;
