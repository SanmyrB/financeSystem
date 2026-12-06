import { useState, useEffect } from "react";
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
} from "./pages";
import { Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "./services/connectionLogin";

function RotaPrivada({ session, children }) {
  return session ? children : <Navigate to="/" replace />;
}

const App = () => {
  const [session, setSession] = useState(null);
  const [carregando, setCarregando] = useState(true);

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

  if (carregando) return <p>Carregando...</p>;

  return (
    <div>
      <Routes>
        <Route
          path="/"
          element={session ? <Navigate to="/home" replace /> : <AuthPage />}
        />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/new-password" element={<NewPassword />} />

        <Route
          path="/home"
          element={
            <RotaPrivada session={session}>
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
    </div>
  );
};

export default App;
