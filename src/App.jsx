import { useState, useEffect, useSyncExternalStore, Suspense } from "react";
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
  Privacidade,
  Termos,
} from "./pages";
import { Routes, Route, Navigate } from "react-router-dom";
import {
  supabase,
  veioDoLinkDeRecuperacao,
} from "./services/connectionLogin";
import {
  apagarRespostasLocais,
  buscarConfiguracao,
} from "./services/primeiroAcesso";
import Carregando from "./components/Carregando";
import AceiteTermos from "./components/AceiteTermos";
import VerificarCodigo from "./components/VerificarCodigo";
import { precisaAceitarTermos } from "./utils/legal";
import { precisaDoCodigo } from "./utils/doisFatores";
import {
  assinarConfirmacao,
  estaConfirmando,
} from "./services/doisFatores";

// Quem abre o link de "Esqueceu a senha?" já recebe uma sessão (o link
// funciona como um login de uso único), mas ela só serve para cadastrar a
// senha nova. Guarda de quem é essa sessão no localStorage, junto da própria
// sessão, para a trava continuar valendo se a página for recarregada.
const CHAVE_RECUPERACAO = "recuperacao_senha";

function guardarRecuperacao(usuarioId) {
  if (usuarioId) localStorage.setItem(CHAVE_RECUPERACAO, usuarioId);
  else localStorage.removeItem(CHAVE_RECUPERACAO);
  return usuarioId;
}

// configurado: null = ainda verificando | false = falta a configuração inicial
// recuperando: sessão aberta pelo link de redefinição, ainda sem senha nova
// precisaCodigo: ativou a verificação em duas etapas e entrou só com a senha
// (utils/doisFatores.js); vem antes dos termos, porque até o código o banco
// recusa tudo dessa sessão
// Quem ainda não aceitou a versão atual dos termos vê a tela de aceite
// antes de qualquer página interna (utils/legal.js)
function RotaPrivada({ session, recuperando, precisaCodigo, configurado, children }) {
  if (!session) return <Navigate to="/" replace />;
  if (recuperando) return <Navigate to="/new-password" replace />;
  if (precisaCodigo) return <VerificarCodigo />;
  if (precisaAceitarTermos(session.user)) return <AceiteTermos />;
  if (configurado == null) return <Carregando telaCheia />;
  if (!configurado) return <Navigate to="/primeiro-acesso" replace />;
  return children;
}

// A configuração inicial só abre para quem entrou e ainda não configurou
function RotaPrimeiroAcesso({ session, recuperando, precisaCodigo, configurado, children }) {
  if (!session) return <Navigate to="/" replace />;
  if (recuperando) return <Navigate to="/new-password" replace />;
  if (precisaCodigo) return <VerificarCodigo />;
  if (precisaAceitarTermos(session.user)) return <AceiteTermos />;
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
  // Id do usuário cuja sessão veio do link de redefinição de senha
  const [recuperacao, setRecuperacao] = useState(() =>
    localStorage.getItem(CHAVE_RECUPERACAO),
  );
  const recuperando = usuarioId != null && recuperacao === usuarioId;
  // Trocar senha e apagar conta entram de novo com a senha antes do código:
  // nesse meio-tempo, a tela do código não toma o lugar de Meu perfil
  const confirmando = useSyncExternalStore(assinarConfirmacao, estaConfirmando);
  const precisaCodigo = !confirmando && precisaDoCodigo(session);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      // Acabou de chegar pelo link: a sessão recém-criada é a de recuperação.
      // Marca antes da primeira tela, para nenhuma página interna abrir.
      if (data.session && veioDoLinkDeRecuperacao) {
        setRecuperacao(guardarRecuperacao(data.session.user.id));
      }
      setSession(data.session);
      setCarregando(false);
    });

    const { data } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      if (evento === "PASSWORD_RECOVERY" && novaSessao) {
        setRecuperacao(guardarRecuperacao(novaSessao.user.id));
      }
      if (evento === "SIGNED_OUT") {
        setRecuperacao(guardarRecuperacao(null));
        // Extrato, renda e saldos da configuração inicial não ficam para trás
        apagarRespostasLocais();
      }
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
          element={
            session ? (
              <Navigate to={recuperando ? "/new-password" : "/home"} replace />
            ) : (
              <AuthPage />
            )
          }
        />
        <Route path="/reset-password" element={<ResetPassword />} />
        {/* Públicas: abrem com ou sem login */}
        <Route path="/termos" element={<Termos />} />
        <Route path="/privacidade" element={<Privacidade />} />
        <Route
          path="/new-password"
          element={
            precisaCodigo ? (
              <VerificarCodigo />
            ) : (
              <NewPassword
                onSenhaAlterada={() => setRecuperacao(guardarRecuperacao(null))}
              />
            )
          }
        />

        {/* Convite para a Família: funciona antes e depois do login */}
        <Route
          path="/convite/:codigo"
          element={
            recuperando ? (
              <Navigate to="/new-password" replace />
            ) : precisaCodigo ? (
              <VerificarCodigo />
            ) : (
              <Convite session={session} configurado={configurado} />
            )
          }
        />

        <Route
          path="/primeiro-acesso"
          element={
            <RotaPrimeiroAcesso
              session={session}
              recuperando={recuperando}
              precisaCodigo={precisaCodigo}
              configurado={configurado}
            >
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
            <RotaPrivada
              session={session}
              recuperando={recuperando}
              precisaCodigo={precisaCodigo}
              configurado={configurado}
            >
              <HomePage session={session} />
            </RotaPrivada>
          }
        >
          <Route index element={<Navigate to="inicio" replace />} />
          <Route path="inicio" element={<DashboardPage session={session} />} />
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
          {/* Nome antigo do Início (favoritos): leva ao novo */}
          <Route
            path="dashboard"
            element={<Navigate to="/home/inicio" replace />}
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

export default App;
