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
import {
  CHAVES,
  apagarLocal,
  gravarLocal,
  lerLocal,
} from "./utils/armazenamento";
import { ROTAS } from "./utils/rotas";

// Quem abre o link de "Esqueceu a senha?" já recebe uma sessão (o link
// funciona como um login de uso único), mas ela só serve para cadastrar a
// senha nova. Guarda de quem é essa sessão no navegador, junto da própria
// sessão, para a trava continuar valendo se a página for recarregada.
function guardarRecuperacao(usuarioId) {
  if (usuarioId) gravarLocal(CHAVES.recuperacao, usuarioId);
  else apagarLocal(CHAVES.recuperacao);
  return usuarioId;
}

// Telas que vêm antes das páginas de quem entrou, na ordem em que valem
// (null: nenhuma):
// - recuperando: sessão aberta pelo link de redefinição, ainda sem senha nova
// - precisaCodigo: ativou a verificação em duas etapas e entrou só com a
//   senha (utils/doisFatores.js); vem antes dos termos, porque até o código o
//   banco recusa tudo dessa sessão
// - quem ainda não aceitou a versão atual dos termos vê a tela de aceite
//   (utils/legal.js)
function telaAntes({ session, recuperando, precisaCodigo }) {
  if (!session) return <Navigate to={ROTAS.entrada} replace />;
  if (recuperando) return <Navigate to={ROTAS.novaSenha} replace />;
  if (precisaCodigo) return <VerificarCodigo />;
  if (precisaAceitarTermos(session.user)) return <AceiteTermos />;
  return null;
}

// As páginas internas, e o convite de quem já entrou, esperam a configuração
// inicial. configurado: null = ainda verificando | false = falta fazer
function telaDaConfiguracao(configurado) {
  if (configurado == null) return <Carregando telaCheia />;
  if (!configurado) return <Navigate to={ROTAS.primeiroAcesso} replace />;
  return null;
}

function RotaPrivada({ conta, children }) {
  return telaAntes(conta) ?? telaDaConfiguracao(conta.configurado) ?? children;
}

// A configuração inicial só abre para quem entrou e ainda não configurou
function RotaPrimeiroAcesso({ conta, children }) {
  const antes = telaAntes(conta);
  if (antes) return antes;
  if (conta.configurado == null) return <Carregando telaCheia />;
  return conta.configurado ? <Navigate to={ROTAS.home} replace /> : children;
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
    lerLocal(CHAVES.recuperacao),
  );
  const recuperando = usuarioId != null && recuperacao === usuarioId;
  // Trocar senha e apagar conta entram de novo com a senha antes do código:
  // nesse meio-tempo, a tela do código não toma o lugar de Meu perfil
  const confirmando = useSyncExternalStore(assinarConfirmacao, estaConfirmando);
  const precisaCodigo = !confirmando && precisaDoCodigo(session);
  const conta = { session, recuperando, precisaCodigo, configurado };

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
          path={ROTAS.entrada}
          element={
            session ? (
              <Navigate
                to={recuperando ? ROTAS.novaSenha : ROTAS.home}
                replace
              />
            ) : (
              <AuthPage />
            )
          }
        />
        <Route path={ROTAS.redefinirSenha} element={<ResetPassword />} />
        {/* Públicas: abrem com ou sem login */}
        <Route path={ROTAS.termos} element={<Termos />} />
        <Route path={ROTAS.privacidade} element={<Privacidade />} />
        <Route
          path={ROTAS.novaSenha}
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

        {/* Convite para a Família: funciona antes e depois do login. Sem
            login, a página guarda o convite e manda para a entrada. Com
            login, os termos da versão atual vêm antes, como no resto do app */}
        <Route
          path={ROTAS.convite}
          element={
            recuperando ? (
              <Navigate to={ROTAS.novaSenha} replace />
            ) : precisaCodigo ? (
              <VerificarCodigo />
            ) : session && precisaAceitarTermos(session.user) ? (
              <AceiteTermos />
            ) : (
              <Convite
                session={session}
                telaAntes={session && telaDaConfiguracao(configurado)}
              />
            )
          }
        />

        <Route
          path={ROTAS.primeiroAcesso}
          element={
            <RotaPrimeiroAcesso conta={conta}>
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
          path={ROTAS.home}
          element={
            <RotaPrivada conta={conta}>
              <HomePage session={session} />
            </RotaPrivada>
          }
        >
          <Route index element={<Navigate to={ROTAS.inicio} replace />} />
          <Route
            path={ROTAS.inicio}
            element={<DashboardPage session={session} />}
          />
          <Route
            path={ROTAS.transacoes}
            element={<Transactions session={session} />}
          />
          <Route path={ROTAS.orcamento} element={<Budget session={session} />} />
          <Route path={ROTAS.carteira} element={<Wallet session={session} />} />
          <Route
            path={ROTAS.investimentos}
            element={<Investments session={session} />}
          />
          <Route
            path={ROTAS.configuracoes}
            element={<SettingsPage session={session} />}
          />
          {/* Nome antigo do Início (favoritos): leva ao novo */}
          <Route
            path={ROTAS.dashboard}
            element={<Navigate to={ROTAS.inicio} replace />}
          />
        </Route>

        <Route path="*" element={<Navigate to={ROTAS.entrada} replace />} />
      </Routes>
    </Suspense>
  );
};

export default App;
